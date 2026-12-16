/**
 * 警察上门与逮捕引擎（Wave 16）：纯函数、种子确定性。
 * 通缉等级/监控覆盖/上门与临检概率/躲藏判定/拘留罚款/案底影响全代码结算，
 * AI 不参与任何警务判断。案件侦办本身在 story/police.ts（assessCrime/advancePoliceDay）。
 */
import { clamp, seededRandom } from "./rng.ts";

/** 世界片区 id → 监控覆盖率 0..1（市中心高、柳溪村低） */
export const CAMERA_COVERAGE: Record<string, number> = {
  downtown: 0.85,
  binjiang: 0.7,
  university: 0.45,
  oldtown: 0.35,
  anping: 0.25,
  linjiangtown: 0.15,
  liuxi: 0.05,
};

export function cameraCoverageOf(districtId: string): number {
  return CAMERA_COVERAGE[districtId] ?? 0.3;
}

/** 世界片区 id → story/police.ts 的警力档案 id（修 cbd/liuxicun 旧命名对不齐） */
export function policeProfileIdOf(districtId: string): string {
  if (districtId === "downtown") return "cbd";
  if (districtId === "liuxi") return "liuxicun";
  return districtId;
}

/**
 * 监控对破案进度的加成倍率：覆盖率越高，advancePoliceDay 的证据/进度越快。
 * actions 侧以 evidence 增量形式体现（见 cameraEvidenceBonus）。
 */
export function cameraEvidenceBonus(districtId: string): number {
  return Math.round(cameraCoverageOf(districtId) * 20);
}

export interface WantedCaseLike {
  id: string;
  severity: number;
  tier: string;
  status: string;
  createdAtMinute: number;
  solvedAtMinute?: number | null;
}

export interface WantedState {
  /** 通缉点数（已破未捕案件严重度累计，随天衰减） */
  points: number;
  /** 0 无通缉 … 5 全市通缉 */
  level: number;
  caseIds: string[];
  sinceMinute: number;
  lastVisitDay: number;
  /** 拒捕逃脱次数（加重通缉） */
  escapes: number;
}

export const WANTED_LEVEL_THRESHOLDS = [0, 20, 45, 80, 130, 200] as const;
export const WANTED_LABELS = ["无通缉", "留意", "通缉", "重点通缉", "全市通缉", "专案追捕"] as const;
/** 通缉点数每日衰减（躲得久热度降，但已破案件不消失） */
export const WANTED_DECAY_PER_DAY = 3;

export function wantedLevelOf(points: number): number {
  let level = 0;
  for (let i = 1; i < WANTED_LEVEL_THRESHOLDS.length; i += 1) {
    if (points >= WANTED_LEVEL_THRESHOLDS[i]!) level = i;
  }
  return level;
}

/**
 * 由已破未捕案件重算通缉：points = Σ严重度 − 衰减（自最早破案日起每天 -3，下限为
 * 最高单案严重度的 40%，躲藏只能降热度不能洗掉大案）。escapes 每次 +25 点。
 */
export function computeWanted(
  cases: WantedCaseLike[],
  day: number,
  escapes = 0,
  lastVisitDay = -1,
): WantedState | null {
  const solved = cases.filter((c) => c.status === "solved");
  if (solved.length === 0 && escapes === 0) return null;
  const raw = solved.reduce((s, c) => s + c.severity, 0) + escapes * 25;
  const firstSolvedDay = solved.length
    ? Math.min(...solved.map((c) => Math.floor((c.solvedAtMinute ?? c.createdAtMinute) / 1440)))
    : day;
  const floorPoints = solved.length ? Math.ceil(Math.max(...solved.map((c) => c.severity)) * 0.4) : 0;
  const points = Math.max(floorPoints, raw - Math.max(0, day - firstSolvedDay) * WANTED_DECAY_PER_DAY);
  if (points <= 0) return null;
  return {
    points,
    level: Math.max(1, wantedLevelOf(points)),
    caseIds: solved.map((c) => c.id),
    sinceMinute: firstSolvedDay * 1440,
    lastVisitDay,
    escapes,
  };
}

export function normalizeWanted(raw: unknown): WantedState | null {
  if (!raw || typeof raw !== "object") return null;
  const w = raw as Record<string, unknown>;
  // 旧口径 {caseId, sinceMinute, level:"major"}：按档位折算点数兼容老档
  if (typeof w.points !== "number") {
    const tierPoints: Record<string, number> = { minor: 15, ordinary: 30, major: 60, severe: 100 };
    const points = tierPoints[String(w.level)] ?? 30;
    return {
      points,
      level: Math.max(1, wantedLevelOf(points)),
      caseIds: typeof w.caseId === "string" ? [w.caseId] : [],
      sinceMinute: typeof w.sinceMinute === "number" ? w.sinceMinute : 0,
      lastVisitDay: -1,
      escapes: 0,
    };
  }
  const points = Math.max(0, Math.round(w.points));
  if (points <= 0) return null;
  return {
    points,
    level: Math.max(1, wantedLevelOf(points)),
    caseIds: Array.isArray(w.caseIds) ? w.caseIds.filter((x): x is string => typeof x === "string") : [],
    sinceMinute: typeof w.sinceMinute === "number" ? w.sinceMinute : 0,
    lastVisitDay: typeof w.lastVisitDay === "number" ? w.lastVisitDay : -1,
    escapes: typeof w.escapes === "number" ? Math.max(0, Math.round(w.escapes)) : 0,
  };
}

/** 警察上门概率/天：通缉 ≥2 级才上门，等级越高越勤；上门后至少隔 2 天 */
export function policeVisitChance(level: number): number {
  if (level < 2) return 0;
  return clamp(0.12 + (level - 2) * 0.14, 0, 0.65);
}

export function policeVisitToday(seed: string, day: number, wanted: WantedState | null): boolean {
  if (!wanted || wanted.level < 2) return false;
  if (day - wanted.lastVisitDay < 3) return false;
  return seededRandom(seed, "police-visit", day, wanted.level) < policeVisitChance(wanted.level);
}

/** 临检场景：派出所/政务、医院、车站（type 或名称命中） */
export function isCheckpointScene(sceneType: string, sceneName: string): boolean {
  if (["government", "hospital", "hospital_emergency", "station"].includes(sceneType)) return true;
  return /派出所|公安局|警务|医院|车站|火车站|客运站/.test(sceneName);
}

export function isPoliceStationScene(sceneType: string, sceneName: string): boolean {
  return sceneType === "government" || /派出所|公安局|警务|政务/.test(sceneName);
}

/** 临检被认出概率：通缉等级 + 场景监控 */
export function checkpointChance(level: number, districtId: string): number {
  if (level < 1) return 0;
  return clamp(0.08 + level * 0.09 + cameraCoverageOf(districtId) * 0.15, 0, 0.8);
}

export function checkpointToday(
  seed: string,
  day: number,
  sceneId: string,
  districtId: string,
  wanted: WantedState | null,
): boolean {
  if (!wanted) return false;
  return seededRandom(seed, "checkpoint", day, sceneId) < checkpointChance(wanted.level, districtId);
}

/** 躲藏成功率：敏捷为主，室内/私密场景加成，通缉越高越难躲 */
export function hideChance(agility: number, level: number, indoor: boolean, atHome: boolean): number {
  return clamp(0.25 + (agility - 50) * 0.006 - level * 0.05 + (indoor ? 0.1 : 0) + (atHome ? 0.08 : 0), 0.05, 0.85);
}

export interface DetentionPlan {
  days: number;
  fine: number;
  reputationLoss: number;
  label: string;
}

/**
 * 拘留结算口径：按已破案件总严重度分档。
 * minor 总和<20：训诫/罚款不拘留；ordinary：1–3 天；major：4–7 天；severe/多案：8–15 天。
 * 自首 -40%（天数与罚款），拒捕被抓 +50% 天数。未成年：教育训诫不拘留、罚款减半。
 */
export function detentionPlan(
  totalSeverity: number,
  caseCount: number,
  opts: { surrender?: boolean; resisted?: boolean; minor?: boolean } = {},
): DetentionPlan {
  let days: number;
  let fine: number;
  let label: string;
  if (totalSeverity < 20) {
    days = 0; fine = 200 + totalSeverity * 10; label = "批评教育并罚款";
  } else if (totalSeverity < 45) {
    days = 1 + Math.floor((totalSeverity - 20) / 12); fine = 500 + totalSeverity * 20; label = "行政拘留";
  } else if (totalSeverity < 80) {
    days = 4 + Math.floor((totalSeverity - 45) / 12); fine = 1500 + totalSeverity * 40; label = "行政拘留（较重）";
  } else {
    days = Math.min(15, 8 + Math.floor((totalSeverity - 80) / 20) + Math.max(0, caseCount - 1));
    fine = 3000 + totalSeverity * 60; label = "拘留并移送审查";
  }
  if (opts.surrender) {
    days = Math.floor(days * 0.6);
    fine = Math.round(fine * 0.6);
  }
  if (opts.resisted) days = Math.ceil(days * 1.5);
  if (opts.minor) {
    return { days: 0, fine: Math.round(fine / 2), reputationLoss: 3, label: "教育训诫（未成年不拘留）" };
  }
  return {
    days,
    fine,
    reputationLoss: 5 + Math.min(20, Math.floor(totalSeverity / 6)),
    label,
  };
}

export interface CriminalRecord {
  count: number;
  totalDays: number;
  totalFine: number;
  lastDay: number;
  labels: string[];
  minorWarnings: number;
}

export function normalizeRecord(raw: unknown): CriminalRecord | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const count = typeof r.count === "number" ? Math.max(0, Math.round(r.count)) : 0;
  const minorWarnings = typeof r.minorWarnings === "number" ? Math.max(0, Math.round(r.minorWarnings)) : 0;
  if (count === 0 && minorWarnings === 0) return null;
  return {
    count,
    totalDays: typeof r.totalDays === "number" ? Math.max(0, Math.round(r.totalDays)) : 0,
    totalFine: typeof r.totalFine === "number" ? Math.max(0, Math.round(r.totalFine)) : 0,
    lastDay: typeof r.lastDay === "number" ? Math.round(r.lastDay) : 0,
    labels: Array.isArray(r.labels) ? r.labels.filter((x): x is string => typeof x === "string").slice(-5) : [],
    minorWarnings,
  };
}

/** 案底对创业证照的影响：有案底证照费上浮、无案底为 1 */
export function recordLicenseFactor(record: CriminalRecord | null): number {
  if (!record || record.count === 0) return 1;
  return 1 + Math.min(0.5, record.count * 0.15);
}

/** 目击传播：目击者越多，熟人圈声誉扩散越广（声誉损失与每位目击者好感损失） */
export function witnessSpread(witnessCount: number): { reputationLoss: number; affectionLossEach: number } {
  if (witnessCount <= 0) return { reputationLoss: 0, affectionLossEach: 0 };
  return {
    reputationLoss: Math.min(8, witnessCount * 2),
    affectionLossEach: 6,
  };
}

/** 上门警察配置：人数随通缉等级，警棍+防刺背心 */
export function policeSquad(level: number): Array<{ name: string; title: string; weaponAttack: number; weaponName: string; armorDefense: number }> {
  const count = level >= 4 ? 3 : 2;
  const names = ["民警老周", "民警小陈", "辅警阿强"];
  return names.slice(0, count).map((name, i) => ({
    name,
    title: i === 2 ? "辅警" : "民警",
    weaponAttack: 9,
    weaponName: "警棍",
    armorDefense: 10,
  }));
}
