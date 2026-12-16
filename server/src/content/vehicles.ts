/**
 * 车辆与贷款配置（Wave 2）：车型、首付/期数/利率、车险。
 * 月供公式在 engine/transport.ts；数值全部服务端代码结算。
 */

export interface VehicleModel {
  modelId: string;
  kind: "ebike" | "car" | "tricycle";
  name: string;
  price: number;
  canLoan: boolean;
  /** 新车车况（vehicles.condition，0–100） */
  condition: number;
  desc: string;
}

export const VEHICLE_MODELS: VehicleModel[] = [
  {
    modelId: "ebike_basic",
    kind: "ebike",
    name: "小羚电动车",
    price: 2600,
    canLoan: false,
    condition: 100,
    desc: "代步够用，充电便宜。电量低于 15% 就骑不了。",
  },
  {
    modelId: "tricycle_basic",
    kind: "tricycle",
    name: "电动三轮车",
    price: 3200,
    canLoan: false,
    condition: 100,
    desc: "摆摊拉货神器（Wave 14 创业前置：与背包 item_tricycle 等效）。",
  },
  {
    modelId: "car_used",
    kind: "car",
    name: "二手朗逸",
    price: 38000,
    canLoan: true,
    condition: 85,
    desc: "车况还行，适合先练手。可贷款，需买车险。",
  },
  {
    modelId: "car_new",
    kind: "car",
    name: "临江牌家轿",
    price: 98000,
    canLoan: true,
    condition: 100,
    desc: "本地牌子的新车，空间大。可贷款，需买车险。",
  },
];

export function vehicleModelOf(modelId: string): VehicleModel | null {
  return VEHICLE_MODELS.find((m) => m.modelId === modelId) ?? null;
}

/** 贷款：首付 30%，期数 12/24/36，年利率 6%（loans.annual_rate 存整数 6） */
export const LOAN_DOWN_PAYMENT_RATIO = 0.3;
export const LOAN_MONTHS_OPTIONS = [12, 24, 36] as const;
export const LOAN_ANNUAL_RATE = 6;
/** 商店月供示例默认期数 */
export const LOAN_EXAMPLE_MONTHS = 24;
/** loans.kind 统一值 */
export const LOAN_KIND = "car_loan";

/** 汽车保险：¥120/月，购车日起每 30 天一张 bills.kind='insurance' */
export const CAR_INSURANCE_MONTHLY = 120;
export const VEHICLE_BILL_CYCLE_DAYS = 30;
