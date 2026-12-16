/**
 * Wave 14 工作引擎（纯函数，无 DB 依赖，可单测）：
 * 技能熟练度/升级、班次工资、面试判定、岗位每日刷新（种子确定性）、
 * 创业前置条件/日结营收/发展路径、经济模拟器。
 * 状态存 players.flags：skills / employment / business（旧档缺失走默认）。
 * 数值全部代码结算，AI 不参与（执行方案 §2）。
 */
import { BILL_AMOUNTS, STARTING_MONEY } from "../content/balance.ts";
import {
  PROFESSIONS,
  SKILLS,
  professionOf,
  professionsForScene,
  skillOf,
  type ProfessionDef,
} from "../content/professions.ts";
import { clamp, mix32, seededRandom } from "./rng.ts";
import { feedListings } from "./rent.ts";
import { weekdayOf } from "./time.ts";

// ---------------------------------------------------------------------------
// 技能状态与升级曲线
// ---------------------------------------------------------------------------

export interface SkillState {
  level: number;
  /** 当前级进度（不是累计） */
  exp: number;
}
export type SkillsState = Record<string, SkillState>;

/** 升到该等级所需累计熟练度（下标 level-1）：1 级 0，2 级 100 … 10 级 8800 */
export const LEVEL_CUMULATIVE_EXP = [0, 100, 250, 500, 900, 1500, 2400, 3800, 5800, 8800] as const;
export const SKILL_MAX_LEVEL = 10;

/** 从 level 升到 level+1 还需要的进度量；满级返回 0 */
export function expSpanOf(level: number): number {
  const lv = clamp(Math.floor(level) || 1, 1, SKILL_MAX_LEVEL);
  if (lv >= SKILL_MAX_LEVEL) return 0;
  return LEVEL_CUMULATIVE_EXP[lv]! - LEVEL_CUMULATIVE_EXP[lv - 1]!;
}

/** flags.skills 任意形状 → 合法 SkillsState（36 技能齐全，默认 1 级 0 经验） */
export function normalizeSkills(raw: unknown): SkillsState {
  const src = raw && typeof raw === "object" && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {};
  const out: SkillsState = {};
  for (const skill of SKILLS) {
    const v = src[skill.id];
    const obj = v && typeof v === "object" ? (v as Record<string, unknown>) : {};
    const level =
      typeof obj.level === "number" && Number.isFinite(obj.level)
        ? clamp(Math.floor(obj.level), 1, SKILL_MAX_LEVEL)
        : 1;
    const span = expSpanOf(level);
    const exp =
      typeof obj.exp === "number" && Number.isFinite(obj.exp)
        ? clamp(Math.floor(obj.exp), 0, span > 0 ? span - 1 : 0)
        : 0;
    out[skill.id] = { level, exp };
  }
  return out;
}

export function skillLevelOf(skills: SkillsState, skillId: string): number {
  return skills[skillId]?.level ?? 1;
}

export function skillTitleOf(skillId: string, level: number): string {
  const skill = skillOf(skillId);
  if (!skill) return "";
  return skill.titles[clamp(Math.floor(level) || 1, 1, SKILL_MAX_LEVEL) - 1]!;
}

export interface AddSkillExpResult {
  skills: SkillsState;
  level: number;
  leveledUp: boolean;
  /** 本次跨过的等级（升到几级），无升级为空 */
  levelsGained: number[];
  /** 五维奖励：每升到 3 的倍数级（3/6/9）关联五维 +1，由 actions 落 flags.stats */
  statReward: number;
}

/** 加熟练度：纯函数不改入参；满级经验封顶清零。 */
export function addSkillExp(skills: SkillsState, skillId: string, amount: number): AddSkillExpResult {
  const next: SkillsState = { ...skills };
  const cur = { ...(next[skillId] ?? { level: 1, exp: 0 }) };
  const levelsGained: number[] = [];
  let exp = cur.exp + Math.max(0, Math.floor(amount));
  while (cur.level < SKILL_MAX_LEVEL && exp >= expSpanOf(cur.level)) {
    exp -= expSpanOf(cur.level);
    cur.level += 1;
    levelsGained.push(cur.level);
  }
  cur.exp = cur.level >= SKILL_MAX_LEVEL ? 0 : exp;
  next[skillId] = cur;
  return {
    skills: next,
    level: cur.level,
    leveledUp: levelsGained.length > 0,
    levelsGained,
    statReward: levelsGained.filter((lv) => lv % 3 === 0).length,
  };
}

// ---------------------------------------------------------------------------
// 班次工资与面试
// ---------------------------------------------------------------------------

export interface WageInput {
  prof: ProfessionDef;
  skillLevel: number;
  /** 伤势工作效率（combat.ts workFactor，1=无伤） */
  workFactor?: number;
  /** 表现修正 0.85–1.15（关联五维/魅力/随机事件，由调用方算或种子掷） */
  performance?: number;
  /** 兼职班次按 dailyPay 的比例（默认兼职 0.55、全职 1） */
  ratio?: number;
  seed: string;
  day: number;
  /** 同日多次班次区分（employment/parttime/business） */
  salt?: string;
}

/**
 * 班次工资：dailyPay 区间内种子浮动 × 技能加成（每级 +3%，封顶 +30%，
 * 按超出 reqSkillLevel 的等级算）× 伤势 workFactor × 表现 × 兼职比例。
 */
export function shiftWage(input: WageInput): number {
  const { prof } = input;
  const [lo, hi] = prof.dailyPay;
  const roll = seededRandom(input.seed, "wage", input.day, prof.id, input.salt ?? "");
  const base = lo + roll * (hi - lo);
  const skillBonus = 1 + Math.min(0.3, Math.max(0, input.skillLevel - Math.max(1, prof.reqSkillLevel)) * 0.03);
  const wage =
    base *
    skillBonus *
    clamp(input.workFactor ?? 1, 0.1, 1) *
    clamp(input.performance ?? 1, 0.7, 1.3) *
    (input.ratio ?? 1);
  return Math.max(1, Math.round(wage));
}

/** 班次表现：关联五维与魅力围绕 50 修正 ±，再叠种子小随机，钳 0.85–1.15 */
export function shiftPerformance(seed: string, day: number, profId: string, statValue: number, charm: number): number {
  const jitter = (seededRandom(seed, "perf", day, profId) - 0.5) * 0.1;
  return clamp(1 + (statValue - 50) * 0.0015 + (charm - 50) * 0.001 + jitter, 0.85, 1.15);
}

export interface InterviewInput {
  prof: ProfessionDef;
  skillLevel: number;
  subSkillLevel?: number;
  charm: number;
  /** 关联五维值 */
  statValue: number;
  reputation: number;
  /** 有案底/被通缉 */
  hasRecord: boolean;
  /** Boss 面试邀约加成（百分点） */
  inviteBonus?: number;
}

/** 面试成功率（百分点 5–95）；技能不达标为硬门槛，返回 0。 */
export function interviewChance(input: InterviewInput): number {
  const { prof } = input;
  if (input.skillLevel < prof.reqSkillLevel) return 0;
  let chance = 55;
  chance += Math.min(18, Math.max(0, input.skillLevel - prof.reqSkillLevel) * 6);
  chance += Math.min(9, Math.max(0, (input.subSkillLevel ?? 1) - 1) * 1.5);
  chance += (input.charm - 50) * 0.3;
  chance += (input.statValue - 50) * 0.2;
  chance += clamp(input.reputation, -30, 30) * 0.3;
  chance -= (prof.tier - 1) * 3;
  if (input.hasRecord) chance -= 25;
  chance += input.inviteBonus ?? 0;
  return Math.round(clamp(chance, 5, 95));
}

/** 面试掷骰（1–100）：同种子同日同职业同渠道恒定，防同日反复刷面试 */
export function interviewRoll(seed: string, day: number, profId: string, channel: string): number {
  return 1 + (mix32(seed, "interview", day, profId, channel) % 100);
}

// ---------------------------------------------------------------------------
// 岗位每日刷新（Boss / 中介 / 场景问岗 / 小红书帖，全部种子确定性不落库）
// ---------------------------------------------------------------------------

export interface JobListing {
  id: string;
  professionId: string;
  channel: "scene" | "agency" | "boss" | "feed";
  sceneId: string;
  districtId: string;
  fee: number;
}

function seededPick<T>(seed: string, salt: string, day: number, pool: T[], count: number): T[] {
  const ranked = pool
    .map((item, i) => ({ item, key: mix32(seed, salt, day, i) }))
    .sort((a, b) => a.key - b.key);
  return ranked.slice(0, Math.min(count, pool.length)).map((r) => r.item);
}

/** 场景问岗：当前场景可问的岗位（每日种子抽 6 个，片区偏好优先入池） */
export function sceneJobsForDay(
  seed: string,
  day: number,
  sceneId: string,
  sceneType: string,
  districtId: string,
): JobListing[] {
  const pool = professionsForScene(sceneType, districtId);
  if (pool.length === 0) return [];
  // 入池权重：片区偏好命中取前 40 名候选再种子抽样，避免高 tier 永远刷不到
  const candidates = pool.slice(0, 40);
  return seededPick(seed, `scene-jobs:${sceneId}`, day, candidates, 6).map((p) => ({
    id: `job_scene_${day}_${p.id}`,
    professionId: p.id,
    channel: "scene" as const,
    sceneId,
    districtId,
    fee: 0,
  }));
}

export const AGENCY_FEE = 80;

/** 中介单：全城抽 8 个（偏低中 tier、含兼职），工作场景由 actions 按职业匹配落点 */
export function agencyJobsForDay(seed: string, day: number): ProfessionDef[] {
  const pool = PROFESSIONS.filter((p) => p.tier <= 3);
  return seededPick(seed, "agency-jobs", day, pool, 8);
}

/** Boss 直聘：每日 10 个，tier 1–5 各 2 个（高 tier 需技能门槛，投递前可见） */
export function bossJobsForDay(seed: string, day: number): ProfessionDef[] {
  const out: ProfessionDef[] = [];
  for (let tier = 1; tier <= 5; tier += 1) {
    out.push(...seededPick(seed, `boss-jobs:t${tier}`, day, PROFESSIONS.filter((p) => p.tier === tier), 2));
  }
  return out;
}

export interface FeedPost {
  id: string;
  kind: "job" | "rent" | "roommate" | "life";
  title: string;
  text: string;
  districtId: string;
  sceneName: string;
  professionId: string;
  price: number;
  author: string;
  /** Wave 15：招租/合租帖对应的真实房源 id（可看房签约），其余为空 */
  listingId: string;
}

const DISTRICT_NAMES: Record<string, string> = {
  oldtown: "老城·站前",
  university: "大学城",
  downtown: "市中心",
  binjiang: "滨江新区",
  anping: "安平区",
  linjiangtown: "临江镇",
  liuxi: "柳溪乡",
};
const DISTRICT_IDS = Object.keys(DISTRICT_NAMES);
const FEED_AUTHORS = ["小林", "阿May", "老周", "圆圆", "阿强", "小鹿", "大刘", "婷婷", "老陈", "阿哲", "小满", "阿萍"];

/** 小红书信息流：每日种子刷新 12 帖（招工 5 / 招租 3 / 合租 2 / 生活 2） */
export function feedPostsForDay(seed: string, day: number): FeedPost[] {
  const posts: FeedPost[] = [];
  const jobProfs = seededPick(seed, "feed-jobs", day, PROFESSIONS.filter((p) => p.tier <= 3), 5);
  jobProfs.forEach((p, i) => {
    const districtId = p.districtBias[mix32(seed, "feed-job-district", day, i) % p.districtBias.length]!;
    posts.push({
      id: `post_${day}_job_${i}`,
      kind: "job",
      title: `招${p.name}，日结${p.dailyPay[0]}–${p.dailyPay[1]}`,
      text: `${DISTRICT_NAMES[districtId] ?? districtId}这边招${p.name}${p.partTime ? "（可兼职）" : ""}，工资日结，有意私聊。${p.desc}`,
      districtId,
      sceneName: DISTRICT_NAMES[districtId] ?? districtId,
      professionId: p.id,
      price: p.dailyPay[1],
      author: FEED_AUTHORS[mix32(seed, "feed-author", day, "job", i) % FEED_AUTHORS.length]!,
      listingId: "",
    });
  });
  // Wave 15：招租/合租帖挂真实房源（feedListings 每日 5 套），点帖可看房签约
  feedListings(seed, day).forEach((l, i) => {
    posts.push({
      id: `post_${day}_${l.shared ? "roommate" : "rent"}_${i}`,
      kind: l.shared ? "roommate" : "rent",
      title: l.shared ? `${l.compoundName}合租${l.layout}，找室友` : `${l.compoundName}${l.layout}整租，拎包入住`,
      text: `${l.districtName}·${l.compoundName}（${l.tierLabel}）${l.doorName}，${l.area}㎡，月租 ¥${l.monthlyRent}，押一付一，水电约 ¥${l.utilitiesMonthly}/月${l.roommate ? `，室友${l.roommate.name}（${l.roommate.job}）` : ""}。家具：${l.furniture.join("、")}。`,
      districtId: l.districtId,
      sceneName: l.compoundName,
      professionId: "",
      price: l.monthlyRent,
      author: l.shared && l.roommate ? l.roommate.name : l.landlordName,
      listingId: l.id,
    });
  });
  const lifeTexts = [
    "楼下新开了家面馆，牛肉面只要15，冲了",
    "滨江步道晚霞绝美，跑步打卡第30天",
    "菜市场早上七点菜最新鲜，别去晚了",
    "大学城夜市新摊子，烤肠三块一根",
    "老城修鞋的老师傅手艺绝了，十块钱跟新的一样",
    "市中心图书馆周末人少，适合自习",
  ];
  for (let i = 0; i < 2; i += 1) {
    const districtId = DISTRICT_IDS[mix32(seed, "feed-life-district", day, i) % DISTRICT_IDS.length]!;
    posts.push({
      id: `post_${day}_life_${i}`,
      kind: "life",
      title: "临江日常",
      text: lifeTexts[mix32(seed, "feed-life-text", day, i) % lifeTexts.length]!,
      districtId,
      sceneName: DISTRICT_NAMES[districtId]!,
      professionId: "",
      price: 0,
      author: FEED_AUTHORS[mix32(seed, "feed-author", day, "life", i) % FEED_AUTHORS.length]!,
      listingId: "",
    });
  }
  // 种子洗牌混合顺序
  return posts
    .map((p, i) => ({ p, key: mix32(seed, "feed-order", day, i) }))
    .sort((a, b) => a.key - b.key)
    .map((r) => r.p);
}

// ---------------------------------------------------------------------------
// 创业：项目分类、前置条件、日结营收、发展路径
// ---------------------------------------------------------------------------

export type BusinessKind = "stall" | "online" | "shop" | "licensed" | "service";

const ONLINE_SKILLS = new Set(["ecommerce", "programming", "data", "ai", "media", "design", "accounting"]);
const LICENSED_SKILLS = new Set(["medical", "legal", "education", "finance", "government", "research"]);
const SHOP_SCENE_TYPES = new Set([
  "shop", "restaurant", "salon", "cafe", "bakery", "drink_shop", "pet_shop", "convenience_store", "mall", "teahouse", "bar",
]);

export function businessKindOf(prof: ProfessionDef): BusinessKind {
  if (/摊/.test(prof.name) || (prof.tier === 1 && prof.sceneTypes.some((t) => t === "street" || t === "market"))) {
    return "stall";
  }
  if (ONLINE_SKILLS.has(prof.skill) || prof.sceneTypes.includes("online")) return "online";
  if (LICENSED_SKILLS.has(prof.skill)) return "licensed";
  if (prof.sceneTypes.some((t) => SHOP_SCENE_TYPES.has(t))) return "shop";
  return "service";
}

/** 创业所需主技能等级：tier1→2、2→3、3→5、4→6、5→8，且不低于应聘门槛 */
export function businessSkillReq(prof: ProfessionDef): number {
  const byTier = [0, 2, 3, 5, 6, 8][prof.tier]!;
  return Math.max(byTier, prof.reqSkillLevel);
}

/** 创业所需管理经营等级：摆摊 1、低 tier 2、中高 tier 3+ */
export function businessManagementReq(prof: ProfessionDef): number {
  if (businessKindOf(prof) === "stall") return 1;
  return prof.tier <= 2 ? 2 : prof.tier === 3 ? 3 : 4;
}

export interface StartupBreakdown {
  /** 启动时一并支付的项目（计入 startupCost，条件显示为「启动时支付」） */
  payable: Array<{ key: string; label: string; amount: number }>;
  /** 启动金总额 = 基础周转金 + payable 合计，startBusiness 一次扣清 */
  startupCost: number;
}

/**
 * 启动金构成（自洽口径）：店铺租金首月/装修/证照/办公室首月租都属于
 * 「启动时一并支付」项，计入 startupCost；条件表里这类项 met 只看现金
 * 是否覆盖 startupCost，实际扣费与显示一致，不存在二次收费。
 * 必须自备的实物（三轮车/摆摊设备/电脑/经营设备）不计入启动金，
 * 需提前 buyItem 购入（hint 指明去哪买）。
 */
export function startupBreakdown(prof: ProfessionDef, ctx: { hasHome: boolean; hasOffice: boolean }): StartupBreakdown {
  const kind = businessKindOf(prof);
  const tierBase = [0, 1500, 6000, 15000, 40000, 90000][prof.tier]!;
  const payable: StartupBreakdown["payable"] = [];
  if (kind === "shop" || kind === "licensed") {
    payable.push({ key: "shop_rent", label: "场地租金（首月，启动时一并支付）", amount: 2500 * prof.tier });
    payable.push({ key: "renovation", label: "装修与布置（启动时一并支付）", amount: 4000 * prof.tier });
    payable.push({ key: "license", label: "营业执照与证照办理（启动时一并支付）", amount: 800 + 400 * prof.tier });
  } else if (kind === "online") {
    if (!ctx.hasHome && !ctx.hasOffice) {
      payable.push({ key: "office", label: "办公室租金（首月，启动时一并支付）", amount: 2000 });
    }
    payable.push({ key: "license", label: "个体户登记与证照（启动时一并支付）", amount: 600 });
  } else if (kind === "stall") {
    payable.push({ key: "license", label: "摊位登记与卫生许可（启动时一并支付）", amount: 300 });
  } else {
    payable.push({ key: "license", label: "经营登记与证照（启动时一并支付）", amount: 500 + 300 * prof.tier });
    if (prof.tier >= 3 && !ctx.hasOffice) {
      payable.push({ key: "office", label: "办公室租金（首月，启动时一并支付）", amount: 2000 });
    }
  }
  const startupCost = tierBase + payable.reduce((s, p) => s + p.amount, 0);
  return { payable, startupCost };
}

export interface BusinessContext {
  age: number;
  money: number;
  skillLevel: number;
  managementLevel: number;
  hasHome: boolean;
  hasOffice: boolean;
  hasComputer: boolean;
  hasTricycle: boolean;
  hasStallEquipment: boolean;
  hasBusinessEquipment: boolean;
  hasEmployment: boolean;
}

export interface Requirement {
  key: string;
  label: string;
  met: boolean;
  hint: string;
}

export interface BusinessProject {
  professionId: string;
  kind: BusinessKind;
  startupCost: number;
  eligible: boolean;
  requirements: Requirement[];
  expectedDailyMin: number;
  expectedDailyMax: number;
}

/** 创业前置条件表：每项 key/label/met/hint（去哪补），eligible = 全部 met */
export function businessProjectOf(prof: ProfessionDef, ctx: BusinessContext): BusinessProject {
  const kind = businessKindOf(prof);
  const skill = skillOf(prof.skill)!;
  const { payable, startupCost } = startupBreakdown(prof, ctx);
  const cashCovers = ctx.money >= startupCost;
  const reqs: Requirement[] = [];

  reqs.push({
    key: "age",
    label: "年满 18 岁",
    met: ctx.age >= 18,
    hint: "未满 18 岁不能创业，先兼职攒经验。",
  });
  const skillReq = businessSkillReq(prof);
  reqs.push({
    key: "skill",
    label: `${skill.name}技能 ≥ ${skillReq} 级（当前 ${ctx.skillLevel} 级）`,
    met: ctx.skillLevel >= skillReq,
    hint: `去大学城上${skill.name}进修课，或先做${prof.name}相关工作攒熟练度。`,
  });
  const mgmtReq = businessManagementReq(prof);
  if (mgmtReq > 1) {
    reqs.push({
      key: "management",
      label: `管理经营技能 ≥ ${mgmtReq} 级（当前 ${ctx.managementLevel} 级）`,
      met: ctx.managementLevel >= mgmtReq,
      hint: "去大学城上管理经营进修课，或先摆摊/开小店练手。",
    });
  }
  if (kind === "stall") {
    reqs.push({
      key: "tricycle",
      label: "电动三轮车",
      met: ctx.hasTricycle,
      hint: "去商业街/停车场附近的车行买电动三轮车（buyItem item_tricycle，¥3200），或购车渠道买三轮车。",
    });
    reqs.push({
      key: "stall_equipment",
      label: "摆摊设备（灶具/保温箱/招牌）",
      met: ctx.hasStallEquipment,
      hint: "去商场/商业街五金店买摆摊设备（buyItem item_stall_equipment，¥1800）。",
    });
  }
  if (kind === "online") {
    reqs.push({
      key: "office_or_home",
      label: "办公室或住房（办公场地）",
      met: ctx.hasHome || ctx.hasOffice || cashCovers,
      hint: ctx.hasHome || ctx.hasOffice ? "已有场地。" : "没有住房/办公室时，启动金里含首月办公室租金，现金够即可一并支付。",
    });
    reqs.push({
      key: "computer",
      label: "电脑",
      met: ctx.hasComputer,
      hint: "去商场/商业街电子店买电脑（buyItem item_computer，¥4500）。",
    });
  }
  if (kind === "licensed") {
    reqs.push({
      key: "qualification",
      label: `${skill.name}从业资质（技能达标即视为持证）`,
      met: ctx.skillLevel >= skillReq,
      hint: `先把${skill.name}技能练到 ${skillReq} 级并通过资质审核（上课/从业攒熟练度）。`,
    });
  }
  if (kind === "service" && prof.tier >= 2) {
    reqs.push({
      key: "business_equipment",
      label: "经营设备（工具/器械）",
      met: ctx.hasBusinessEquipment,
      hint: "去商场/五金店买经营设备（buyItem item_business_equipment，¥6000）。",
    });
  }
  for (const p of payable) {
    reqs.push({
      key: p.key,
      label: `${p.label} ¥${p.amount}`,
      met: cashCovers,
      hint: cashCovers ? "启动时从启动金一并扣除。" : `现金需先覆盖启动金总额 ¥${startupCost}（含此项），再启动时一并支付。`,
    });
  }
  reqs.push({
    key: "startup",
    label: `启动金 ¥${startupCost}（当前现金 ¥${ctx.money}）`,
    met: cashCovers,
    hint: "打工/兼职攒钱，或先从摆摊等低启动金项目做起。",
  });
  if (ctx.hasEmployment) {
    reqs.push({
      key: "no_employment",
      label: "无全职在职（创业需全身心投入）",
      met: false,
      hint: "先辞职（resignJob）再创业。",
    });
  }

  const expected = expectedDailyRevenue(prof, { scale: 1, branches: 0, categories: 1, online: kind === "online", reputation: 50, skillLevel: ctx.skillLevel, employees: 0 });
  return {
    professionId: prof.id,
    kind,
    startupCost,
    eligible: reqs.every((r) => r.met),
    requirements: reqs,
    expectedDailyMin: Math.round(expected * 0.55),
    expectedDailyMax: Math.round(expected * 1.45),
  };
}

export interface BusinessState {
  professionId: string;
  sceneId: string;
  districtId: string;
  scale: number;
  branches: number;
  categories: number;
  online: boolean;
  reputation: number;
  employees: Array<{ npcId: string; name: string; professionId: string; dailyWage: number; skillLevel: number }>;
  startedDay: number;
  lastRevenue: number;
  lastProfit: number;
  lossStreak: number;
  totalProfit: number;
  status: "active" | "closed";
  /** 最近一次经营班次 day（防同日重复） */
  lastShiftDay?: number;
}

export function normalizeBusiness(raw: unknown): BusinessState | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const o = raw as Record<string, unknown>;
  if (typeof o.professionId !== "string" || !professionOf(o.professionId)) return null;
  if (o.status === "closed") return null;
  const num = (v: unknown, d: number) => (typeof v === "number" && Number.isFinite(v) ? v : d);
  const employees = Array.isArray(o.employees)
    ? (o.employees as Array<Record<string, unknown>>)
        .filter((e) => e && typeof e.npcId === "string" && typeof e.name === "string")
        .map((e) => ({
          npcId: String(e.npcId),
          name: String(e.name),
          professionId: typeof e.professionId === "string" ? e.professionId : String(o.professionId),
          dailyWage: Math.max(0, Math.round(num(e.dailyWage, 150))),
          skillLevel: clamp(Math.round(num(e.skillLevel, 2)), 1, 10),
        }))
    : [];
  return {
    professionId: o.professionId,
    sceneId: typeof o.sceneId === "string" ? o.sceneId : "",
    districtId: typeof o.districtId === "string" ? o.districtId : "oldtown",
    scale: clamp(Math.round(num(o.scale, 1)), 1, 5),
    branches: clamp(Math.round(num(o.branches, 0)), 0, 3),
    categories: clamp(Math.round(num(o.categories, 1)), 1, 4),
    online: o.online === true,
    reputation: clamp(Math.round(num(o.reputation, 50)), 0, 100),
    employees,
    startedDay: Math.max(0, Math.round(num(o.startedDay, 0))),
    lastRevenue: Math.round(num(o.lastRevenue, 0)),
    lastProfit: Math.round(num(o.lastProfit, 0)),
    lossStreak: Math.max(0, Math.round(num(o.lossStreak, 0))),
    totalProfit: Math.round(num(o.totalProfit, 0)),
    status: "active",
    lastShiftDay: typeof o.lastShiftDay === "number" ? o.lastShiftDay : undefined,
  };
}

export interface EmploymentState {
  professionId: string;
  sceneId: string;
  districtId: string;
  channel: string;
  hiredDay: number;
  absentStreak: number;
  lastWorkDay: number;
  shiftsDone: number;
}

export function normalizeEmployment(raw: unknown): EmploymentState | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const o = raw as Record<string, unknown>;
  if (typeof o.professionId !== "string" || !professionOf(o.professionId)) return null;
  const num = (v: unknown, d: number) => (typeof v === "number" && Number.isFinite(v) ? v : d);
  return {
    professionId: o.professionId,
    sceneId: typeof o.sceneId === "string" ? o.sceneId : "",
    districtId: typeof o.districtId === "string" ? o.districtId : "oldtown",
    channel: typeof o.channel === "string" ? o.channel : "scene",
    hiredDay: Math.max(0, Math.round(num(o.hiredDay, 0))),
    absentStreak: Math.max(0, Math.round(num(o.absentStreak, 0))),
    lastWorkDay: Math.round(num(o.lastWorkDay, -1)),
    shiftsDone: Math.max(0, Math.round(num(o.shiftsDone, 0))),
  };
}

/** 全职排班：周一至周五上班（weekdayOf：0=周一…6=周日，见 time.ts） */
export function isWorkDay(day: number): boolean {
  return weekdayOf(day * 1440) <= 4;
}

const DISTRICT_FOOTFALL: Record<string, number> = {
  downtown: 1.25,
  binjiang: 1.15,
  university: 1.1,
  oldtown: 1.0,
  anping: 0.9,
  linjiangtown: 0.8,
  liuxi: 0.7,
};

export interface RevenueShape {
  scale: number;
  branches: number;
  categories: number;
  online: boolean;
  reputation: number;
  skillLevel: number;
  employees: number;
  districtId?: string;
}

/** 期望日营收（毛收入）：以职业日薪上限为锚，规模/分店/品类/线上/口碑/技能/员工放大 */
export function expectedDailyRevenue(prof: ProfessionDef, shape: RevenueShape): number {
  const base = prof.dailyPay[1] * (1.0 + prof.tier * 0.3);
  const mult =
    (1 + 0.35 * (shape.scale - 1)) *
    (1 + 0.55 * shape.branches) *
    (1 + 0.15 * (shape.categories - 1)) *
    (shape.online ? 1.25 : 1) *
    (0.7 + (shape.reputation / 100) * 0.6) *
    (0.85 + shape.skillLevel * 0.03) *
    (1 + shape.employees * 0.12) *
    (DISTRICT_FOOTFALL[shape.districtId ?? "oldtown"] ?? 1);
  return base * mult;
}

/** 固定日成本（租金摊销/水电/耗材，不含员工工资） */
export function businessDailyFixedCost(prof: ProfessionDef, shape: RevenueShape): number {
  const kind = businessKindOf(prof);
  const baseByKind = { stall: 55, online: 80, shop: 260, licensed: 320, service: 150 }[kind];
  return Math.round(
    baseByKind *
      prof.tier *
      (1 + 0.3 * (shape.scale - 1)) *
      (1 + 0.7 * shape.branches) *
      (shape.online && kind !== "online" ? 1.1 : 1),
  );
}

export interface BusinessDayResult {
  revenue: number;
  costs: number;
  employeeWages: number;
  profit: number;
  loss: boolean;
  /** 结算后口碑（盈利微涨、亏损微跌，钳 0–100） */
  reputation: number;
}

/**
 * 创业日结：营收 = 期望 × 客流种子波动（0.4–1.6，右偏），
 * 利润 = 营收 − 固定成本 − 员工工资，可为负。
 * 同种子同日同生意恒定（rollover 重跑不漂移）。
 */
export function businessDaySettlement(
  seed: string,
  day: number,
  prof: ProfessionDef,
  biz: BusinessState,
  skillLevel: number,
): BusinessDayResult {
  const shape: RevenueShape = {
    scale: biz.scale,
    branches: biz.branches,
    categories: biz.categories,
    online: biz.online,
    reputation: biz.reputation,
    skillLevel,
    employees: biz.employees.length,
    districtId: biz.districtId,
  };
  const expected = expectedDailyRevenue(prof, shape);
  const r = seededRandom(seed, "biz-revenue", day, prof.id, biz.startedDay);
  // 客流波动：0.25–1.75 均匀（冷清日真亏损，旺日翻倍，亏损率约两到三成）
  const footfall = 0.25 + r * 1.5;
  const weekendBoost = isWorkDay(day) ? 1 : 1.12;
  const revenue = Math.round(expected * footfall * weekendBoost);
  const fixed = businessDailyFixedCost(prof, shape);
  const employeeWages = biz.employees.reduce((s, e) => s + e.dailyWage, 0);
  const costs = fixed + employeeWages;
  const profit = revenue - costs;
  const reputation = profit >= 0 ? (biz.reputation < 75 ? biz.reputation + 1 : biz.reputation) : clamp(biz.reputation - 2, 0, 100);
  return { revenue, costs, employeeWages, profit, loss: profit < 0, reputation };
}

/** 发展路径成本：扩规模/分店/新品类/线上渠道；已达上限返回 null */
export function expandCostOf(prof: ProfessionDef, biz: BusinessState, kind: "scale" | "branch" | "category" | "online"): number | null {
  const tierFactor = 0.6 + prof.tier * 0.4;
  switch (kind) {
    case "scale":
      return biz.scale >= 5 ? null : Math.round(12000 * biz.scale * tierFactor);
    case "branch":
      return biz.branches >= 3 ? null : Math.round(35000 * (biz.branches + 1) * tierFactor);
    case "category":
      return biz.categories >= 4 ? null : Math.round(7000 * biz.categories * tierFactor);
    case "online":
      return biz.online ? null : Math.round(6000 * tierFactor);
  }
}

export const SCALE_NAMES = ["", "小摊/小店", "标准店", "大店", "旗舰店", "连锁总部"];

// ---------------------------------------------------------------------------
// 经济模拟器（平衡测试用纯函数）
// ---------------------------------------------------------------------------

export type EconomyStrategy = "parttime" | "fulltime" | "business";

export interface EconomyResult {
  strategy: EconomyStrategy;
  days: number;
  startMoney: number;
  endMoney: number;
  /** 账期日现金不足缴账单（逾期） */
  overdue: boolean;
  avgDailyNet: number;
  lossDays: number;
  totalIncome: number;
  totalExpense: number;
}

/**
 * 经济模拟：吃饭 ¥24/天（食堂套餐×2 口径）、账单每 30 天
 * 房租+水电煤基准+话费（balance.ts），起始现金默认 STARTING_MONEY
 * （创业策略默认带 ¥35000 本金并先付 ¥30000 启动金）。
 * 兼职：每周 6 班 tier1 兼职日薪区间种子浮动 ×0.55；
 * 全职：工作日 tier3 日薪区间种子浮动；
 * 创业：tier3 开店项目日结（businessDaySettlement），亏损天计数。
 */
export function simulateEconomy(
  days: number,
  strategy: EconomyStrategy,
  opts: { seed?: string; startMoney?: number; skillLevel?: number } = {},
): EconomyResult {
  const seed = opts.seed ?? "economy-sim";
  const skillLevel = opts.skillLevel ?? 3;
  let money = opts.startMoney ?? (strategy === "business" ? 35000 : STARTING_MONEY);
  const startMoney = money;
  const foodPerDay = 24;
  const billPerCycle = BILL_AMOUNTS.rent + BILL_AMOUNTS.utilitiesBase + BILL_AMOUNTS.phone;
  let overdue = false;
  let lossDays = 0;
  let totalIncome = 0;
  let totalExpense = 0;

  const partProf = PROFESSIONS.find((p) => p.id === "retail_01") ?? PROFESSIONS[0]!;
  const fullProf = PROFESSIONS.find((p) => p.tier === 3 && !p.partTime) ?? PROFESSIONS[0]!;
  const bizProf = PROFESSIONS.find((p) => p.skill === "cooking" && p.tier === 3) ?? fullProf;
  const biz: BusinessState = {
    professionId: bizProf.id,
    sceneId: "scene_sim",
    districtId: "oldtown",
    scale: 1,
    branches: 0,
    categories: 1,
    online: false,
    reputation: 50,
    employees: [],
    startedDay: 0,
    lastRevenue: 0,
    lastProfit: 0,
    lossStreak: 0,
    totalProfit: 0,
    status: "active",
  };
  if (strategy === "business") {
    money -= 30000;
    totalExpense += 30000;
  }

  for (let day = 1; day <= days; day += 1) {
    let income = 0;
    if (strategy === "parttime") {
      if (weekdayOf(day * 1440) !== 6) {
        income = shiftWage({ prof: partProf, skillLevel: 1, ratio: 0.55, seed, day, salt: "sim-part" });
      }
    } else if (strategy === "fulltime") {
      if (isWorkDay(day)) {
        income = shiftWage({ prof: fullProf, skillLevel, seed, day, salt: "sim-full" });
      }
    } else {
      const r = businessDaySettlement(seed, day, bizProf, biz, Math.max(skillLevel, 5));
      biz.reputation = r.reputation;
      income = r.profit;
      if (r.loss) lossDays += 1;
    }
    money += income;
    if (income >= 0) totalIncome += income;
    else totalExpense += -income;
    money -= foodPerDay;
    totalExpense += foodPerDay;
    if (day % 30 === 0) {
      if (money < billPerCycle) overdue = true;
      money -= billPerCycle;
      totalExpense += billPerCycle;
    }
    if (strategy !== "business" && income === 0) {
      // 休息日不计亏损天（亏损天只对创业有意义）
    }
  }

  return {
    strategy,
    days,
    startMoney,
    endMoney: Math.round(money),
    overdue,
    avgDailyNet: Math.round(((money - startMoney) / days) * 10) / 10,
    lossDays,
    totalIncome: Math.round(totalIncome),
    totalExpense: Math.round(totalExpense),
  };
}
