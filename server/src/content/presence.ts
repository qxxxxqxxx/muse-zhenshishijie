/**
 * 场景在场/容量配置（对应开发大纲 §6.1）：
 * - SCENE_TYPE_CAPACITY：按场景类型的容量规则（基准容量 × 人气 × 时段 × 工作日/周末 × 种子抖动，受硬上限封顶）
 * - SCENE_CAPACITY_OVERRIDES：个别场景覆盖
 * - SCENE_STAFF / SCENE_RESIDENTS：必在场固定名单（当班店员、门卫、宿管、保洁、住户/室友）
 * - CLASS_ROSTERS：固定班级名单（本班学生 + 任课教师，上课时段全员在场，不抽样）
 * - PARTY_*：片区配额、片区场所映射、特殊居民 id 列表
 */
import { SCENES } from "./world.ts";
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
};

/** 逐场景覆盖（不改变类型默认；例如重点地点的「人气」） */
export const SCENE_CAPACITY_OVERRIDES: Record<string, Partial<CapacityRule>> = {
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
export const SCENE_STAFF: Record<string, FixedSlotDef[]> = {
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
export const SCENE_RESIDENTS: Record<string, FixedSlotDef[]> = {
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

export const CLASS_ROSTERS: Record<string, ClassRosterDef[]> = {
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

/** 片区固定居民配额（§6.1，全城 50,000；当前阶段 1 只落地老城 + 大学城） */
export const DISTRICT_QUOTA: Record<string, number> = {
  oldtown: 9000,
  university: 7500,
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
};

/** 抽象场所 → 各片区具体场景（null/未列出表示不在本阶段已开放场景里） */
export const DISTRICT_PLACE_SCENE: Record<string, Partial<Record<PlaceTag, string | null>>> = {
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

/** 供自检/后续扩展：片区已配置场景列表 */
export function configuredScenesOfDistrict(districtId: string): string[] {
  return Object.values(SCENES)
    .filter((scene) => scene.districtId === districtId)
    .map((scene) => scene.id);
}
