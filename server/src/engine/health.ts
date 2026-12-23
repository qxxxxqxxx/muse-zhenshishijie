/**
 * 健康/伤势简化状态（Wave46）：战斗系统删除后，伤势只保留生活状态
 * （生病/意外等来源与医院治疗），不再由战斗产生。
 * 形状与旧 flags.injury 兼容，老存档伤势可继续自然恢复/治疗。
 */
export type InjuryGrade = "light" | "serious" | "fracture";

export interface InjuryState {
  grade: InjuryGrade;
  label: string;
  sinceDay: number;
  recoverDay: number;
  workFactor: number;
  moveFactor: number;
  energyRecoveryFactor: number;
  treatCost: number;
  treatMinutes: number;
}

const INJURY_TABLE: Record<
  InjuryGrade,
  { label: string; days: number; workFactor: number; moveFactor: number; energyRecoveryFactor: number; treatCost: number; treatMinutes: number }
> = {
  light: { label: "轻伤", days: 2, workFactor: 0.85, moveFactor: 1.1, energyRecoveryFactor: 0.9, treatCost: 120, treatMinutes: 45 },
  serious: { label: "重伤", days: 5, workFactor: 0.6, moveFactor: 1.3, energyRecoveryFactor: 0.7, treatCost: 650, treatMinutes: 150 },
  fracture: { label: "骨折", days: 10, workFactor: 0.4, moveFactor: 1.6, energyRecoveryFactor: 0.55, treatCost: 1800, treatMinutes: 300 },
};

export function makeInjury(grade: InjuryGrade, sinceDay: number): InjuryState {
  const t = INJURY_TABLE[grade];
  return {
    grade,
    label: t.label,
    sinceDay,
    recoverDay: sinceDay + t.days,
    workFactor: t.workFactor,
    moveFactor: t.moveFactor,
    energyRecoveryFactor: t.energyRecoveryFactor,
    treatCost: t.treatCost,
    treatMinutes: t.treatMinutes,
  };
}

/** flags.injury 任意形状 → 合法 InjuryState；坏数据返回 null。 */
export function normalizeInjury(raw: unknown): InjuryState | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const o = raw as Record<string, unknown>;
  const grade = o.grade;
  if (grade !== "light" && grade !== "serious" && grade !== "fracture") return null;
  const sinceDay = typeof o.sinceDay === "number" ? o.sinceDay : 0;
  const base = makeInjury(grade, sinceDay);
  return {
    ...base,
    label: typeof o.label === "string" && o.label ? o.label : base.label,
    recoverDay: typeof o.recoverDay === "number" ? o.recoverDay : base.recoverDay,
  };
}

/** 跨天自然恢复：dayIndex >= recoverDay 则痊愈返回 null。 */
export function injuryAfterDay(injury: InjuryState | null, day: number): InjuryState | null {
  if (!injury) return null;
  return day >= injury.recoverDay ? null : injury;
}

export function isHospitalSceneType(sceneType: string): boolean {
  return sceneType === "hospital" || sceneType === "hospital_ward";
}
