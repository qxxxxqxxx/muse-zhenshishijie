/**
 * Wave 20 NPC 年代名生成器（确定性、可复现）。
 *
 * 运行：bun server/scripts/generate-names.ts [姓名库目录]
 * 输入：姓名库 modern-<年代>-<性别>.txt（年代 50/60/70/80/90/00/10/通用），
 *       默认依次尝试 ~/workspace/name-library、仓库上一级 name-library。
 * 输出：server/src/content/names.generated.ts（每池等距抽样上限 2000 名 + 校验和）。
 * 同一输入必产出逐字节相同输出（池顺序固定、等距抽样、JSON 紧凑序列化）。
 */
import { createHash } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const candidates = [
  process.argv[2] ? resolve(process.argv[2]) : "",
  join(homedir(), "workspace", "name-library"),
  join(here, "..", "..", "..", "name-library"),
].filter(Boolean);
const libDir = candidates.find((p) => existsSync(join(p, "modern-50-男.txt")));
if (!libDir) {
  console.error(`找不到姓名库，试过：${candidates.join(" / ")}`);
  process.exit(1);
}

const ERAS = ["50", "60", "70", "80", "90", "00", "10", "通用"] as const;
const CAP = 2000;

function sample(names: string[], cap: number): string[] {
  const clean = [...new Set(names.map((n) => n.trim()).filter((n) => n.length >= 2 && n.length <= 4))];
  if (clean.length <= cap) return clean;
  const out: string[] = [];
  const step = clean.length / cap;
  for (let i = 0; i < cap; i++) out.push(clean[Math.floor(i * step)]!);
  return out;
}

const pools: Record<string, string[]> = {};
for (const era of ERAS) {
  for (const [gender, label] of [["m", "男"], ["f", "女"]] as const) {
    const raw = readFileSync(join(libDir, `modern-${era}-${label}.txt`), "utf8").split(/\r?\n/);
    pools[`${era}_${gender}`] = sample(raw, CAP);
  }
}

const payload = JSON.stringify(pools);
const checksum = createHash("sha256").update(payload).digest("hex");
const total = Object.values(pools).reduce((s, p) => s + p.length, 0);
const body = `/**
 * NPC 年代名池（生成文件，勿手改；Wave 20）。
 * 来源：姓名库 modern-<年代>-<性别>.txt，每池等距抽样上限 ${CAP} 名，共 ${total} 名。
 * 重新生成：bun server/scripts/generate-names.ts
 * 校验和（池 JSON 的 sha256）：${checksum}
 */
export const NAME_POOL_CHECKSUM = "${checksum}";

/** 键：<年代档>_<m|f>，年代档 50/60/70/80/90/00/10/通用（出生年代）。 */
export const NAME_POOLS: Record<string, string[]> = ${payload};
`;
const outPath = join(here, "..", "src", "content", "names.generated.ts");
writeFileSync(outPath, body);
console.log(`names.generated.ts 已生成：${Object.keys(pools).length} 池 / ${total} 名 / sha256 ${checksum.slice(0, 12)}…`);
for (const [k, v] of Object.entries(pools)) console.log(`  ${k}: ${v.length}`);
