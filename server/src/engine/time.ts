/** 游戏时间工具：最小单位 1 分钟，从「第 1 天 00:00」起算的绝对分钟。 */

export const MINUTES_PER_DAY = 1440;

export type TimeBand = "dawn" | "morning" | "noon" | "afternoon" | "evening" | "night" | "lateNight";

const BAND_LABELS: Record<TimeBand, string> = {
  dawn: "清晨",
  morning: "上午",
  noon: "午间",
  afternoon: "下午",
  evening: "傍晚",
  night: "夜晚",
  lateNight: "深夜",
};

export function dayIndex(absMinute: number): number {
  return Math.floor(absMinute / MINUTES_PER_DAY);
}

export function minuteOfDay(absMinute: number): number {
  return ((absMinute % MINUTES_PER_DAY) + MINUTES_PER_DAY) % MINUTES_PER_DAY;
}

export function formatClock(absMinute: number): string {
  const m = minuteOfDay(absMinute);
  const hh = Math.floor(m / 60);
  const mm = m % 60;
  return `${String(hh).padStart(2, "0")}:${String(mm).padStart(2, "0")}`;
}

export function formatDayTime(absMinute: number): string {
  return `第${dayIndex(absMinute) + 1}天 ${formatClock(absMinute)}`;
}

/** 第 1 天是周一：0 周一 … 6 周日 */
export function weekdayOf(absMinute: number): number {
  return dayIndex(absMinute) % 7;
}

export function isWeekend(absMinute: number): boolean {
  const w = weekdayOf(absMinute);
  return w === 5 || w === 6;
}

export function timeBand(absMinute: number): TimeBand {
  const h = minuteOfDay(absMinute) / 60;
  if (h >= 5 && h < 8) return "dawn";
  if (h >= 8 && h < 12) return "morning";
  if (h >= 12 && h < 14) return "noon";
  if (h >= 14 && h < 18) return "afternoon";
  if (h >= 18 && h < 21) return "evening";
  if (h >= 21 || h < 0) {
    if (h >= 23 || h < 5) return "lateNight";
    return "night";
  }
  return "lateNight";
}

export function timeBandLabel(band: TimeBand): string {
  return BAND_LABELS[band];
}
