/**
 * 交通配置（Wave 2）：5 种出行方式的标签与参数。
 * 公式与可用性在 engine/transport.ts 纯函数里；等车时间一律隐藏，
 * 只给总耗时与花费（执行方案 Wave 2 / §5 契约，返回值不得出现 wait 字段）。
 */

export type TransportMode = "walk" | "bus" | "ridehail" | "ebike" | "car";

export const TRANSPORT_MODES: Array<{ mode: TransportMode; label: string }> = [
  { mode: "walk", label: "步行" },
  { mode: "bus", label: "公交" },
  { mode: "ridehail", label: "网约车" },
  { mode: "ebike", label: "电动车" },
  { mode: "car", label: "汽车" },
];

export const TRANSPORT_LABELS: Record<TransportMode, string> = {
  walk: "步行",
  bus: "公交",
  ridehail: "网约车",
  ebike: "电动车",
  car: "汽车",
};

/** 步行估算速度：5 分钟 / 公里，km = max(0.3, walkMinutes / 5) */
export const WALK_MINUTES_PER_KM = 5;
export const MIN_KM = 0.3;

/** 公交：票价 ¥2，23:00–05:30 收班（分钟为当日分钟，[start, 1440) ∪ [0, end) 不可用） */
export const BUS_FARE = 2;
export const BUS_SERVICE_END_MINUTE = 23 * 60;
export const BUS_SERVICE_START_MINUTE = 5 * 60 + 30;

/** 网约车：起步价 + 每公里单价 */
export const RIDEHAIL_BASE_FARE = 8;
export const RIDEHAIL_PER_KM = 2.2;

/** 电动车：电量百分比低于此值不可骑（提示充电） */
export const EBIKE_MIN_BATTERY = 15;

/** 汽车：油费每公里单价（元），油量消耗按公里折算百分比 */
export const CAR_FUEL_COST_PER_KM = 0.7;
export const CAR_FUEL_USE_PER_KM = 3;
