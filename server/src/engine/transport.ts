/**
 * 交通引擎（Wave 2）：纯函数，无 DB 依赖，可单测。
 * 5 种方式的总耗时/花费/可用性、贷款月供与还款日口径都在这里；
 * actions.ts 负责读车辆/现金、扣款与落库。
 * 等车时间隐藏在总耗时里，返回对象绝不出现 wait 类字段。
 */
import {
  BUS_FARE,
  BUS_SERVICE_END_MINUTE,
  BUS_SERVICE_START_MINUTE,
  CAR_FUEL_COST_PER_KM,
  CAR_FUEL_USE_PER_KM,
  EBIKE_MIN_BATTERY,
  MIN_KM,
  RIDEHAIL_BASE_FARE,
  RIDEHAIL_PER_KM,
  TRANSPORT_LABELS,
  WALK_MINUTES_PER_KM,
  type TransportMode,
} from "../content/transport.ts";
import { LOAN_DOWN_PAYMENT_RATIO, VEHICLE_BILL_CYCLE_DAYS } from "../content/vehicles.ts";
import { walkMinutes } from "./movement.ts";
import { isInteriorScene } from "../content/places.ts";
import { mix32, round1 } from "./rng.ts";
import { minuteOfDay } from "./time.ts";

export type { TransportMode };

export interface TransportPlan {
  mode: TransportMode;
  label: string;
  /** 总耗时（分钟，含隐藏的等车/取车时间） */
  minutes: number;
  /** 现金花费（元） */
  cost: number;
  available: boolean;
  /** available=false 时的中文原因 */
  reason?: string;
  /** ebike/car 是否已拥有该类车辆（前端打「已购」标） */
  owned?: boolean;
  /** ebike 本次电量消耗（百分比点） */
  batteryUse?: number;
  /** car 本次油量消耗（百分比点） */
  fuelUse?: number;
}

export interface TransportPlansResult {
  fromSceneId: string;
  toSceneId: string;
  /** 步行距离（分钟） */
  distanceMin: number;
  km: number;
  plans: TransportPlan[];
}

export interface TransportContext {
  gameMinute: number;
  money: number;
  /** 已拥有的电动车电量（多辆取最高）；没有则 null */
  ebikeBattery: number | null;
  /** 已拥有的汽车油量（多辆取最高）；没有则 null */
  carFuel: number | null;
}

/** 公交是否在运营时段：05:30–23:00 可用，23:00–05:30 收班 */
export function busInService(gameMinute: number): boolean {
  const mod = minuteOfDay(gameMinute);
  return mod >= BUS_SERVICE_START_MINUTE && mod < BUS_SERVICE_END_MINUTE;
}

/**
 * 两个场景之间的 5 种交通方案。同一对场景耗时/花费恒定且对称
 *（pairHash 只由场景对决定，不随日期/方向变）；可用性随时间/现金/车辆状态变。
 */
export function transportPlans(
  fromSceneId: string,
  toSceneId: string,
  ctx: TransportContext,
): TransportPlansResult {
  const w = walkMinutes(fromSceneId, toSceneId);
  const km = round1(Math.max(MIN_KM, w / WALK_MINUTES_PER_KM));
  const lo = fromSceneId < toSceneId ? fromSceneId : toSceneId;
  const hi = fromSceneId < toSceneId ? toSceneId : fromSceneId;
  const pairHash = mix32("travel", lo, hi);

  const plans: TransportPlan[] = [];

  plans.push({
    mode: "walk",
    label: TRANSPORT_LABELS.walk,
    minutes: w,
    cost: 0,
    available: true,
  });

  const busMinutes = Math.round(w * 0.62) + 9 + (pairHash % 5);
  if (!busInService(ctx.gameMinute)) {
    plans.push({
      mode: "bus",
      label: TRANSPORT_LABELS.bus,
      minutes: busMinutes,
      cost: BUS_FARE,
      available: false,
      reason: "已收班",
    });
  } else if (ctx.money < BUS_FARE) {
    plans.push({
      mode: "bus",
      label: TRANSPORT_LABELS.bus,
      minutes: busMinutes,
      cost: BUS_FARE,
      available: false,
      reason: "现金不足",
    });
  } else {
    plans.push({
      mode: "bus",
      label: TRANSPORT_LABELS.bus,
      minutes: busMinutes,
      cost: BUS_FARE,
      available: true,
    });
  }

  const rideMinutes = Math.max(3, Math.round(w * 0.42) + 3);
  const rideCost = RIDEHAIL_BASE_FARE + Math.round(km * RIDEHAIL_PER_KM);
  plans.push({
    mode: "ridehail",
    label: TRANSPORT_LABELS.ridehail,
    minutes: rideMinutes,
    cost: rideCost,
    available: ctx.money >= rideCost,
    ...(ctx.money >= rideCost ? {} : { reason: "现金不足" }),
  });

  const ebikeMinutes = Math.max(3, Math.round(w * 0.55));
  const batteryUse = Math.max(1, Math.round(ebikeMinutes * 0.8));
  if (ctx.ebikeBattery === null) {
    plans.push({
      mode: "ebike",
      label: TRANSPORT_LABELS.ebike,
      minutes: ebikeMinutes,
      cost: 0,
      available: false,
      reason: "未购买",
      owned: false,
      batteryUse,
    });
  } else if (ctx.ebikeBattery < EBIKE_MIN_BATTERY) {
    plans.push({
      mode: "ebike",
      label: TRANSPORT_LABELS.ebike,
      minutes: ebikeMinutes,
      cost: 0,
      available: false,
      reason: `电量不足（剩 ${ctx.ebikeBattery}%，需 ≥${EBIKE_MIN_BATTERY}%）`,
      owned: true,
      batteryUse,
    });
  } else {
    plans.push({
      mode: "ebike",
      label: TRANSPORT_LABELS.ebike,
      minutes: ebikeMinutes,
      cost: 0,
      available: true,
      owned: true,
      batteryUse,
    });
  }

  const carMinutes = Math.max(3, Math.round(w * 0.38));
  const carCost = Math.round(km * CAR_FUEL_COST_PER_KM);
  const fuelUse = Math.max(2, Math.round(km * CAR_FUEL_USE_PER_KM));
  if (ctx.carFuel === null) {
    plans.push({
      mode: "car",
      label: TRANSPORT_LABELS.car,
      minutes: carMinutes,
      cost: carCost,
      available: false,
      reason: "未购买",
      owned: false,
      fuelUse,
    });
  } else if (ctx.carFuel < fuelUse) {
    plans.push({
      mode: "car",
      label: TRANSPORT_LABELS.car,
      minutes: carMinutes,
      cost: carCost,
      available: false,
      reason: `油量不足（剩 ${ctx.carFuel}%，本次需 ${fuelUse}%）`,
      owned: true,
      fuelUse,
    });
  } else if (ctx.money < carCost) {
    plans.push({
      mode: "car",
      label: TRANSPORT_LABELS.car,
      minutes: carMinutes,
      cost: carCost,
      available: false,
      reason: "现金不足",
      owned: true,
      fuelUse,
    });
  } else {
    plans.push({
      mode: "car",
      label: TRANSPORT_LABELS.car,
      minutes: carMinutes,
      cost: carCost,
      available: true,
      owned: true,
      fuelUse,
    });
  }

  // Wave 9：同一大地点内部短途（≤5 分钟）只步行，车辆方式不可用
  if (w <= 5 && (isInteriorScene(fromSceneId) || isInteriorScene(toSceneId))) {
    for (const plan of plans) {
      if (plan.mode !== "walk" && plan.available) {
        plan.available = false;
        plan.reason = "太近了，步行即可";
      }
    }
  }
  return { fromSceneId, toSceneId, distanceMin: w, km, plans };
}

// ---------------------------------------------------------------------------
// 贷款（Wave 2）：首付 30%，年利率 6%，等额本息月供取整到元
// ---------------------------------------------------------------------------

/** 首付（整数元） */
export function downPaymentFor(price: number): number {
  return Math.round(price * LOAN_DOWN_PAYMENT_RATIO);
}

/**
 * 月供：monthlyPayment = round(P * r * (1+r)^n / ((1+r)^n - 1))，
 * r = annualRate / 1200（annualRate 为百分数，如 6 表示 6%）。
 */
export function monthlyPaymentFor(principal: number, annualRate: number, months: number): number {
  if (principal <= 0 || months <= 0) return 0;
  const r = annualRate / 1200;
  if (r === 0) return Math.round(principal / months);
  const factor = Math.pow(1 + r, months);
  return Math.round((principal * r * factor) / (factor - 1));
}

/** 贷款下一个还款日（dayIndex）：购车 day 起每 30 天一个，取 > currentDay 的最近一个 */
export function nextLoanDueDay(purchaseDay: number, currentDay: number): number {
  const elapsed = Math.max(0, currentDay - purchaseDay);
  const k = Math.floor(elapsed / VEHICLE_BILL_CYCLE_DAYS) + 1;
  return purchaseDay + k * VEHICLE_BILL_CYCLE_DAYS;
}
