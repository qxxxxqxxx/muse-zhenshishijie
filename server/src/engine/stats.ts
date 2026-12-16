/**
 * 五维属性引擎（Wave 12）：力量/敏捷/体质/魅力/智力，纯函数无 DB 依赖。
 * 玩家五维存 players.flags.stats；NPC 五维按种子+年龄+职业派生不落库。
 * 派生值（攻击/防御/生命/先手/负重/社交/移动）全代码结算，AI 不参与。
 */
import { clamp, mix32 } from "./rng.ts";

export const STAT_KEYS = ["strength", "agility", "constitution", "charm", "intelligence"] as const;
export type StatKey = (typeof STAT_KEYS)[number];

export const STAT_LABELS: Record<StatKey, string> = {
  strength: "力量",
  agility: "敏捷",
  constitution: "体质",
  charm: "魅力",
  intelligence: "智力",
};

export type FiveStats = Record<StatKey, number>;

export interface PlayerStatsState extends FiveStats {
  /** 各维当前升级经验进度（满 expForNext 升 1 点） */
  exp: FiveStats;
}

export const STAT_CAP = 100;

function clampStatValue(v: number): number {
  return Math.max(1, Math.min(STAT_CAP, Math.round(v)));
}

function roll(seed: string, part: string, lo: number, hi: number): number {
  return lo + (mix32(seed, "stat", part) % (hi - lo + 1));
}

export interface LegacyStatColumns {
  knowledge?: number | null;
  charm?: number | null;
  physique?: number | null;
  agility?: number | null;
}

/**
 * 玩家五维补掷（老档兼容）：敏捷/魅力/智力(knowledge)/体质(physique) 沿用现有列，
 * 力量无旧列，按存档种子确定性掷 35–65。同种子同结果，重复调用不漂移。
 */
export function seedPlayerStats(seed: string, cols: LegacyStatColumns = {}): PlayerStatsState {
  const fromCol = (v: number | null | undefined, part: string) =>
    typeof v === "number" && Number.isFinite(v) && v > 0 ? clampStatValue(v) : roll(seed, part, 35, 65);
  return {
    strength: roll(seed, "strength", 35, 65),
    agility: fromCol(cols.agility, "agility"),
    constitution: fromCol(cols.physique, "constitution"),
    charm: fromCol(cols.charm, "charm"),
    intelligence: fromCol(cols.knowledge, "intelligence"),
    exp: { strength: 0, agility: 0, constitution: 0, charm: 0, intelligence: 0 },
  };
}

/** flags.stats 任意形状 → 合法 PlayerStatsState；缺失/坏数据返回 null（由上层补掷）。 */
export function normalizeStatsState(raw: unknown): PlayerStatsState | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const obj = raw as Record<string, unknown>;
  const out = {} as PlayerStatsState;
  for (const key of STAT_KEYS) {
    const v = obj[key];
    if (typeof v !== "number" || !Number.isFinite(v)) return null;
    out[key] = clampStatValue(v);
  }
  const expRaw = (obj.exp && typeof obj.exp === "object" ? obj.exp : {}) as Record<string, unknown>;
  out.exp = { strength: 0, agility: 0, constitution: 0, charm: 0, intelligence: 0 };
  for (const key of STAT_KEYS) {
    const v = expRaw[key];
    out.exp[key] = typeof v === "number" && Number.isFinite(v) ? Math.max(0, Math.floor(v)) : 0;
  }
  return out;
}

/** 升 1 点所需经验：随当前值递增（50 点需 300，90 点需 700）。 */
export function expForNext(current: number): number {
  return 100 + clampStatValue(current) * 4;
}

export interface AddExpResult {
  state: PlayerStatsState;
  gained: number;
}

/** 成长接口（工作/锻炼/课程/战斗后续波调用）：加经验，满格升点，封顶 100。纯函数不改入参。 */
export function addStatExp(state: PlayerStatsState, key: StatKey, amount: number): AddExpResult {
  const next: PlayerStatsState = { ...state, exp: { ...state.exp } };
  let gained = 0;
  let exp = next.exp[key] + Math.max(0, Math.floor(amount));
  while (next[key] < STAT_CAP && exp >= expForNext(next[key])) {
    exp -= expForNext(next[key]);
    next[key] += 1;
    gained += 1;
  }
  next.exp[key] = next[key] >= STAT_CAP ? 0 : exp;
  return { state: next, gained };
}

export interface DerivedStats {
  attack: number;
  defense: number;
  maxHp: number;
  initiative: number;
  carryKg: number;
  socialBonus: number;
  /** 步行耗时倍率（<1 更快），Wave 13/出行微调用 */
  moveFactor: number;
}

/** 派生值：effective 为含装备加成的五维；weaponAttack/armorDefense 来自装备汇总。 */
export function derivedOf(effective: FiveStats, weaponAttack = 0, armorDefense = 0): DerivedStats {
  return {
    attack: Math.round(effective.strength * 0.6) + weaponAttack,
    defense: Math.round(effective.constitution * 0.3) + armorDefense,
    maxHp: 60 + effective.constitution * 2,
    initiative: effective.agility,
    carryKg: Math.round((10 + effective.strength * 0.5) * 10) / 10,
    socialBonus: Math.round((effective.charm - 50) / 5),
    moveFactor: Math.round(clamp(1 - (effective.agility - 50) * 0.002, 0.85, 1.1) * 1000) / 1000,
  };
}

const TITLE_BONUS: Array<[RegExp, Partial<FiveStats>]> = [
  [/保安|警察|特警|军人|消防|运动员|健身|武术|拳击|搬运|建筑工|快递|外卖/, { strength: 18, constitution: 12, agility: 8 }],
  [/医生|护士|教授|教师|工程师|程序员|研究员|律师|会计|分析师|科学家/, { intelligence: 18 }],
  [/销售|主播|主持|演员|模特|公关|客服|导购|经纪/, { charm: 16, agility: 4 }],
  [/司机|骑手|运动员|舞蹈|快递|外卖/, { agility: 14 }],
  [/老板|经理|总监|校长|院长|局长|董事长/, { intelligence: 10, charm: 10 }],
  [/农民|渔民|矿工|环卫|保洁|厨师/, { constitution: 12, strength: 8 }],
];

/**
 * NPC 五维派生：种子掷基础 30–70，年龄曲线（未成年与高龄力量体质下降），
 * 职业关键词修正。不落库，同 seed+npcId 恒定。
 */
export function npcStatsOf(seed: string, npcId: string, age: number, title: string): FiveStats {
  const base = {} as FiveStats;
  for (const key of STAT_KEYS) base[key] = roll(`${seed}:${npcId}`, key, 30, 70);
  if (age < 18) {
    const f = 0.45 + (age / 18) * 0.4;
    base.strength = clampStatValue(base.strength * f);
    base.constitution = clampStatValue(base.constitution * (f + 0.15));
    base.agility = clampStatValue(base.agility * (f + 0.25));
  } else if (age >= 60) {
    const drop = Math.min(25, (age - 60) * 0.8);
    base.strength = clampStatValue(base.strength - drop);
    base.agility = clampStatValue(base.agility - drop);
    base.constitution = clampStatValue(base.constitution - drop * 0.7);
  }
  for (const [re, bonus] of TITLE_BONUS) {
    if (!re.test(title)) continue;
    for (const key of STAT_KEYS) {
      const b = bonus[key];
      if (b) base[key] = clampStatValue(base[key] + b);
    }
  }
  return base;
}
