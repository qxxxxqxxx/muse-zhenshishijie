/**
 * Wave 14 职业库生成器（确定性、可复现）。
 *
 * 运行：bun server/scripts/generate-professions.ts [professions.json 路径]
 * 输入：仓库外 professions.json（36 技能树 / 352 职业，设计见《职业库与技能树设计.md》）。
 *       不传参时依次尝试相对本脚本的 ../../../professions.json（仓库上一级）、
 *       ../../professions.json（仓库根）、./professions.json。
 * 输出：server/src/content/professions.generated.ts（SKILLS / PROFESSIONS 常量 + 校验和）。
 * 同一输入必产出逐字节相同输出（字段顺序固定、JSON 紧凑序列化）。
 */
import { createHash } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const candidates = [
  process.argv[2] ? resolve(process.argv[2]) : "",
  join(here, "..", "..", "..", "professions.json"),
  join(here, "..", "..", "professions.json"),
  join(process.cwd(), "professions.json"),
].filter(Boolean);
const inputPath = candidates.find((p) => existsSync(p));
if (!inputPath) {
  console.error(`找不到 professions.json，试过：${candidates.join(" / ")}`);
  process.exit(1);
}

interface RawSkill {
  id: string;
  name: string;
  icon: string;
  stat: string;
  titles: string[];
  desc: string;
}
interface RawProfession {
  id: string;
  name: string;
  skill: string;
  subSkill?: string;
  tier: number;
  reqSkillLevel: number;
  dailyPay: [number, number];
  districtBias: string[];
  sceneTypes: string[];
  partTime: boolean;
  desc: string;
}

const raw = JSON.parse(readFileSync(inputPath, "utf8")) as {
  skills: RawSkill[];
  professions: RawProfession[];
};

// 校验：与设计文档校验口径一致，不合格直接失败不产出
const errors: string[] = [];
const skillIds = new Set<string>();
for (const s of raw.skills) {
  if (skillIds.has(s.id)) errors.push(`技能 id 重复：${s.id}`);
  skillIds.add(s.id);
  if (!Array.isArray(s.titles) || s.titles.length !== 10) errors.push(`技能 ${s.id} titles 不是 10 个`);
}
const profIds = new Set<string>();
for (const p of raw.professions) {
  if (profIds.has(p.id)) errors.push(`职业 id 重复：${p.id}`);
  profIds.add(p.id);
  if (!skillIds.has(p.skill)) errors.push(`职业 ${p.id} 主技能不存在：${p.skill}`);
  if (p.subSkill && !skillIds.has(p.subSkill)) errors.push(`职业 ${p.id} 副技能不存在：${p.subSkill}`);
  if (!(p.dailyPay[0] > 0 && p.dailyPay[1] > p.dailyPay[0])) errors.push(`职业 ${p.id} dailyPay 区间不合法`);
  if (p.tier < 1 || p.tier > 5) errors.push(`职业 ${p.id} tier 越界：${p.tier}`);
}
if (errors.length > 0) {
  console.error(errors.join("\n"));
  process.exit(1);
}

// 字段顺序归一化，保证确定性
const skills = raw.skills.map((s) => ({
  id: s.id,
  name: s.name,
  icon: s.icon,
  stat: s.stat,
  titles: s.titles,
  desc: s.desc,
}));
const professions = raw.professions.map((p) => ({
  id: p.id,
  name: p.name,
  skill: p.skill,
  ...(p.subSkill ? { subSkill: p.subSkill } : {}),
  tier: p.tier,
  reqSkillLevel: p.reqSkillLevel,
  dailyPay: p.dailyPay,
  districtBias: p.districtBias,
  sceneTypes: p.sceneTypes,
  partTime: p.partTime,
  desc: p.desc,
}));

const canonical = JSON.stringify({ skills, professions });
const checksum = createHash("sha256").update(canonical).digest("hex");

const out = `/**
 * Wave 14 职业库（生成文件，勿手改）。
 * 生成器：server/scripts/generate-professions.ts（输入仓库外 professions.json）
 * 复现：bun server/scripts/generate-professions.ts
 * 技能树 ${skills.length} 条 / 职业 ${professions.length} 个；sha256(规范化 JSON)=${checksum}
 */
export interface SkillDef {
  id: string;
  name: string;
  icon: string;
  /** 关联五维中文名（力量/敏捷/体质/魅力/智力） */
  stat: string;
  /** 1–10 级称号阶梯 */
  titles: string[];
  desc: string;
}

export interface ProfessionDef {
  id: string;
  name: string;
  /** 主技能 id */
  skill: string;
  subSkill?: string;
  /** 职业等级 1–5 */
  tier: number;
  /** 应聘所需主技能等级（硬门槛） */
  reqSkillLevel: number;
  /** 日结工资区间 [min,max]（人民币） */
  dailyPay: [number, number];
  districtBias: string[];
  sceneTypes: string[];
  partTime: boolean;
  desc: string;
}

export const PROFESSIONS_CHECKSUM = "${checksum}";

export const SKILLS: SkillDef[] = ${JSON.stringify(skills)};

export const PROFESSIONS: ProfessionDef[] = ${JSON.stringify(professions)};
`;

const outPath = join(here, "..", "src", "content", "professions.generated.ts");
writeFileSync(outPath, out);
console.log(`已生成 ${outPath}：技能 ${skills.length} / 职业 ${professions.length} / sha256 ${checksum}`);
