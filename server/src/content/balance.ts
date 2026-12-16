/**
 * 生活数值平衡配置（Wave 1）：时间/需求衰减、睡眠、账单周期。
 * 数值全部由服务端代码结算，AI 只写文本（见执行方案 §2）。
 */

/**
 * 新档起始现金（Wave 7 平衡）：无打工收入的阶段，首月日常开支约
 * 吃饭 ¥24/天 × 30 + 首期账单约 ¥989 ≈ ¥1,709；原 ¥1,200 必在首个账期前
 * 饿肚子或逾期。¥2,000 刚好撑过第一个月并留少量交通钱，电动车（¥2,600）
 * 仍需攒钱，不破坏车辆进度。
 */
export const STARTING_MONEY = 2000;

/** 醒着每小时的需求衰减 */
export const DECAY_PER_HOUR = {
  satiety: 5,
  energy: 4,
} as const;

/** 需求警示阈值：低于即置标记 */
export const NEED_THRESHOLDS = {
  /** satiety < 20 → hungry */
  hungryBelow: 20,
  /** energy < 15 → exhausted */
  exhaustedBelow: 15,
} as const;

export const STAT_MIN = 0;
export const STAT_MAX = 100;

/** 睡眠：睡到下一个 07:00 */
export const WAKE_MINUTE_OF_DAY = 7 * 60;

export const SLEEP_RECOVERY = {
  energy: 100,
  moodDelta: 5,
  healthDelta: 3,
  satietyDelta: -10,
  /** 醒来饱食下限 */
  satietyFloor: 10,
} as const;

/** 账单：自建档 day 0 起每 30 天一个账期（day 30/60/90… 为账单日） */
export const BILL_CYCLE_DAYS = 30;

export const BILL_AMOUNTS = {
  rent: 800,
  /** 水电煤基准，实际 ±30 按种子波动 */
  utilitiesBase: 150,
  utilitiesSwing: 30,
  phone: 39,
} as const;

export const BILL_LABELS: Record<string, string> = {
  rent: "房租",
  utilities: "水电煤",
  phone: "话费",
  insurance: "车险",
  loan: "贷款月供",
  fine: "罚款债务",
  mortgage: "房贷月供",
};

/** 逾期账单每天的声誉惩罚（每张逾期账单） */
export const OVERDUE_REPUTATION_PER_DAY = -2;

/** waitMinutes 只接受这些档位 */
export const WAIT_OPTIONS = [5, 15, 30, 60, 120] as const;

/** 玩家住处（Wave 1 新增场景） */
export const PLAYER_HOME_SCENE_ID = "scene_oldtown_rental";
export const PLAYER_HOUSING_ID = "rental_1";
