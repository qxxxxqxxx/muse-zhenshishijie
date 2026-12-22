/** 游戏时间工具：最小单位 1 分钟，绝对分钟 0 = 2026/06/01 00:00（周一，用户定版）。
 * 内部 game_minute 不变，只改显示层与节日映射，旧存档兼容。 */
export const GAME_START = { year: 2026, month: 6, date: 1 } as const;
const START_UTC = Date.UTC(GAME_START.year, GAME_START.month - 1, GAME_START.date);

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

/** dayIndex（0=2026/06/01）→ 真实历法日期 */
export function dateOfDayIndex(day: number): { year: number; month: number; date: number } {
  const d = new Date(START_UTC + day * 86_400_000);
  return { year: d.getUTCFullYear(), month: d.getUTCMonth() + 1, date: d.getUTCDate() };
}

/** 2026/06/01 式（用户定版）；short=true → 06/01 */
export function formatDate(day: number, short = false): string {
  const { year, month, date } = dateOfDayIndex(day);
  const mm = String(month).padStart(2, "0");
  const dd = String(date).padStart(2, "0");
  return short ? `${mm}/${dd}` : `${year}/${mm}/${dd}`;
}

export function formatDayTime(absMinute: number): string {
  return `${formatDate(dayIndex(absMinute))} ${formatClock(absMinute)}`;
}

const WEEKDAY_LABELS = ["周一", "周二", "周三", "周四", "周五", "周六", "周日"] as const;
export function weekdayLabel(absMinute: number): string {
  return WEEKDAY_LABELS[weekdayOf(absMinute)]!;
}

/** 2026/06/01 是周一：0 周一 … 6 周日（与真实历法一致） */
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
