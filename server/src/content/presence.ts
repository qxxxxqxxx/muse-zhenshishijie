/**
 * 场景在场/容量配置（对应开发大纲 §6.1）：
 * - SCENE_TYPE_CAPACITY：按场景类型的容量规则（基准容量 × 人气 × 时段 × 工作日/周末 × 种子抖动，受硬上限封顶）
 * - SCENE_CAPACITY_OVERRIDES：个别场景覆盖
 * - SCENE_STAFF / SCENE_RESIDENTS：必在场固定名单（当班店员、门卫、宿管、保洁、住户/室友）
 * - CLASS_ROSTERS：固定班级名单（本班学生 + 任课教师，上课时段全员在场，不抽样）
 * - PARTY_*：片区配额、片区场所映射、特殊居民 id 列表
 */
import { SCENES } from "./world.ts";
import { EXPANDED_SCENES } from "./world-expand.generated.ts";
import { INTERIOR_SCENES } from "./places.generated.ts";
import type { PlaceTag } from "../engine/npc/schedule-types.ts";

export type { PlaceTag };

export interface CapacityWindow {
  /** 起（当日分钟，[0,1440)） */
  from: number;
  /** 止（不含；from > to 表示跨午夜） */
  to: number;
  factor: number;
}

export interface CapacityRule {
  base: number;
  min: number;
  hardCap: number;
  popularity: number;
  weekdayFactor: number;
  weekendFactor: number;
  windows: CapacityWindow[];
  /** 固定名单场景（教室 / 住宅室内）：不抽取随机访客 */
  fixedOnly?: boolean;
}

const hm = (h: number, m = 0): number => h * 60 + m;

/** Wave 6 容量规则简写：windows 为 [起, 止, 系数]，其余口径同手写规则。 */
function capacity(
  base: number,
  min: number,
  hardCap: number,
  windows: Array<[number, number, number]>,
  opts: Partial<CapacityRule> = {},
): CapacityRule {
  return {
    base,
    min,
    hardCap,
    popularity: opts.popularity ?? 1,
    weekdayFactor: opts.weekdayFactor ?? 1,
    weekendFactor: opts.weekendFactor ?? 1,
    windows: windows.map(([from, to, factor]) => ({ from, to, factor })),
    fixedOnly: opts.fixedOnly,
  };
}

/**
 * 常见场景容量表（见开发大纲 §6.1）：
 * 平时=基准 × 0.8–1.2；高峰见 windows；硬上限 hardCap。
 * windows 按时间升序且互不重叠，命中第一条即取该系数；未命中为 1。
 */
export const SCENE_TYPE_CAPACITY: Record<string, CapacityRule> = {
  // 24h 便利店：平时 2–6，高峰 6–12，上限 15
  convenience_store: {
    base: 5,
    min: 1,
    hardCap: 15,
    popularity: 1.0,
    weekdayFactor: 1.0,
    weekendFactor: 1.15,
    windows: [
      { from: hm(0), to: hm(5), factor: 0.5 },
      { from: hm(5), to: hm(7), factor: 0.7 },
      { from: hm(7), to: hm(9), factor: 1.6 },
      { from: hm(9), to: hm(11, 30), factor: 0.9 },
      { from: hm(11, 30), to: hm(13, 30), factor: 1.8 },
      { from: hm(13, 30), to: hm(17), factor: 0.85 },
      { from: hm(17), to: hm(19), factor: 1.8 },
      { from: hm(19), to: hm(20, 30), factor: 1.0 },
      { from: hm(20, 30), to: hm(23, 30), factor: 2.0 },
      { from: hm(23, 30), to: hm(24), factor: 0.8 },
    ],
  },
  // 食堂：平时 20–60，饭点高峰 60–100，上限 120
  canteen: {
    base: 38,
    min: 0,
    hardCap: 120,
    popularity: 1.0,
    weekdayFactor: 1.0,
    weekendFactor: 0.65,
    windows: [
      { from: hm(0), to: hm(6, 30), factor: 0.05 },
      { from: hm(6, 30), to: hm(11), factor: 0.35 },
      { from: hm(11), to: hm(13, 30), factor: 1.9 },
      { from: hm(13, 30), to: hm(17), factor: 0.35 },
      { from: hm(17), to: hm(19), factor: 1.9 },
      { from: hm(19), to: hm(22), factor: 0.45 },
      { from: hm(22), to: hm(24), factor: 0.05 },
    ],
  },
  // 教室：固定名单（本班学生 + 任课教师），不抽样
  classroom: {
    base: 0,
    min: 0,
    hardCap: 0,
    popularity: 1.0,
    weekdayFactor: 1.0,
    weekendFactor: 1.0,
    windows: [],
    fixedOnly: true,
  },
  // 大学宿舍楼（楼栋入口/公共区）：白天少量访客，夜间以固定住宿生为主
  dormitory: {
    base: 3,
    min: 0,
    hardCap: 10,
    popularity: 1.0,
    weekdayFactor: 1.0,
    weekendFactor: 1.1,
    windows: [
      { from: hm(0), to: hm(6, 30), factor: 0.3 },
      { from: hm(6, 30), to: hm(8), factor: 1.2 },
      { from: hm(8), to: hm(17, 30), factor: 0.6 },
      { from: hm(17, 30), to: hm(19), factor: 1.4 },
      { from: hm(19), to: hm(22, 30), factor: 1.0 },
      { from: hm(22, 30), to: hm(24), factor: 0.4 },
    ],
  },
  // 大学校门：平时 5–15，上下学高峰 20–40，上限 50
  campus_gate: {
    base: 9,
    min: 1,
    hardCap: 50,
    popularity: 1.0,
    weekdayFactor: 1.0,
    weekendFactor: 0.8,
    windows: [
      { from: hm(0), to: hm(6), factor: 0.25 },
      { from: hm(6), to: hm(7, 30), factor: 0.7 },
      { from: hm(7, 30), to: hm(8, 30), factor: 2.4 },
      { from: hm(8, 30), to: hm(11, 50), factor: 0.7 },
      { from: hm(11, 50), to: hm(13), factor: 1.6 },
      { from: hm(13), to: hm(17, 30), factor: 0.8 },
      { from: hm(17, 30), to: hm(19), factor: 2.1 },
      { from: hm(19), to: hm(22, 30), factor: 1.1 },
      { from: hm(22, 30), to: hm(24), factor: 0.5 },
    ],
  },
  // 校园路边小道：平时 3–10，课间/高峰 6–15，上限 20
  campus_path: {
    base: 6,
    min: 0,
    hardCap: 20,
    popularity: 1.0,
    weekdayFactor: 1.0,
    weekendFactor: 0.9,
    windows: [
      { from: hm(0), to: hm(6), factor: 0.15 },
      { from: hm(6), to: hm(7, 30), factor: 0.6 },
      { from: hm(7, 30), to: hm(8, 30), factor: 1.8 },
      { from: hm(8, 30), to: hm(9, 40), factor: 0.45 },
      { from: hm(9, 40), to: hm(10, 10), factor: 1.8 },
      { from: hm(10, 10), to: hm(11, 40), factor: 0.45 },
      { from: hm(11, 40), to: hm(13), factor: 1.6 },
      { from: hm(13), to: hm(14), factor: 1.3 },
      { from: hm(14), to: hm(15, 40), factor: 0.45 },
      { from: hm(15, 40), to: hm(16, 10), factor: 1.7 },
      { from: hm(16, 10), to: hm(17, 40), factor: 0.45 },
      { from: hm(17, 40), to: hm(19), factor: 1.7 },
      { from: hm(19), to: hm(21, 30), factor: 1.1 },
      { from: hm(21, 30), to: hm(22, 30), factor: 1.6 },
      { from: hm(22, 30), to: hm(24), factor: 0.4 },
    ],
  },
  // 商业街/步行街：平时 20–50，高峰 50–90，上限 120
  commercial_street: {
    base: 35,
    min: 2,
    hardCap: 120,
    popularity: 1.0,
    weekdayFactor: 1.0,
    weekendFactor: 1.35,
    windows: [
      { from: hm(0), to: hm(6), factor: 0.22 },
      { from: hm(6), to: hm(10), factor: 0.55 },
      { from: hm(10), to: hm(11), factor: 0.9 },
      { from: hm(11), to: hm(14), factor: 1.3 },
      { from: hm(14), to: hm(17), factor: 0.8 },
      { from: hm(17), to: hm(22), factor: 1.9 },
      { from: hm(22), to: hm(24), factor: 1.0 },
    ],
  },
  // 后巷：平时 2–8，夜里 6–15，上限 20
  alley: {
    base: 5,
    min: 0,
    hardCap: 20,
    popularity: 1.0,
    weekdayFactor: 1.0,
    weekendFactor: 1.1,
    windows: [
      { from: hm(0), to: hm(5), factor: 0.3 },
      { from: hm(5), to: hm(11), factor: 0.5 },
      { from: hm(11), to: hm(17), factor: 0.8 },
      { from: hm(17), to: hm(23), factor: 1.5 },
      { from: hm(23), to: hm(24), factor: 1.1 },
    ],
  },
  // 小区门口：平时 2–6，高峰 4–10，上限 12（含保安）
  residential_gate: {
    base: 4,
    min: 1,
    hardCap: 12,
    popularity: 1.0,
    weekdayFactor: 1.0,
    weekendFactor: 1.2,
    windows: [
      { from: hm(0), to: hm(5, 30), factor: 0.3 },
      { from: hm(5, 30), to: hm(9), factor: 1.6 },
      { from: hm(9), to: hm(17), factor: 0.8 },
      { from: hm(17), to: hm(19, 30), factor: 1.8 },
      { from: hm(19, 30), to: hm(24), factor: 0.6 },
    ],
  },
  // 小区楼下（3 栋单元门口）：平时 1–4
  residential_building: {
    base: 2,
    min: 0,
    hardCap: 6,
    popularity: 1.0,
    weekdayFactor: 1.0,
    weekendFactor: 1.1,
    windows: [
      { from: hm(0), to: hm(5, 30), factor: 0.2 },
      { from: hm(5, 30), to: hm(9), factor: 1.4 },
      { from: hm(9), to: hm(17), factor: 0.7 },
      { from: hm(17), to: hm(19, 30), factor: 1.6 },
      { from: hm(19, 30), to: hm(22), factor: 1.0 },
      { from: hm(22), to: hm(24), factor: 0.4 },
    ],
  },
  // 垃圾投放点：平时 1–3，早晚投放高峰 2–6
  residential_corner: {
    base: 2,
    min: 0,
    hardCap: 8,
    popularity: 1.0,
    weekdayFactor: 1.0,
    weekendFactor: 1.1,
    windows: [
      { from: hm(0), to: hm(6), factor: 0.1 },
      { from: hm(6), to: hm(10), factor: 1.5 },
      { from: hm(10), to: hm(18), factor: 0.4 },
      { from: hm(18), to: hm(21), factor: 1.6 },
      { from: hm(21), to: hm(24), factor: 0.3 },
    ],
  },
  // 住宅室内：固定住户（在家时段），不抽样
  residence_interior: {
    base: 0,
    min: 0,
    hardCap: 0,
    popularity: 1.0,
    weekdayFactor: 1.0,
    weekendFactor: 1.0,
    windows: [],
    fixedOnly: true,
  },
  // 写字楼/办公（家教中心）：平时 3–8，工作时段 5–15，周末也开门
  office: {
    base: 4,
    min: 0,
    hardCap: 15,
    popularity: 1.0,
    weekdayFactor: 1.0,
    weekendFactor: 1.25,
    windows: [
      { from: hm(0), to: hm(8), factor: 0.15 },
      { from: hm(8), to: hm(9), factor: 0.6 },
      { from: hm(9), to: hm(18), factor: 1.3 },
      { from: hm(18), to: hm(20), factor: 0.6 },
      { from: hm(20), to: hm(24), factor: 0.15 },
    ],
  },
  // ---- Wave 6 新增场景类型（容量按开发大纲 §6.1 口径写合理值） ----
  hospital: capacity(28, 4, 90, [[hm(0), hm(7), 0.25], [hm(7), hm(9), 1.2], [hm(9), hm(17), 1.5], [hm(17), hm(21), 0.7], [hm(21), hm(24), 0.35]]),
  gov: capacity(18, 0, 70, [[hm(0), hm(8, 30), 0.03], [hm(8, 30), hm(12), 1.5], [hm(12), hm(14), 0.5], [hm(14), hm(17, 30), 1.5], [hm(17, 30), hm(24), 0.05]], { weekendFactor: 0.12 }),
  mall: capacity(45, 2, 160, [[hm(0), hm(9, 30), 0.08], [hm(9, 30), hm(14), 1.1], [hm(14), hm(18), 1.3], [hm(18), hm(22), 1.7], [hm(22), hm(24), 0.25]], { weekendFactor: 1.45 }),
  supermarket: capacity(24, 1, 80, [[hm(0), hm(7), 0.15], [hm(7), hm(9), 1.2], [hm(9), hm(17), 0.9], [hm(17), hm(20), 1.7], [hm(20), hm(22, 30), 1], [hm(22, 30), hm(24), 0.3]], { weekendFactor: 1.3 }),
  library: capacity(22, 0, 90, [[hm(0), hm(8, 30), 0.03], [hm(8, 30), hm(12), 1.2], [hm(12), hm(14), 0.8], [hm(14), hm(18), 1.3], [hm(18), hm(21), 1.1], [hm(21), hm(24), 0.08]], { weekendFactor: 1.2 }),
  park: capacity(20, 0, 100, [[hm(0), hm(6), 0.15], [hm(6), hm(9), 1.3], [hm(9), hm(17), 1], [hm(17), hm(21), 1.5], [hm(21), hm(24), 0.4]], { weekendFactor: 1.6 }),
  plaza: capacity(28, 1, 120, [[hm(0), hm(6), 0.2], [hm(6), hm(9), 1.1], [hm(9), hm(17), 0.9], [hm(17), hm(22), 1.8], [hm(22), hm(24), 0.6]], { weekendFactor: 1.5 }),
  stadium: capacity(35, 0, 180, [[hm(0), hm(8), 0.1], [hm(8), hm(17), 0.7], [hm(17), hm(22), 2.2], [hm(22), hm(24), 0.25]], { weekendFactor: 1.8 }),
  bus_stop: capacity(8, 1, 35, [[hm(0), hm(6), 0.35], [hm(6), hm(9), 2.2], [hm(9), hm(17), 1], [hm(17), hm(20), 2], [hm(20), hm(24), 0.7]]),
  bank: capacity(10, 0, 40, [[hm(0), hm(9), 0.03], [hm(9), hm(12), 1.5], [hm(12), hm(13, 30), 0.7], [hm(13, 30), hm(17), 1.3], [hm(17), hm(24), 0.05]], { weekendFactor: 0.25 }),
  restaurant: capacity(16, 0, 70, [[hm(0), hm(10, 30), 0.25], [hm(10, 30), hm(14), 2], [hm(14), hm(17), 0.5], [hm(17), hm(21, 30), 2.1], [hm(21, 30), hm(24), 0.6]], { weekendFactor: 1.25 }),
  cafe: capacity(9, 0, 35, [[hm(0), hm(8), 0.2], [hm(8), hm(11), 1.2], [hm(11), hm(18), 1.5], [hm(18), hm(22), 1.2], [hm(22), hm(24), 0.4]], { weekendFactor: 1.3 }),
  milk_tea: capacity(8, 0, 30, [[hm(0), hm(10), 0.25], [hm(10), hm(14), 1.6], [hm(14), hm(18), 1.8], [hm(18), hm(22), 1.7], [hm(22), hm(24), 0.5]], { weekendFactor: 1.3 }),
  internet_cafe: capacity(12, 1, 45, [[hm(0), hm(8), 0.8], [hm(8), hm(13), 0.6], [hm(13), hm(18), 1.3], [hm(18), hm(24), 1.8]], { weekendFactor: 1.25 }),
  billiards: capacity(8, 0, 30, [[hm(0), hm(10), 0.25], [hm(10), hm(18), 1.2], [hm(18), hm(24), 2]], { weekendFactor: 1.3 }),
  bar: capacity(12, 0, 60, [[hm(0), hm(2), 1.6], [hm(2), hm(17), 0.15], [hm(17), hm(24), 2.2]], { weekendFactor: 1.35 }),
  factory: capacity(18, 1, 80, [[hm(0), hm(7), 0.45], [hm(7), hm(9), 1.4], [hm(9), hm(17), 1.2], [hm(17), hm(19), 1.3], [hm(19), hm(24), 0.55]], { weekendFactor: 0.45 }),
  logistics: capacity(14, 1, 60, [[hm(0), hm(7), 0.6], [hm(7), hm(11), 1.5], [hm(11), hm(18), 1.2], [hm(18), hm(22), 1.1], [hm(22), hm(24), 0.7]], { weekendFactor: 0.7 }),
  rural: capacity(6, 0, 35, [[hm(0), hm(6), 0.12], [hm(6), hm(10), 1.5], [hm(10), hm(17), 1.2], [hm(17), hm(20), 1], [hm(20), hm(24), 0.25]], { weekendFactor: 1.25 }),
  village_gate: capacity(5, 0, 25, [[hm(0), hm(6), 0.2], [hm(6), hm(9), 1.6], [hm(9), hm(17), 1], [hm(17), hm(21), 1.4], [hm(21), hm(24), 0.35]], { weekendFactor: 1.15 }),
  school_gate: capacity(12, 0, 60, [[hm(0), hm(7), 0.05], [hm(7), hm(8, 30), 2.6], [hm(8, 30), hm(11, 30), 0.35], [hm(11, 30), hm(14), 1.4], [hm(14), hm(16, 30), 0.4], [hm(16, 30), hm(18, 30), 2.4], [hm(18, 30), hm(24), 0.12]], { weekendFactor: 0.25 }),
  primary_school: capacity(18, 0, 80, [[hm(0), hm(7, 30), 0.03], [hm(7, 30), hm(11, 30), 1.6], [hm(11, 30), hm(14), 0.7], [hm(14), hm(16, 30), 1.5], [hm(16, 30), hm(19), 0.4], [hm(19), hm(24), 0.04]], { weekendFactor: 0.08 }),
  middle_school: capacity(20, 0, 90, [[hm(0), hm(7, 30), 0.03], [hm(7, 30), hm(11, 40), 1.6], [hm(11, 40), hm(14), 0.8], [hm(14), hm(17, 30), 1.5], [hm(17, 30), hm(20), 0.4], [hm(20), hm(24), 0.04]], { weekendFactor: 0.08 }),
  high_school: capacity(22, 0, 100, [[hm(0), hm(7, 30), 0.03], [hm(7, 30), hm(11, 40), 1.6], [hm(11, 40), hm(14), 0.8], [hm(14), hm(17, 40), 1.5], [hm(17, 40), hm(21), 0.7], [hm(21), hm(24), 0.05]], { weekendFactor: 0.12 }),
  vocational_school: capacity(18, 0, 80, [[hm(0), hm(8), 0.05], [hm(8), hm(11, 40), 1.5], [hm(11, 40), hm(14), 0.8], [hm(14), hm(17, 40), 1.4], [hm(17, 40), hm(21), 0.6], [hm(21), hm(24), 0.06]], { weekendFactor: 0.15 }),
  university_gate: capacity(9, 1, 50, [[hm(0), hm(6), 0.25], [hm(6), hm(7, 30), 0.7], [hm(7, 30), hm(8, 30), 2.4], [hm(8, 30), hm(11, 50), 0.7], [hm(11, 50), hm(13), 1.6], [hm(13), hm(17, 30), 0.8], [hm(17, 30), hm(19), 2.1], [hm(19), hm(22, 30), 1.1], [hm(22, 30), hm(24), 0.5]], { weekendFactor: 0.8 }),
  hotel: capacity(12, 1, 50, [[hm(0), hm(7), 0.35], [hm(7), hm(10), 1.2], [hm(10), hm(18), 0.8], [hm(18), hm(23), 1.5], [hm(23), hm(24), 0.7]], { weekendFactor: 1.25 }),
  // Wave 9 内部场景类型
  compound_shop: capacity(4, 0, 14, [[hm(0), hm(7), 0.1], [hm(7), hm(10), 1.4], [hm(10), hm(17), 0.9], [hm(17), hm(21), 1.6], [hm(21), hm(24), 0.4]], { weekendFactor: 1.3 }),
  property_center: capacity(4, 0, 16, [[hm(0), hm(8), 0.05], [hm(8), hm(12), 1.4], [hm(12), hm(14), 0.6], [hm(14), hm(18), 1.3], [hm(18), hm(24), 0.1]], { weekendFactor: 0.5 }),
  express_locker: capacity(3, 0, 12, [[hm(0), hm(7), 0.15], [hm(7), hm(9), 1.5], [hm(9), hm(17), 0.8], [hm(17), hm(21), 1.8], [hm(21), hm(24), 0.5]]),
  parking_lot: capacity(5, 0, 25, [[hm(0), hm(6), 0.2], [hm(6), hm(9), 1.6], [hm(9), hm(17), 0.8], [hm(17), hm(20), 1.7], [hm(20), hm(24), 0.5]]),
  hospital_ward: capacity(14, 2, 50, [[hm(0), hm(7), 0.3], [hm(7), hm(11), 1.4], [hm(11), hm(14), 1], [hm(14), hm(18), 1.3], [hm(18), hm(21), 0.9], [hm(21), hm(24), 0.35]]),
  hospital_emergency: capacity(16, 3, 60, [[hm(0), hm(6), 0.6], [hm(6), hm(12), 1.3], [hm(12), hm(18), 1.2], [hm(18), hm(24), 1.1]]),
  pharmacy: capacity(5, 0, 20, [[hm(0), hm(8), 0.15], [hm(8), hm(12), 1.4], [hm(12), hm(18), 1.1], [hm(18), hm(22), 1.3], [hm(22), hm(24), 0.3]]),
  mall_floor: capacity(26, 1, 110, [[hm(0), hm(9, 30), 0.08], [hm(9, 30), hm(14), 1.1], [hm(14), hm(18), 1.3], [hm(18), hm(22), 1.7], [hm(22), hm(24), 0.25]], { weekendFactor: 1.45 }),
  household_door: { base: 0, min: 0, hardCap: 0, popularity: 1, weekdayFactor: 1, weekendFactor: 1, windows: [], fixedOnly: true },
  office_lobby: capacity(14, 1, 60, [[hm(0), hm(8), 0.12], [hm(8), hm(9, 30), 2], [hm(9, 30), hm(12), 1], [hm(12), hm(14), 1.3], [hm(14), hm(17, 30), 1], [hm(17, 30), hm(19, 30), 1.8], [hm(19, 30), hm(24), 0.3]], { weekendFactor: 0.3 }),
};

/** 逐场景覆盖（不改变类型默认；例如重点地点的「人气」） */
const LEGACY_CAPACITY_OVERRIDES: Record<string, Partial<CapacityRule>> = {
  scene_univ_convenience: { popularity: 1.05 },
  scene_oldtown_street: { popularity: 1.0 },
  scene_univ_canteen: { popularity: 1.0 },
  // 玩家合租小屋（Wave 1）：fixedOnly 且无固定名单，默认 0 人
  scene_oldtown_rental: { fixedOnly: true, base: 0, min: 0, hardCap: 0 },
};

export type DayRule = "daily" | "weekday" | "weekend";

export interface FixedSlotDef {
  npcId: string;
  role: string;
  days: DayRule;
  /** 起（当日分钟） */
  from: number;
  /** 止（不含；from >= to 视为跨午夜；from === to 视为全天） */
  to: number;
}

/** 当班固定人员（不受容量抽样影响，必在场） */
const LEGACY_SCENE_STAFF: Record<string, FixedSlotDef[]> = {
  scene_univ_convenience: [
    { npcId: "npc_role_conv_1", role: "店员", days: "daily", from: hm(7), to: hm(15) },
    { npcId: "npc_role_conv_2", role: "店员", days: "daily", from: hm(15), to: hm(23) },
    { npcId: "npc_role_conv_3", role: "夜班店员", days: "daily", from: hm(23), to: hm(7) },
    { npcId: "npc_role_conv_4", role: "兼职店员", days: "daily", from: hm(11), to: hm(14) },
    { npcId: "npc_role_conv_4", role: "兼职店员", days: "daily", from: hm(17), to: hm(21) },
  ],
  scene_univ_canteen: [
    { npcId: "npc_role_canteen_1", role: "食堂员工", days: "daily", from: hm(6, 30), to: hm(20) },
    { npcId: "npc_role_canteen_2", role: "食堂员工", days: "daily", from: hm(6, 30), to: hm(20) },
    { npcId: "npc_role_canteen_3", role: "食堂厨师", days: "daily", from: hm(9), to: hm(19, 30) },
  ],
  scene_univ_gate: [
    { npcId: "npc_role_gate_1", role: "门卫", days: "daily", from: hm(6), to: hm(18) },
    { npcId: "npc_role_gate_2", role: "门卫", days: "daily", from: hm(18), to: hm(6) },
  ],
  scene_univ_dorm_3: [{ npcId: "npc_role_dorm_super", role: "宿管", days: "daily", from: 0, to: 0 }],
  scene_univ_tutor_center: [
    { npcId: "npc_role_tutor_1", role: "辅导老师", days: "weekday", from: hm(9), to: hm(18) },
    { npcId: "npc_role_tutor_2", role: "辅导老师", days: "weekday", from: hm(9), to: hm(18) },
    { npcId: "npc_role_tutor_1", role: "值班老师", days: "weekend", from: hm(10), to: hm(17) },
  ],
  scene_xingfuli_gate: [
    { npcId: "npc_role_security_1", role: "保安", days: "daily", from: hm(7), to: hm(19) },
    { npcId: "npc_role_security_2", role: "保安", days: "daily", from: hm(19), to: hm(7) },
  ],
  scene_xingfuli_trash_point: [
    { npcId: "npc_role_cleaner_1", role: "保洁", days: "daily", from: hm(7), to: hm(9) },
    { npcId: "npc_role_cleaner_1", role: "保洁", days: "daily", from: hm(18), to: hm(20) },
  ],
};

/** 固定住户 / 室友（在指定时段固定在该场景） */
const LEGACY_SCENE_RESIDENTS: Record<string, FixedSlotDef[]> = {
  // 林晓雨独居 502：晚上 19:30 到次日 08:30 在家
  scene_xingfuli_b3_502: [
    { npcId: "npc_lin", role: "住户", days: "daily", from: hm(19, 30), to: hm(8, 30) },
  ],
  // 3 号宿舍楼：22:30 门禁后住宿生固定在楼内，次日 06:40 起床
  scene_univ_dorm_3: [
    { npcId: "npc_su", role: "住宿生", days: "daily", from: hm(22, 30), to: hm(6, 40) },
    { npcId: "npc_uni_dorm412_2", role: "住宿生", days: "daily", from: hm(22, 30), to: hm(6, 40) },
    { npcId: "npc_uni_dorm412_3", role: "住宿生", days: "daily", from: hm(22, 30), to: hm(6, 40) },
    { npcId: "npc_uni_dorm412_4", role: "住宿生", days: "daily", from: hm(22, 30), to: hm(6, 40) },
    { npcId: "npc_role_dorm3_student_1", role: "住宿生", days: "daily", from: hm(22, 30), to: hm(6, 40) },
    { npcId: "npc_role_dorm3_student_2", role: "住宿生", days: "daily", from: hm(22, 30), to: hm(6, 40) },
    { npcId: "npc_role_dorm3_student_3", role: "住宿生", days: "daily", from: hm(22, 30), to: hm(6, 40) },
    { npcId: "npc_role_dorm3_student_4", role: "住宿生", days: "daily", from: hm(22, 30), to: hm(6, 40) },
  ],
};

/** 42 名学生名单（苏晚晴 + 3 名室友 + 38 名同班同学） */
export const UNIV_CLASS_2401_STUDENTS: string[] = [
  "npc_su",
  "npc_uni_dorm412_2",
  "npc_uni_dorm412_3",
  "npc_uni_dorm412_4",
  ...Array.from({ length: 38 }, (_, i) => `npc_uni_class2401_${String(i + 1).padStart(2, "0")}`),
];

export interface ClassRosterDef {
  classId: string;
  teacherIds: string[];
  studentIds: string[];
  /** 上课时间窗（工作日/周末 + 时段），窗内全员固定在场 */
  windows: Array<{ days: DayRule; from: number; to: number }>;
}

const LEGACY_CLASS_ROSTERS: Record<string, ClassRosterDef[]> = {
  scene_univ_class_302: [
    {
      classId: "univ_class2401",
      teacherIds: ["npc_role_teacher_1"],
      studentIds: UNIV_CLASS_2401_STUDENTS,
      windows: [
        { days: "weekday", from: hm(8), to: hm(9, 40) },
        { days: "weekday", from: hm(10), to: hm(11, 40) },
        { days: "weekday", from: hm(14), to: hm(15, 40) },
        { days: "weekday", from: hm(16), to: hm(17, 40) },
      ],
    },
  ],
};

// ---------------------------------------------------------------------------
// Wave 6 生成场景的固定人员 / 住户 / 班级 / 候选池（按类型展开）
// ---------------------------------------------------------------------------

type StaffSpec = [code: string, role: string, days: DayRule, from: number, to: number, count: number];

const STAFF_BY_TYPE: Record<string, StaffSpec[]> = {
  convenience_store: [["clerk", "店员", "daily", hm(7), hm(15), 1], ["clerk", "店员", "daily", hm(15), hm(23), 1], ["clerk", "夜班店员", "daily", hm(23), hm(7), 1]],
  restaurant: [["cook", "厨师", "daily", hm(10), hm(14), 1], ["cook", "厨师", "daily", hm(17), hm(21, 30), 1], ["server", "服务员", "daily", hm(10, 30), hm(14), 1], ["server", "服务员", "daily", hm(17), hm(21, 30), 1]],
  cafe: [["barista", "咖啡师", "daily", hm(8), hm(16), 1], ["barista", "咖啡师", "daily", hm(16), hm(22), 1]],
  milk_tea: [["clerk", "店员", "daily", hm(10), hm(16), 1], ["clerk", "店员", "daily", hm(16), hm(22), 1]],
  supermarket: [["clerk", "店员", "daily", hm(8), hm(16), 2], ["clerk", "店员", "daily", hm(16), hm(22), 2], ["cashier", "收银员", "daily", hm(9), hm(21), 1]],
  mall: [["guide", "导购", "daily", hm(10), hm(22), 2], ["security", "保安", "daily", hm(9), hm(22), 1], ["cleaner", "保洁", "daily", hm(8), hm(18), 1]],
  hospital: [["doctor", "医生", "daily", hm(8), hm(17, 30), 1], ["nurse", "护士", "daily", hm(8), hm(20), 2], ["reception", "导诊", "daily", hm(8), hm(18), 1], ["security", "保安", "daily", hm(18), hm(8), 1]],
  gov: [["gov", "工作人员", "weekday", hm(8, 30), hm(17, 30), 3], ["security", "保安", "daily", hm(8), hm(18), 1]],
  bank: [["banker", "银行职员", "weekday", hm(9), hm(17), 2], ["security", "保安", "weekday", hm(9), hm(17), 1]],
  hotel: [["hotel", "前台", "daily", hm(8), hm(20), 1], ["hotel", "夜班前台", "daily", hm(20), hm(8), 1], ["cleaner", "保洁", "daily", hm(9), hm(17), 1]],
  office_lobby: [["security", "保安", "daily", hm(7), hm(19), 1], ["reception", "物业前台", "weekday", hm(8, 30), hm(18), 1]],
  office: [["office", "职员", "weekday", hm(9), hm(18), 2]],
  library: [["librarian", "图书管理员", "daily", hm(8, 30), hm(21), 2]],
  stadium: [["coach", "场馆工作人员", "daily", hm(9), hm(21, 30), 1], ["cleaner", "保洁", "daily", hm(9), hm(18), 1]],
  internet_cafe: [["clerk", "网管", "daily", hm(10), hm(22), 1], ["clerk", "夜班网管", "daily", hm(22), hm(10), 1]],
  billiards: [["clerk", "店员", "daily", hm(12), hm(24), 1]],
  bar: [["bartender", "调酒师", "daily", hm(17), hm(2), 1], ["server", "服务员", "daily", hm(17), hm(24), 1]],
  factory: [["worker", "工厂职工", "weekday", hm(8), hm(17, 30), 3], ["security", "门卫", "daily", hm(7), hm(19), 1]],
  logistics: [["logistics", "物流员工", "daily", hm(8), hm(20), 3], ["security", "门卫", "daily", hm(20), hm(8), 1]],
  primary_school: [["security", "门卫", "weekday", hm(7), hm(18), 1]],
  middle_school: [["security", "门卫", "weekday", hm(7), hm(19), 1]],
  high_school: [["security", "门卫", "weekday", hm(7), hm(21), 1]],
  vocational_school: [["security", "门卫", "weekday", hm(7), hm(19), 1]],
  school_gate: [["security", "门卫", "weekday", hm(7), hm(18, 30), 2]],
  university_gate: [["security", "门卫", "daily", hm(6), hm(18), 1], ["security", "门卫", "daily", hm(18), hm(6), 1]],
  dormitory: [["dorm_super", "宿管", "daily", 0, 0, 1]],
  canteen: [["canteen", "食堂员工", "daily", hm(6, 30), hm(20), 2], ["cook", "食堂厨师", "daily", hm(9), hm(19, 30), 1]],
  residential_gate: [["security", "保安", "daily", hm(7), hm(19), 1], ["security", "保安", "daily", hm(19), hm(7), 1]],
  residential_building: [["cleaner", "保洁", "daily", hm(7), hm(10), 1]],
  residential_corner: [["cleaner", "保洁", "daily", hm(7), hm(9), 1], ["cleaner", "保洁", "daily", hm(18), hm(20), 1]],
  commercial_street: [["cleaner", "保洁", "daily", hm(7), hm(11), 1], ["security", "巡逻保安", "daily", hm(18), hm(23), 1]],
  park: [["cleaner", "保洁", "daily", hm(7), hm(17), 1], ["security", "巡逻保安", "daily", hm(17), hm(22), 1]],
  plaza: [["cleaner", "保洁", "daily", hm(7), hm(11), 1], ["security", "巡逻保安", "daily", hm(18), hm(23), 1]],
  rural: [["farmer", "农户", "daily", hm(7), hm(18), 1]],
  compound_shop: [["clerk", "店员", "daily", hm(8), hm(16), 1], ["clerk", "店员", "daily", hm(16), hm(22), 1]],
  property_center: [["property", "物业管家", "daily", hm(8), hm(18), 1], ["security", "保安", "daily", hm(18), hm(8), 1]],
  pharmacy: [["pharmacist", "药师", "daily", hm(8), hm(16), 1], ["pharmacist", "药师", "daily", hm(16), hm(22), 1]],
  hospital_ward: [["nurse", "护士", "daily", hm(8), hm(20), 2], ["doctor", "医生", "daily", hm(8), hm(17, 30), 1]],
  hospital_emergency: [["doctor", "急诊医生", "daily", hm(8), hm(20), 1], ["doctor", "夜班医生", "daily", hm(20), hm(8), 1], ["nurse", "护士", "daily", hm(8), hm(20), 1]],
  mall_floor: [["guide", "导购", "daily", hm(10), hm(22), 2], ["cleaner", "保洁", "daily", hm(9), hm(18), 1]],
  parking_lot: [["security", "停车场保安", "daily", hm(7), hm(19), 1]],
  village_gate: [["gov", "村委会工作人员", "weekday", hm(8, 30), hm(17), 1]],
};

function sceneSlug(sceneId: string, districtId: string): string {
  return sceneId.replace(`scene_${districtId}_`, "");
}
export function expandedStaffId(code: string, sceneId: string, districtId: string, index = 1): string {
  return `npc_role_w6_${code}_${districtId}_${sceneSlug(sceneId, districtId)}_${index}`;
}

const generatedStaff: Record<string, FixedSlotDef[]> = {};
const generatedResidents: Record<string, FixedSlotDef[]> = {};
const generatedRosters: Record<string, ClassRosterDef[]> = {};
const generatedOverrides: Record<string, Partial<CapacityRule>> = {};

for (const [sceneId, , districtId, type, , , major] of EXPANDED_SCENES) {
  if (major) generatedOverrides[sceneId] = { popularity: 1.15 };
  const staff: FixedSlotDef[] = [];
  const codeIndex = new Map<string, number>();
  for (const [code, role, days, from, to, count] of STAFF_BY_TYPE[type] ?? []) {
    for (let i = 0; i < count; i += 1) {
      const next = (codeIndex.get(code) ?? 0) + 1;
      codeIndex.set(code, next);
      staff.push({ npcId: expandedStaffId(code, sceneId, districtId, next), role, days, from, to });
    }
  }
  if (staff.length > 0) generatedStaff[sceneId] = staff;

  if (type === "dormitory") {
    const code = districtId === "university" ? "dorm_student" : "dorm_worker";
    generatedResidents[sceneId] = Array.from({ length: 6 }, (_, i) => ({
      npcId: expandedStaffId(code, sceneId, districtId, i + 1),
      role: districtId === "university" ? "住宿生" : "住宿职工",
      days: "daily" as DayRule,
      from: hm(22, 30),
      to: hm(6, 40),
    }));
  } else if (type === "residence_interior") {
    generatedResidents[sceneId] = [1, 2].map((i) => ({
      npcId: expandedStaffId("resident", sceneId, districtId, i),
      role: "住户",
      days: "daily" as DayRule,
      from: hm(19, 30),
      to: hm(8, 30),
    }));
  }

  const rosterSpec: Record<string, { code: string; students: number; windows: ClassRosterDef["windows"] }> = {
    classroom: { code: "university_student", students: 30, windows: [{ days: "weekday", from: hm(8), to: hm(9, 40) }, { days: "weekday", from: hm(10), to: hm(11, 40) }, { days: "weekday", from: hm(14), to: hm(15, 40) }, { days: "weekday", from: hm(16), to: hm(17, 40) }] },
    primary_school: { code: "primary_student", students: 32, windows: [{ days: "weekday", from: hm(8), to: hm(11, 30) }, { days: "weekday", from: hm(14), to: hm(16, 30) }] },
    middle_school: { code: "middle_student", students: 36, windows: [{ days: "weekday", from: hm(8), to: hm(11, 40) }, { days: "weekday", from: hm(14), to: hm(17, 30) }] },
    high_school: { code: "high_student", students: 38, windows: [{ days: "weekday", from: hm(8), to: hm(11, 40) }, { days: "weekday", from: hm(14), to: hm(17, 40) }] },
    vocational_school: { code: "vocational_student", students: 28, windows: [{ days: "weekday", from: hm(8), to: hm(11, 40) }, { days: "weekday", from: hm(14), to: hm(17, 40) }] },
  };
  const roster = rosterSpec[type];
  if (roster) {
    generatedRosters[sceneId] = [{
      classId: `w6_${districtId}_${sceneSlug(sceneId, districtId)}`,
      teacherIds: [expandedStaffId("teacher", sceneId, districtId, 1)],
      studentIds: Array.from({ length: roster.students }, (_, i) =>
        expandedStaffId(roster.code, sceneId, districtId, i + 1)),
      windows: roster.windows,
    }];
  }
}

// Wave 9 内部场景固定人员：商铺店员/物业/医护按类型，房门住户晚间在家（按楼栋分配）
for (const [sceneId, , districtId, type] of INTERIOR_SCENES) {
  const staff: FixedSlotDef[] = [];
  const codeIndex = new Map<string, number>();
  for (const [code, role, days, from, to, count] of STAFF_BY_TYPE[type] ?? []) {
    for (let i = 0; i < count; i += 1) {
      const next = (codeIndex.get(code) ?? 0) + 1;
      codeIndex.set(code, next);
      staff.push({ npcId: expandedStaffId(code, sceneId, districtId, next), role, days, from, to });
    }
  }
  if (staff.length > 0) generatedStaff[sceneId] = staff;
  if (type === "household_door") {
    generatedResidents[sceneId] = [1, 2].map((i) => ({
      npcId: expandedStaffId("resident", sceneId, districtId, i),
      role: "住户", days: "daily" as DayRule, from: hm(18, 30), to: hm(8, 30),
    }));
  }
}

export const SCENE_CAPACITY_OVERRIDES: Record<string, Partial<CapacityRule>> = {
  ...generatedOverrides,
  ...LEGACY_CAPACITY_OVERRIDES,
};
export const SCENE_STAFF: Record<string, FixedSlotDef[]> = { ...generatedStaff, ...LEGACY_SCENE_STAFF };
export const SCENE_RESIDENTS: Record<string, FixedSlotDef[]> = { ...generatedResidents, ...LEGACY_SCENE_RESIDENTS };
export const CLASS_ROSTERS: Record<string, ClassRosterDef[]> = { ...generatedRosters, ...LEGACY_CLASS_ROSTERS };

export interface ScenePoolEntry {
  sceneId: string;
  weight: number;
}
export type WorkCategory =
  | "service" | "retail" | "office" | "medical" | "education" | "industrial"
  | "public" | "hospitality" | "agriculture" | "logistics";

export interface DistrictScenePools {
  hangout: ScenePoolEntry[];
  home: ScenePoolEntry[];
  work: Record<WorkCategory, ScenePoolEntry[]>;
  place: Partial<Record<PlaceTag, ScenePoolEntry[]>>;
}

const HANGOUT_WEIGHT: Record<string, number> = {
  commercial_street: 3, mall: 3, park: 3, plaza: 3, cafe: 2.5, milk_tea: 2.5,
  restaurant: 2.5, supermarket: 2, library: 2, stadium: 2, convenience_store: 2,
  campus_path: 2, internet_cafe: 1.5, billiards: 1.5, bar: 1.5, canteen: 1.5,
  campus_gate: 1.5, university_gate: 1.5, rural: 1.5, village_gate: 1.5,
  residential_gate: 1, bus_stop: 1, alley: 0.5, residential_building: 0.5,
  hotel: 0.7, office_lobby: 0.5, office: 0.5, gov: 0.5, hospital: 0.5, bank: 0.5,
  school_gate: 0.7, primary_school: 0.4, middle_school: 0.4, high_school: 0.4,
  vocational_school: 0.4, dormitory: 0.4, classroom: 0.2, residential_corner: 0.25,
  factory: 0.2, logistics: 0.2,
};
const WORK_CATEGORY_BY_TYPE: Record<string, WorkCategory> = {
  convenience_store: "retail", supermarket: "retail", mall: "retail", bank: "office",
  restaurant: "service", cafe: "service", milk_tea: "service", internet_cafe: "service",
  billiards: "service", bar: "service", commercial_street: "service", canteen: "service",
  office: "office", office_lobby: "office", gov: "public", hospital: "medical",
  library: "public", stadium: "public", park: "public", plaza: "public",
  primary_school: "education", middle_school: "education", high_school: "education",
  vocational_school: "education", classroom: "education", school_gate: "education",
  university_gate: "education", campus_gate: "education", dormitory: "education",
  factory: "industrial", logistics: "logistics", hotel: "hospitality", rural: "agriculture",
  village_gate: "public", residential_gate: "public", residential_building: "public",
  residential_corner: "public",
};
const PLACE_TYPES: Partial<Record<PlaceTag, string[]>> = {
  street: ["commercial_street", "plaza", "bus_stop"],
  gate: ["residential_gate", "school_gate", "university_gate", "village_gate", "campus_gate"],
  alley: ["alley", "commercial_street"],
  trash: ["residential_corner", "alley"],
  building: ["residential_building", "residential_gate"],
  canteen: ["canteen", "restaurant", "supermarket"],
  convenience: ["convenience_store", "supermarket", "milk_tea"],
  road: ["campus_path", "commercial_street", "bus_stop", "park"],
  dorm: ["dormitory", "residential_building"],
  class: ["classroom", "high_school", "middle_school", "primary_school", "vocational_school"],
};

function emptyWorkPools(): Record<WorkCategory, ScenePoolEntry[]> {
  return {
    service: [], retail: [], office: [], medical: [], education: [], industrial: [],
    public: [], hospitality: [], agriculture: [], logistics: [],
  };
}

export const DISTRICT_SCENE_POOLS: Record<string, DistrictScenePools> = {};
for (const scene of Object.values(SCENES)) {
  if (scene.interior) continue; // Wave 9 内部场景不进居民日程池，保既有落点口径
  const pools = DISTRICT_SCENE_POOLS[scene.districtId] ?? {
    hangout: [],
    home: [],
    work: emptyWorkPools(),
    place: {},
  };
  DISTRICT_SCENE_POOLS[scene.districtId] = pools;
  const major = EXPANDED_SCENES.find((t) => t[0] === scene.id)?.[6] === 1;
  const hangoutWeight = HANGOUT_WEIGHT[scene.type] ?? 0;
  if (hangoutWeight > 0) pools.hangout.push({ sceneId: scene.id, weight: hangoutWeight * (major ? 1.5 : 1) });
  const homeWeight = scene.type === "residential_building" ? 3
    : scene.type === "residential_gate" ? 2
    : scene.type === "dormitory" ? 2
    : scene.type === "rural" ? 1.5
    : scene.type === "village_gate" ? 1
    : scene.type === "residence_interior" ? 0.7
    : 0;
  if (homeWeight > 0) pools.home.push({ sceneId: scene.id, weight: homeWeight });
  const workCategory = WORK_CATEGORY_BY_TYPE[scene.type];
  if (workCategory) pools.work[workCategory].push({ sceneId: scene.id, weight: major ? 1.5 : 1 });
  for (const [place, types] of Object.entries(PLACE_TYPES) as Array<[PlaceTag, string[]]>) {
    if (!types.includes(scene.type)) continue;
    const list = pools.place[place] ?? [];
    list.push({ sceneId: scene.id, weight: major ? 1.5 : 1 });
    pools.place[place] = list;
  }
}

/** 片区固定居民配额（§6.1，全城 50,000；Wave 6 七片区全部落地） */
export const DISTRICT_QUOTA: Record<string, number> = {
  downtown: 10000,
  oldtown: 9000,
  university: 7500,
  binjiang: 8500,
  anping: 6000,
  linjiangtown: 5000,
  liuxi: 4000,
};

/** 不属于随机居民池、但有固定身份/作息的具名居民（作者人物 + 固定班级/寝室/住宿生） */
export const SPECIAL_RESIDENT_IDS: Record<string, string[]> = {
  oldtown: ["npc_lin"],
  university: [
    "npc_su",
    "npc_uni_dorm412_2",
    "npc_uni_dorm412_3",
    "npc_uni_dorm412_4",
    ...Array.from({ length: 38 }, (_, i) => `npc_uni_class2401_${String(i + 1).padStart(2, "0")}`),
    "npc_role_dorm3_student_1",
    "npc_role_dorm3_student_2",
    "npc_role_dorm3_student_3",
    "npc_role_dorm3_student_4",
  ],
  downtown: [
    expandedStaffId("doctor", "scene_downtown_first_hospital", "downtown"),
    expandedStaffId("gov", "scene_downtown_civic_service_center", "downtown"),
    expandedStaffId("librarian", "scene_downtown_city_library", "downtown"),
    expandedStaffId("guide", "scene_downtown_central_mall", "downtown"),
  ],
  binjiang: [
    expandedStaffId("doctor", "scene_binjiang_binjiang_hospital", "binjiang"),
    expandedStaffId("librarian", "scene_binjiang_eco_library", "binjiang"),
    expandedStaffId("office", "scene_binjiang_tech_park", "binjiang"),
    expandedStaffId("guide", "scene_binjiang_yunhu_mall", "binjiang"),
  ],
  anping: [
    expandedStaffId("doctor", "scene_anping_county_hospital", "anping"),
    expandedStaffId("gov", "scene_anping_civic_service_center", "anping"),
    expandedStaffId("librarian", "scene_anping_county_library", "anping"),
    expandedStaffId("teacher", "scene_anping_anping_high_school", "anping"),
  ],
  linjiangtown: [
    expandedStaffId("doctor", "scene_linjiangtown_town_clinic", "linjiangtown"),
    expandedStaffId("gov", "scene_linjiangtown_town_government", "linjiangtown"),
    expandedStaffId("teacher", "scene_linjiangtown_central_primary_school", "linjiangtown"),
    expandedStaffId("logistics", "scene_linjiangtown_logistics_park", "linjiangtown"),
  ],
  liuxi: [
    expandedStaffId("doctor", "scene_liuxi_village_clinic", "liuxi"),
    expandedStaffId("gov", "scene_liuxi_village_committee", "liuxi"),
    expandedStaffId("teacher", "scene_liuxi_primary_school", "liuxi"),
    expandedStaffId("farmer", "scene_liuxi_orchard_coop", "liuxi"),
  ],
};

/** 抽象场所 → 各片区具体场景（null/未列出表示不在本阶段已开放场景里） */
const LEGACY_DISTRICT_PLACE_SCENE: Record<string, Partial<Record<PlaceTag, string | null>>> = {
  oldtown: {
    street: "scene_oldtown_street",
    gate: "scene_xingfuli_gate",
    alley: "scene_oldtown_alley",
    trash: "scene_xingfuli_trash_point",
    building: "scene_xingfuli_b3_entrance",
    canteen: "scene_oldtown_street",
    convenience: "scene_oldtown_street",
    road: "scene_oldtown_street",
    dorm: null,
  },
  university: {
    gate: "scene_univ_gate",
    road: "scene_univ_road",
    canteen: "scene_univ_canteen",
    convenience: "scene_univ_convenience",
    dorm: "scene_univ_dorm_3",
    class: "scene_univ_class_302",
    street: "scene_univ_road",
    alley: "scene_univ_road",
    trash: null,
    building: null,
  },
};

function representativePlaceScene(districtId: string, place: PlaceTag): string | null {
  const pool = DISTRICT_SCENE_POOLS[districtId]?.place[place] ?? [];
  return pool[0]?.sceneId ?? null;
}

export const DISTRICT_PLACE_SCENE: Record<string, Partial<Record<PlaceTag, string | null>>> = {
  ...Object.fromEntries(
    ["downtown", "binjiang", "anping", "linjiangtown", "liuxi"].map((districtId) => [
      districtId,
      Object.fromEntries(
        (Object.keys(PLACE_TYPES) as PlaceTag[]).map((place) => [
          place,
          representativePlaceScene(districtId, place),
        ]),
      ),
    ]),
  ),
  // 老城 / 大学城保持 Wave 5 以前的代表场景，不因扩容改变既有日程落点。
  ...LEGACY_DISTRICT_PLACE_SCENE,
};

/** 供自检/后续扩展：片区已配置场景列表 */
export function configuredScenesOfDistrict(districtId: string): string[] {
  return Object.values(SCENES)
    .filter((scene) => scene.districtId === districtId && !scene.interior)
    .map((scene) => scene.id);
}
