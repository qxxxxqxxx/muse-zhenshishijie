/**
 * 世界最小配置（阶段 1 开工）：片区 / 场景 / 剧情锚点 / 现场物件。
 * 说明：
 *  - 场景 id 与旧 demo 保持一致（scene_oldtown_street / scene_xingfuli_* …），后续世界构建器平滑扩展；
 *  - 锚点 = 剧情现场的一个「站位」，每个锚点挂到最近的真实地图场景（退出剧情时落回 sceneId）；
 *  - areaId 相同的锚点之间可自由走动/搬运/藏匿；areaReach 表示同一片可步行关联的街区（如小区 ↔ 门口商业街）。
 */
import type { WorldObject } from "../engine/story/types.ts";
import { EXPANDED_SCENES } from "./world-expand.generated.ts";
import { INTERIOR_SCENES } from "./places.generated.ts";

export interface SceneDef {
  id: string;
  name: string;
  districtId: string;
  type: string;
  /** Wave 9 嵌套地图内部场景（L3+）：不进居民池/快捷出行/片区计数 */
  interior?: boolean;
  /** 所属地图节点（places.ts 层级树） */
  placeNodeId?: string;
  /** 默认聚焦锚点（进入场景或开始剧情时的起始站位） */
  defaultAnchorId: string;
}

export interface AnchorDef {
  id: string;
  name: string;
  districtId: string;
  aliases?: string[];
  sceneId: string;
  areaId: string;
  parentId?: string;
  tags: string[];
  indoor: boolean;
  private: boolean;
  lighting: "bright" | "dim" | "dark";
}

const LEGACY_SCENES: Record<string, SceneDef> = {
  // 老城·站前
  scene_oldtown_street: {
    id: "scene_oldtown_street",
    name: "站前商业街",
    districtId: "oldtown",
    type: "commercial_street",
    defaultAnchorId: "a_street",
  },
  scene_oldtown_alley: {
    id: "scene_oldtown_alley",
    name: "商业街后巷",
    districtId: "oldtown",
    type: "alley",
    defaultAnchorId: "a_alley",
  },
  scene_xingfuli_gate: {
    id: "scene_xingfuli_gate",
    name: "幸福里小区门口",
    districtId: "oldtown",
    type: "residential_gate",
    defaultAnchorId: "a_gate",
  },
  scene_xingfuli_b3_entrance: {
    id: "scene_xingfuli_b3_entrance",
    name: "幸福里3栋楼下",
    districtId: "oldtown",
    type: "residential_building",
    defaultAnchorId: "a_b3",
  },
  scene_xingfuli_b3_502: {
    id: "scene_xingfuli_b3_502",
    name: "幸福里3栋502室",
    districtId: "oldtown",
    type: "residence_interior",
    defaultAnchorId: "a_502_living",
  },
  scene_xingfuli_trash_point: {
    id: "scene_xingfuli_trash_point",
    name: "幸福里垃圾投放点",
    districtId: "oldtown",
    type: "residential_corner",
    defaultAnchorId: "a_trash",
  },
  // 玩家住处（Wave 1）：合租小屋，回家睡觉/跨天账单的落点
  scene_oldtown_rental: {
    id: "scene_oldtown_rental",
    name: "站前·合租小屋",
    districtId: "oldtown",
    type: "residence_interior",
    defaultAnchorId: "a_rental_room",
  },
  // 大学城
  scene_univ_gate: {
    id: "scene_univ_gate",
    name: "大学城·校门",
    districtId: "university",
    type: "campus_gate",
    defaultAnchorId: "a_univ_gate",
  },
  scene_univ_road: {
    id: "scene_univ_road",
    name: "大学城·路边小道",
    districtId: "university",
    type: "campus_path",
    defaultAnchorId: "a_univ_road",
  },
  scene_univ_dorm_3: {
    id: "scene_univ_dorm_3",
    name: "大学城·3号宿舍楼",
    districtId: "university",
    type: "dormitory",
    defaultAnchorId: "a_univ_dorm3",
  },
  scene_univ_canteen: {
    id: "scene_univ_canteen",
    name: "大学城·第一食堂",
    districtId: "university",
    type: "canteen",
    defaultAnchorId: "a_univ_canteen",
  },
  scene_univ_class_302: {
    id: "scene_univ_class_302",
    name: "大学城·教学楼A302教室",
    districtId: "university",
    type: "classroom",
    defaultAnchorId: "a_univ_class302",
  },
  scene_univ_convenience: {
    id: "scene_univ_convenience",
    name: "大学城·便利店",
    districtId: "university",
    type: "convenience_store",
    defaultAnchorId: "a_univ_conv",
  },
  scene_univ_tutor_center: {
    id: "scene_univ_tutor_center",
    name: "大学城·启航家教中心",
    districtId: "university",
    type: "office",
    defaultAnchorId: "a_univ_tutor",
  },
};

const LEGACY_ANCHORS: Record<string, AnchorDef> = {
  // —— 站前商业街 ——
  a_street: {
    id: "a_street",
    name: "商业街路口",
    districtId: "oldtown",
    aliases: ["街头", "路口", "街上"],
    sceneId: "scene_oldtown_street",
    areaId: "oldtown_street",
    tags: ["公共", "室外", "街道"],
    indoor: false,
    private: false,
    lighting: "dim",
  },
  a_alley: {
    id: "a_alley",
    name: "商业街后巷",
    districtId: "oldtown",
    aliases: ["后巷", "巷子"],
    sceneId: "scene_oldtown_alley",
    areaId: "oldtown_street",
    tags: ["公共", "室外", "后巷", "可藏"],
    indoor: false,
    private: false,
    lighting: "dark",
  },
  // —— 幸福里小区 ——
  a_gate: {
    id: "a_gate",
    name: "幸福里小区门口",
    districtId: "oldtown",
    aliases: ["小区门口", "门口"],
    sceneId: "scene_xingfuli_gate",
    areaId: "xingfuli",
    tags: ["小区", "室外", "门岗"],
    indoor: false,
    private: false,
    lighting: "dim",
  },
  a_b3: {
    id: "a_b3",
    name: "3栋楼下",
    districtId: "oldtown",
    aliases: ["楼下", "3栋"],
    sceneId: "scene_xingfuli_b3_entrance",
    areaId: "xingfuli",
    parentId: "a_gate",
    tags: ["小区", "楼下", "室外"],
    indoor: false,
    private: false,
    lighting: "dim",
  },
  a_502_living: {
    id: "a_502_living",
    name: "3栋502客厅",
    districtId: "oldtown",
    aliases: ["她家", "502", "客厅", "屋里"],
    sceneId: "scene_xingfuli_b3_502",
    areaId: "xingfuli",
    parentId: "a_b3",
    tags: ["室内", "住宅", "客厅"],
    indoor: true,
    private: true,
    lighting: "bright",
  },
  a_502_bed: {
    id: "a_502_bed",
    name: "3栋502卧室",
    districtId: "oldtown",
    aliases: ["卧室", "房间", "床边"],
    sceneId: "scene_xingfuli_b3_502",
    areaId: "xingfuli",
    parentId: "a_502_living",
    tags: ["室内", "住宅", "卧室"],
    indoor: true,
    private: true,
    lighting: "dim",
  },
  a_trash: {
    id: "a_trash",
    name: "垃圾投放点（垃圾桶）",
    districtId: "oldtown",
    aliases: ["垃圾桶", "垃圾点", "垃圾箱"],
    sceneId: "scene_xingfuli_trash_point",
    areaId: "xingfuli",
    parentId: "a_b3",
    tags: ["小区", "室外", "可藏", "垃圾桶"],
    indoor: false,
    private: false,
    lighting: "dim",
  },
  // —— 玩家合租小屋（Wave 1） ——
  a_rental_room: {
    id: "a_rental_room",
    name: "合租小屋",
    districtId: "oldtown",
    aliases: ["家里", "出租屋", "小屋", "住处"],
    sceneId: "scene_oldtown_rental",
    areaId: "oldtown_street",
    tags: ["室内", "住宅", "卧室"],
    indoor: true,
    private: true,
    lighting: "bright",
  },
  // —— 大学城 ——
  a_univ_gate: {
    id: "a_univ_gate",
    name: "大学城校门",
    districtId: "university",
    aliases: ["校门", "大学门口"],
    sceneId: "scene_univ_gate",
    areaId: "univ_campus",
    tags: ["校园", "室外", "门口"],
    indoor: false,
    private: false,
    lighting: "bright",
  },
  a_univ_road: {
    id: "a_univ_road",
    name: "大学城路边小道",
    districtId: "university",
    aliases: ["小道", "路边", "林荫道"],
    sceneId: "scene_univ_road",
    areaId: "univ_campus",
    parentId: "a_univ_gate",
    tags: ["校园", "室外", "小路"],
    indoor: false,
    private: false,
    lighting: "dim",
  },
  a_univ_dorm3: {
    id: "a_univ_dorm3",
    name: "3号宿舍楼门口",
    districtId: "university",
    aliases: ["宿舍楼", "宿舍", "3号宿舍"],
    sceneId: "scene_univ_dorm_3",
    areaId: "univ_campus",
    parentId: "a_univ_gate",
    tags: ["校园", "宿舍", "楼下"],
    indoor: false,
    private: false,
    lighting: "dim",
  },
  a_univ_dorm3_room: {
    id: "a_univ_dorm3_room",
    name: "3号宿舍楼412寝室",
    districtId: "university",
    aliases: ["寝室", "412", "宿舍房间"],
    sceneId: "scene_univ_dorm_3",
    areaId: "univ_campus",
    parentId: "a_univ_dorm3",
    tags: ["室内", "宿舍", "私密"],
    indoor: true,
    private: true,
    lighting: "bright",
  },
  a_univ_canteen: {
    id: "a_univ_canteen",
    name: "第一食堂窗口",
    districtId: "university",
    aliases: ["食堂", "窗口"],
    sceneId: "scene_univ_canteen",
    areaId: "univ_campus",
    parentId: "a_univ_gate",
    tags: ["校园", "室内", "食堂"],
    indoor: true,
    private: false,
    lighting: "bright",
  },
  a_univ_class302: {
    id: "a_univ_class302",
    name: "教学楼A302教室",
    districtId: "university",
    aliases: ["教室", "302"],
    sceneId: "scene_univ_class_302",
    areaId: "univ_campus",
    parentId: "a_univ_gate",
    tags: ["校园", "室内", "教室"],
    indoor: true,
    private: false,
    lighting: "bright",
  },
  a_univ_conv: {
    id: "a_univ_conv",
    name: "大学城便利店门口",
    districtId: "university",
    aliases: ["便利店", "店门口"],
    sceneId: "scene_univ_convenience",
    areaId: "univ_street",
    tags: ["商业", "室外", "店门口"],
    indoor: false,
    private: false,
    lighting: "bright",
  },
  a_univ_conv_inside: {
    id: "a_univ_conv_inside",
    name: "便利店收银台",
    districtId: "university",
    aliases: ["收银台", "店内"],
    sceneId: "scene_univ_convenience",
    areaId: "univ_street",
    parentId: "a_univ_conv",
    tags: ["商业", "室内", "店铺"],
    indoor: true,
    private: false,
    lighting: "bright",
  },
  a_univ_tutor: {
    id: "a_univ_tutor",
    name: "启航家教中心前台",
    districtId: "university",
    aliases: ["家教中心", "前台"],
    sceneId: "scene_univ_tutor_center",
    areaId: "univ_street",
    tags: ["商业", "室内", "办公"],
    indoor: true,
    private: false,
    lighting: "bright",
  },
};

// ---------------------------------------------------------------------------
// Wave 6 扩容展开：生成元组 → 场景 / 锚点 / 物件（现有 14 场景不改）
// ---------------------------------------------------------------------------

interface ExpandedAnchorSpec {
  label: string;
  suffix: string;
  tags: string[];
  indoor: boolean;
  private: boolean;
  lighting: AnchorDef["lighting"];
  object: [slug: string, name: string, type: string, tags: string[]];
  secondary?: [suffix: string, tags: string[], isPrivate: boolean];
}

const EXPANDED_ANCHOR_SPECS: Record<string, ExpandedAnchorSpec> = {
  commercial_street: { label: "商业街", suffix: "街口", tags: ["公共", "室外", "街道", "商业"], indoor: false, private: false, lighting: "bright", object: ["sign", "街牌", "misc", ["标识"]] },
  alley: { label: "街巷", suffix: "巷口", tags: ["公共", "室外", "后巷", "可藏"], indoor: false, private: false, lighting: "dim", object: ["trash_bin", "垃圾桶", "container", ["容器", "可藏"]] },
  residential_gate: { label: "小区门口", suffix: "", tags: ["小区", "室外", "门岗"], indoor: false, private: false, lighting: "bright", object: ["gate", "小区大门", "door", ["门"]] },
  residential_building: { label: "居民楼", suffix: "", tags: ["小区", "楼下", "室外"], indoor: false, private: false, lighting: "dim", object: ["mailbox", "信报箱", "container", ["容器", "可开"]] },
  residence_interior: { label: "住处", suffix: "客厅", tags: ["室内", "住宅", "客厅"], indoor: true, private: true, lighting: "bright", object: ["drawer", "客厅抽屉", "container", ["容器", "可开"]], secondary: ["卧室", ["室内", "住宅", "卧室"], true] },
  residential_corner: { label: "小区角落", suffix: "", tags: ["小区", "室外", "角落"], indoor: false, private: false, lighting: "dim", object: ["trash_bin", "垃圾桶", "container", ["容器", "可藏"]] },
  convenience_store: { label: "便利店", suffix: "门口", tags: ["商业", "室外", "店门口"], indoor: false, private: false, lighting: "bright", object: ["fridge", "冷柜", "container", ["容器", "可开"]], secondary: ["收银台", ["商业", "室内", "店铺"], false] },
  restaurant: { label: "餐馆", suffix: "大厅", tags: ["商业", "室内", "餐饮"], indoor: true, private: false, lighting: "bright", object: ["counter", "收银台", "furniture", ["柜台"]], secondary: ["包间", ["商业", "室内", "包间"], true] },
  cafe: { label: "咖啡馆", suffix: "窗边", tags: ["商业", "室内", "咖啡"], indoor: true, private: false, lighting: "bright", object: ["table", "靠窗小桌", "furniture", ["桌子"]], secondary: ["里间座位", ["商业", "室内", "安静"], false] },
  milk_tea: { label: "奶茶店", suffix: "取餐口", tags: ["商业", "室内", "茶饮"], indoor: true, private: false, lighting: "bright", object: ["counter", "取餐柜台", "furniture", ["柜台"]] },
  supermarket: { label: "超市市场", suffix: "入口", tags: ["商业", "室内", "购物"], indoor: true, private: false, lighting: "bright", object: ["shelf", "货架", "container", ["容器", "商品"]], secondary: ["生鲜区", ["商业", "室内", "生鲜"], false] },
  mall: { label: "商场", suffix: "中庭", tags: ["商业", "室内", "商场"], indoor: true, private: false, lighting: "bright", object: ["directory", "导览牌", "misc", ["标识"]], secondary: ["休息区", ["商业", "室内", "休息"], false] },
  park: { label: "公园", suffix: "湖边长椅", tags: ["公共", "室外", "公园"], indoor: false, private: false, lighting: "bright", object: ["bench", "长椅", "furniture", ["座椅"]] },
  plaza: { label: "广场", suffix: "中央", tags: ["公共", "室外", "广场"], indoor: false, private: false, lighting: "bright", object: ["bench", "广场长椅", "furniture", ["座椅"]] },
  bus_stop: { label: "公交站", suffix: "候车亭", tags: ["公共", "室外", "交通"], indoor: false, private: false, lighting: "bright", object: ["timetable", "线路牌", "misc", ["标识"]] },
  bank: { label: "银行", suffix: "大厅", tags: ["商业", "室内", "银行"], indoor: true, private: false, lighting: "bright", object: ["counter", "业务柜台", "furniture", ["柜台"]], secondary: ["自助区", ["商业", "室内", "自助"], false] },
  hotel: { label: "酒店", suffix: "大堂", tags: ["商业", "室内", "住宿"], indoor: true, private: false, lighting: "bright", object: ["front_desk", "前台", "furniture", ["柜台"]], secondary: ["客房走廊", ["室内", "走廊", "住宿"], true] },
  office_lobby: { label: "写字楼", suffix: "大堂", tags: ["商业", "室内", "办公"], indoor: true, private: false, lighting: "bright", object: ["front_desk", "物业前台", "furniture", ["柜台"]], secondary: ["电梯厅", ["室内", "电梯", "办公"], false] },
  office: { label: "办公场所", suffix: "前台", tags: ["商业", "室内", "办公"], indoor: true, private: false, lighting: "bright", object: ["desk", "办公桌", "furniture", ["桌子"]], secondary: ["工位区", ["室内", "办公", "工位"], false] },
  gov: { label: "政务场所", suffix: "办事大厅", tags: ["公共", "室内", "政务"], indoor: true, private: false, lighting: "bright", object: ["counter", "办事窗口", "furniture", ["柜台"]], secondary: ["等候区", ["公共", "室内", "等候"], false] },
  hospital: { label: "医院", suffix: "候诊区", tags: ["公共", "室内", "医疗"], indoor: true, private: false, lighting: "bright", object: ["bench", "候诊长椅", "furniture", ["座椅"]], secondary: ["诊室走廊", ["室内", "医疗", "走廊"], false] },
  library: { label: "图书馆", suffix: "阅览区", tags: ["公共", "室内", "阅读"], indoor: true, private: false, lighting: "bright", object: ["bookshelf", "书架", "container", ["容器", "书籍"]], secondary: ["自习区", ["公共", "室内", "自习"], false] },
  stadium: { label: "体育场馆", suffix: "看台", tags: ["公共", "室外", "运动"], indoor: false, private: false, lighting: "bright", object: ["bench", "看台座椅", "furniture", ["座椅"]] },
  internet_cafe: { label: "网咖", suffix: "前台", tags: ["商业", "室内", "上网"], indoor: true, private: false, lighting: "dim", object: ["computer", "电脑桌", "furniture", ["桌子", "电脑"]], secondary: ["包间", ["商业", "室内", "包间"], true] },
  billiards: { label: "台球厅", suffix: "球台边", tags: ["商业", "室内", "台球"], indoor: true, private: false, lighting: "dim", object: ["pool_table", "台球桌", "furniture", ["桌子"]] },
  bar: { label: "酒馆", suffix: "吧台", tags: ["商业", "室内", "酒馆"], indoor: true, private: false, lighting: "dim", object: ["bar_counter", "吧台", "furniture", ["柜台"]], secondary: ["卡座", ["商业", "室内", "卡座"], true] },
  primary_school: { label: "小学", suffix: "校门口", tags: ["校园", "室外", "小学"], indoor: false, private: false, lighting: "bright", object: ["gate", "校门", "door", ["门"]] },
  middle_school: { label: "中学", suffix: "校门口", tags: ["校园", "室外", "中学"], indoor: false, private: false, lighting: "bright", object: ["gate", "校门", "door", ["门"]] },
  high_school: { label: "高中", suffix: "校门口", tags: ["校园", "室外", "高中"], indoor: false, private: false, lighting: "bright", object: ["gate", "校门", "door", ["门"]] },
  vocational_school: { label: "职校", suffix: "实训楼门口", tags: ["校园", "室外", "职校"], indoor: false, private: false, lighting: "bright", object: ["notice_board", "公告栏", "misc", ["标识"]] },
  school_gate: { label: "校门", suffix: "", tags: ["校园", "室外", "门口"], indoor: false, private: false, lighting: "bright", object: ["gate", "校门", "door", ["门"]] },
  university_gate: { label: "大学校门", suffix: "", tags: ["校园", "室外", "门口"], indoor: false, private: false, lighting: "bright", object: ["gate", "校门", "door", ["门"]] },
  campus_path: { label: "校园小道", suffix: "", tags: ["校园", "室外", "小路"], indoor: false, private: false, lighting: "dim", object: ["bench", "路边长椅", "furniture", ["座椅"]] },
  dormitory: { label: "宿舍楼", suffix: "楼下", tags: ["宿舍", "楼下", "室外"], indoor: false, private: false, lighting: "dim", object: ["notice_board", "宿舍公告栏", "misc", ["标识"]], secondary: ["寝室", ["室内", "宿舍", "私密"], true] },
  canteen: { label: "食堂", suffix: "窗口", tags: ["校园", "室内", "食堂"], indoor: true, private: false, lighting: "bright", object: ["counter", "打饭窗口", "furniture", ["柜台"]] },
  classroom: { label: "教室", suffix: "", tags: ["校园", "室内", "教室"], indoor: true, private: false, lighting: "bright", object: ["desk", "课桌", "furniture", ["桌子"]] },
  factory: { label: "工厂", suffix: "厂门口", tags: ["工业", "室外", "工厂"], indoor: false, private: false, lighting: "bright", object: ["gate", "厂门", "door", ["门"]], secondary: ["车间", ["室内", "工业", "车间"], false] },
  logistics: { label: "物流场所", suffix: "装卸区", tags: ["工业", "室外", "物流"], indoor: false, private: false, lighting: "bright", object: ["crate", "周转箱", "container", ["容器"]], secondary: ["仓库", ["室内", "仓储", "物流"], false] },
  rural: { label: "乡野", suffix: "田埂边", tags: ["乡野", "室外", "农田"], indoor: false, private: false, lighting: "bright", object: ["shed", "农具棚", "container", ["容器", "农具"]] },
  compound_shop: { label: "小区商铺", suffix: "店门口", tags: ["商业", "室外", "商铺"], indoor: false, private: false, lighting: "bright", object: ["counter", "柜台", "furniture", ["柜台"]], secondary: ["店内", ["商业", "室内", "店铺"], false] },
  property_center: { label: "物业服务中心", suffix: "大厅", tags: ["小区", "室内", "物业"], indoor: true, private: false, lighting: "bright", object: ["counter", "服务柜台", "furniture", ["柜台"]] },
  express_locker: { label: "快递柜", suffix: "柜前", tags: ["小区", "室外", "快递"], indoor: false, private: false, lighting: "bright", object: ["locker", "快递柜", "container", ["容器", "可开"]] },
  parking_lot: { label: "停车场", suffix: "车位边", tags: ["公共", "室外", "停车"], indoor: false, private: false, lighting: "dim", object: ["car", "停放的汽车", "misc", ["车辆"]] },
  hospital_ward: { label: "住院部", suffix: "病房走廊", tags: ["室内", "医疗", "住院"], indoor: true, private: false, lighting: "bright", object: ["bench", "走廊长椅", "furniture", ["座椅"]], secondary: ["病房", ["室内", "医疗", "病房"], true] },
  hospital_emergency: { label: "急诊科", suffix: "分诊台", tags: ["室内", "医疗", "急诊"], indoor: true, private: false, lighting: "bright", object: ["counter", "分诊台", "furniture", ["柜台"]] },
  pharmacy: { label: "药店", suffix: "柜台前", tags: ["商业", "室内", "药店"], indoor: true, private: false, lighting: "bright", object: ["shelf", "药架", "container", ["容器", "药品"]] },
  mall_floor: { label: "商场楼层", suffix: "扶梯口", tags: ["商业", "室内", "商场"], indoor: true, private: false, lighting: "bright", object: ["directory", "导览牌", "misc", ["标识"]] },
  household_door: { label: "住户房门", suffix: "门口", tags: ["小区", "室内", "房门"], indoor: true, private: true, lighting: "dim", object: ["door", "房门", "door", ["门", "可锁"]], secondary: ["客厅", ["室内", "住宅", "客厅"], true] },
  village_gate: { label: "村口", suffix: "", tags: ["乡村", "室外", "村口"], indoor: false, private: false, lighting: "bright", object: ["notice_board", "村务公告栏", "misc", ["标识"]] },
};

export function expandedAnchorId(sceneId: string): string {
  return `a_${sceneId.replace(/^scene_/, "")}`;
}

const expandedScenes: Record<string, SceneDef> = {};
const expandedAnchors: Record<string, AnchorDef> = {};
const expandedAnchorObjects: Record<string, WorldObject[]> = {};

for (const [sceneId, name, districtId, type, , , , areaId] of EXPANDED_SCENES) {
  const spec = EXPANDED_ANCHOR_SPECS[type] ?? EXPANDED_ANCHOR_SPECS.commercial_street!;
  const anchorId = expandedAnchorId(sceneId);
  expandedScenes[sceneId] = { id: sceneId, name, districtId, type, defaultAnchorId: anchorId };
  expandedAnchors[anchorId] = {
    id: anchorId,
    name: spec.suffix && !name.endsWith(spec.suffix) ? `${name}${spec.suffix}` : name,
    districtId,
    aliases: [spec.label, name],
    sceneId,
    areaId,
    tags: [...spec.tags],
    indoor: spec.indoor,
    private: spec.private,
    lighting: spec.lighting,
  };
  const [objectSlug, objectName, objectType, objectTags] = spec.object;
  expandedAnchorObjects[anchorId] = [
    {
      id: `obj_${sceneId.replace(/^scene_/, "")}_${objectSlug}`,
      name: objectName,
      aliases: [objectName],
      type: objectType,
      tags: [...objectTags],
      state: objectType === "door" ? { locked: false } : {},
      atAnchorId: anchorId,
    },
  ];
  if (spec.secondary) {
    const [suffix, tags, isPrivate] = spec.secondary;
    const insideId = `${anchorId}_inside`;
    expandedAnchors[insideId] = {
      id: insideId,
      name: `${name}${suffix}`,
      districtId,
      aliases: [suffix, spec.label],
      sceneId,
      areaId,
      parentId: anchorId,
      tags: [...tags],
      indoor: true,
      private: isPrivate,
      lighting: spec.lighting,
    };
  }
}

// Wave 9 内部场景（L3+）：锚点口径同生成场景，areaId 为所属大地点
const interiorScenes: Record<string, SceneDef> = {};
const interiorAnchors: Record<string, AnchorDef> = {};
for (const [sceneId, name, districtId, type, nodeId, areaId] of INTERIOR_SCENES) {
  const spec = EXPANDED_ANCHOR_SPECS[type] ?? EXPANDED_ANCHOR_SPECS.commercial_street!;
  const anchorId = expandedAnchorId(sceneId);
  interiorScenes[sceneId] = { id: sceneId, name, districtId, type, defaultAnchorId: anchorId, interior: true, placeNodeId: nodeId };
  interiorAnchors[anchorId] = {
    id: anchorId,
    name: spec.suffix && !name.endsWith(spec.suffix) ? `${name}${spec.suffix}` : name,
    districtId,
    aliases: [spec.label, name],
    sceneId,
    areaId,
    tags: [...spec.tags],
    indoor: spec.indoor,
    private: spec.private,
    lighting: spec.lighting,
  };
  if (spec.secondary) {
    const [suffix, tags, isPrivate] = spec.secondary;
    interiorAnchors[`${anchorId}_inside`] = {
      id: `${anchorId}_inside`, name: `${name}${suffix}`, districtId,
      aliases: [suffix, spec.label], sceneId, areaId, parentId: anchorId,
      tags: [...tags], indoor: true, private: isPrivate, lighting: spec.lighting,
    };
  }
}

export const SCENES: Record<string, SceneDef> = { ...LEGACY_SCENES, ...expandedScenes, ...interiorScenes };
export const ANCHORS: Record<string, AnchorDef> = { ...LEGACY_ANCHORS, ...expandedAnchors, ...interiorAnchors };

/** 同一街区可步行互达的 areaId（双向自动补全，用 areaReachOf 查询） */
const AREA_PAIRS: Array<[string, string]> = [
  ["oldtown_street", "xingfuli"],
  ["univ_campus", "univ_street"],
  // Wave 6：每个生成街区的 a/b 两半互达；不同街区不连通，避免剧情现场
  // 一次装入整片区上百个锚点。
  ...[...new Set(EXPANDED_SCENES.map((t) => t[7].replace(/_[ab]$/, "")))].map(
    (base): [string, string] => [`${base}_a`, `${base}_b`],
  ),
];

export function reachableAreas(areaId: string): string[] {
  const set = new Set<string>([areaId]);
  let changed = true;
  while (changed) {
    changed = false;
    for (const [a, b] of AREA_PAIRS) {
      if (set.has(a) && !set.has(b)) {
        set.add(b);
        changed = true;
      }
      if (set.has(b) && !set.has(a)) {
        set.add(a);
        changed = true;
      }
    }
  }
  return [...set];
}

/** 没有手写住处的路人，往片区默认落脚点走（follow 用） */
function defaultRouteOf(districtId: string, preferredTypes: string[]): string | null {
  for (const type of preferredTypes) {
    const scene = EXPANDED_SCENES.find((t) => t[2] === districtId && t[3] === type);
    if (scene) return expandedAnchorId(scene[0]);
  }
  return null;
}

export const DISTRICT_DEFAULT_ROUTE: Record<string, string | null> = {
  oldtown: "a_gate",
  university: "a_univ_dorm3",
  downtown: defaultRouteOf("downtown", ["residential_gate", "plaza"]),
  binjiang: defaultRouteOf("binjiang", ["residential_gate", "plaza"]),
  anping: defaultRouteOf("anping", ["residential_gate", "plaza"]),
  linjiangtown: defaultRouteOf("linjiangtown", ["residential_gate", "village_gate", "plaza"]),
  liuxi: defaultRouteOf("liuxi", ["village_gate", "residential_gate", "plaza"]),
};

/** 锚点上的固定物件（可翻找的抽屉、垃圾桶、门、冷柜等） */
const LEGACY_ANCHOR_OBJECTS: Record<string, WorldObject[]> = {
  a_502_living: [
    {
      id: "drawer_502",
      name: "客厅抽屉",
      aliases: ["抽屉", "柜子"],
      type: "container",
      tags: ["容器", "可开"],
      state: { searched: false },
      atAnchorId: "a_502_living",
      ownerNpcId: "npc_lin",
      loot: ["watch_old", "camera_old"],
    },
    {
      id: "watch_old",
      name: "旧手表",
      type: "valuable",
      tags: ["可拿"],
      state: {},
      atAnchorId: "a_502_living",
      owned: true,
      ownerNpcId: "npc_lin",
    },
    {
      id: "camera_old",
      name: "旧相机",
      type: "valuable",
      tags: ["可拿"],
      state: {},
      atAnchorId: "a_502_living",
      owned: true,
      ownerNpcId: "npc_lin",
    },
    {
      id: "door_502",
      name: "房门",
      type: "door",
      tags: ["门", "可锁"],
      state: { locked: false },
      atAnchorId: "a_502_living",
    },
  ],
  a_trash: [
    {
      id: "trash_bin",
      name: "垃圾桶",
      type: "container",
      tags: ["容器", "可藏"],
      state: { lid: "closed" },
      atAnchorId: "a_trash",
    },
  ],
  a_univ_conv_inside: [
    {
      id: "conv_fridge",
      name: "冷柜",
      aliases: ["冷柜", "冰柜"],
      type: "container",
      tags: ["容器", "可开"],
      state: { searched: false },
      atAnchorId: "a_univ_conv_inside",
      loot: ["conv_water", "conv_bread"],
    },
    {
      id: "conv_water",
      name: "矿泉水",
      type: "goods",
      tags: ["可拿", "商品"],
      state: {},
      atAnchorId: "a_univ_conv_inside",
      owned: true,
      ownerNpcId: "shop_univ_conv",
    },
    {
      id: "conv_bread",
      name: "面包",
      type: "goods",
      tags: ["可拿", "商品"],
      state: {},
      atAnchorId: "a_univ_conv_inside",
      owned: true,
      ownerNpcId: "shop_univ_conv",
    },
  ],
  a_univ_dorm3_room: [
    {
      id: "dorm_desk_drawer",
      name: "书桌抽屉",
      aliases: ["抽屉", "书桌"],
      type: "container",
      tags: ["容器", "可开"],
      state: { searched: false },
      atAnchorId: "a_univ_dorm3_room",
      ownerNpcId: "npc_univ_roommate",
      loot: ["dorm_notebook"],
    },
    {
      id: "dorm_notebook",
      name: "课堂笔记本",
      type: "book",
      tags: ["可拿"],
      state: {},
      atAnchorId: "a_univ_dorm3_room",
      owned: true,
      ownerNpcId: "npc_univ_roommate",
    },
  ],
};

export const ANCHOR_OBJECTS: Record<string, WorldObject[]> = {
  ...LEGACY_ANCHOR_OBJECTS,
  ...expandedAnchorObjects,
};

/** 场景菜单里「楼内子场景/锚点」展示顺序 */
export function anchorsOfScene(sceneId: string): AnchorDef[] {
  return Object.values(ANCHORS).filter((a) => a.sceneId === sceneId);
}

export function sceneOfAnchor(anchorId: string): SceneDef | null {
  const anchor = ANCHORS[anchorId];
  if (!anchor) return null;
  return SCENES[anchor.sceneId] ?? null;
}
