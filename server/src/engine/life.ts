/**
 * 生活引擎（Wave 1）：纯函数，无 DB 依赖，可单测。
 * 时间推进的需求衰减、睡眠计划、账期账单生成、逾期结算口径都在这里；
 * actions.ts 负责落库与跨天编排（rolloverIfNeeded）。
 */
import {
  BILL_AMOUNTS,
  BILL_CYCLE_DAYS,
  DECAY_PER_HOUR,
  NEED_THRESHOLDS,
  OVERDUE_REPUTATION_PER_DAY,
  SLEEP_RECOVERY,
  STAT_MAX,
  STAT_MIN,
  WAKE_MINUTE_OF_DAY,
} from "../content/balance.ts";
import { mix32 } from "./rng.ts";
import { MINUTES_PER_DAY, dayIndex, minuteOfDay } from "./time.ts";

export function clampStat(value: number): number {
  return Math.max(STAT_MIN, Math.min(STAT_MAX, Math.round(value)));
}

export interface NeedFlags {
  hungry: boolean;
  exhausted: boolean;
}

export function needFlags(satiety: number, energy: number): NeedFlags {
  return {
    hungry: satiety < NEED_THRESHOLDS.hungryBelow,
    exhausted: energy < NEED_THRESHOLDS.exhaustedBelow,
  };
}

export interface LifeStats {
  satiety: number;
  energy: number;
  mood?: number;
  health?: number;
}

export interface DecayOptions {
  /** 衰减倍率（运动/打工类后续传 >1；默认 1） */
  rateMultiplier?: number;
}

/**
 * 醒着推进 minutes 分钟的需求衰减：饱食 −5/小时、精力 −4/小时，按分钟比例折算。
 * 结果取整并钳在 0–100；mood/health 不随时间自动变化（原样带回）。
 */
export function applyTimeDecay<T extends LifeStats>(
  state: T,
  minutes: number,
  opts: DecayOptions = {},
): T & NeedFlags {
  const mult = opts.rateMultiplier ?? 1;
  const hours = Math.max(0, minutes) / 60;
  const satiety = clampStat(state.satiety - DECAY_PER_HOUR.satiety * hours * mult);
  const energy = clampStat(state.energy - DECAY_PER_HOUR.energy * hours * mult);
  return { ...state, satiety, energy, ...needFlags(satiety, energy) };
}

export interface SleepPlan {
  wakeMinute: number;
  sleptMinutes: number;
}

/** 睡到下一个 07:00：当前 <07:00 睡则当天 07:00 醒；≥07:00 睡则次日 07:00 醒。 */
export function sleepPlan(gameMinute: number): SleepPlan {
  const day = dayIndex(gameMinute);
  const mod = minuteOfDay(gameMinute);
  const wakeDay = mod < WAKE_MINUTE_OF_DAY ? day : day + 1;
  const wakeMinute = wakeDay * MINUTES_PER_DAY + WAKE_MINUTE_OF_DAY;
  return { wakeMinute, sleptMinutes: wakeMinute - gameMinute };
}

/** 睡醒恢复：energy=100、mood+5、health+3（上限 100）、satiety−10（下限 10）。 */
export function applySleepRecovery<T extends Required<LifeStats>>(state: T): T & NeedFlags {
  const satiety = Math.max(SLEEP_RECOVERY.satietyFloor, clampStat(state.satiety + SLEEP_RECOVERY.satietyDelta));
  const energy = SLEEP_RECOVERY.energy;
  return {
    ...state,
    satiety,
    energy,
    mood: clampStat(state.mood + SLEEP_RECOVERY.moodDelta),
    health: clampStat(state.health + SLEEP_RECOVERY.healthDelta),
    ...needFlags(satiety, energy),
  };
}

export interface BillDraft {
  kind: string;
  amount: number;
}

/**
 * 账期账单：自建档 day 起每 30 天一个账期，只在账期日返回 3 张账单。
 * 水电煤 150±30，按 mix32(seed,"bill",day) 确定性波动（同存档同日恒定）。
 */
export interface HousingBillOpts {
  /** legacy=老档合租小屋（默认旧口径）/ homeless=无房只交话费 / lease=租约房租水电按租约（生成时机由租约 nextRentDay 控制，这里只给水电话费） */
  housing?: "legacy" | "homeless" | "lease";
  utilitiesAmount?: number;
}

export function billScheduleForDay(
  seed: string,
  saveCreatedDay: number,
  day: number,
  opts: HousingBillOpts = {},
): BillDraft[] {
  if (day <= saveCreatedDay) return [];
  if ((day - saveCreatedDay) % BILL_CYCLE_DAYS !== 0) return [];
  const housing = opts.housing ?? "legacy";
  if (housing === "homeless") return [{ kind: "phone", amount: BILL_AMOUNTS.phone }];
  const swing = (mix32(seed, "bill", day) % (BILL_AMOUNTS.utilitiesSwing * 2 + 1)) - BILL_AMOUNTS.utilitiesSwing;
  if (housing === "lease") {
    return [
      { kind: "utilities", amount: opts.utilitiesAmount ?? BILL_AMOUNTS.utilitiesBase + swing },
      { kind: "phone", amount: BILL_AMOUNTS.phone },
    ];
  }
  return [
    { kind: "rent", amount: BILL_AMOUNTS.rent },
    { kind: "utilities", amount: BILL_AMOUNTS.utilitiesBase + swing },
    { kind: "phone", amount: BILL_AMOUNTS.phone },
  ];
}

export interface LoanLike {
  dueDay: number;
  status: string;
  remaining: number;
}

/** 贷款还款日（Wave 2 用，先留口径）：购车 day 起每 30 天一个还款日。 */
export function loanDueForDay(loan: LoanLike, day: number): boolean {
  if (loan.status !== "active" || loan.remaining <= 0) return false;
  return day > loan.dueDay && (day - loan.dueDay) % BILL_CYCLE_DAYS === 0;
}

export interface OverdueBillLike {
  kind: string;
  amount: number;
  dueGameDay: number;
  status: string;
}

/**
 * 逾期结算口径：跨入新的一天时，此前已逾期（dueGameDay < day）的每张账单
 * 当天声誉 OVERDUE_REPUTATION_PER_DAY（−2）。当天刚生成未付的不在当天罚。
 */
export function settleOverdueFlags(
  bills: OverdueBillLike[],
  day: number,
): { overdueCount: number; reputationDelta: number } {
  const overdueCount = bills.filter((b) => b.status === "overdue" && b.dueGameDay < day).length;
  return { overdueCount, reputationDelta: overdueCount === 0 ? 0 : overdueCount * OVERDUE_REPUTATION_PER_DAY };
}

/** 从 minuteBefore 推进到 minuteAfter 时新跨入的 day 列表（每个 0 点一个）。 */
export function crossedDays(minuteBefore: number, minuteAfter: number): number[] {
  const from = dayIndex(minuteBefore);
  const to = dayIndex(minuteAfter);
  const days: number[] = [];
  for (let d = from + 1; d <= to; d += 1) days.push(d);
  return days;
}
