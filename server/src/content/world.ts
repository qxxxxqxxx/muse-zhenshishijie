/**
 * 世界最小配置（阶段 1 开工）：片区 / 场景 / 剧情锚点 / 现场物件。
 * 说明：
 *  - 场景 id 与旧 demo 保持一致（scene_oldtown_street / scene_xingfuli_* …），后续世界构建器平滑扩展；
 *  - 锚点 = 剧情现场的一个「站位」，每个锚点挂到最近的真实地图场景（退出剧情时落回 sceneId）；
 *  - areaId 相同的锚点之间可自由走动/搬运/藏匿；areaReach 表示同一片可步行关联的街区（如小区 ↔ 门口商业街）。
 */
import type { WorldObject } from "../engine/story/types.ts";

export interface SceneDef {
  id: string;
  name: string;
  districtId: string;
  type: string;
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

export const SCENES: Record<string, SceneDef> = {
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

export const ANCHORS: Record<string, AnchorDef> = {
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

/** 同一街区可步行互达的 areaId（双向自动补全，用 areaReachOf 查询） */
const AREA_PAIRS: Array<[string, string]> = [
  ["oldtown_street", "xingfuli"],
  ["univ_campus", "univ_street"],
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
export const DISTRICT_DEFAULT_ROUTE: Record<string, string | null> = {
  oldtown: "a_gate",
  university: "a_univ_dorm3",
  cbd: null,
  binjiang: null,
  anping: null,
  linjiangtown: null,
  liuxicun: null,
};

/** 锚点上的固定物件（可翻找的抽屉、垃圾桶、门、冷柜等） */
export const ANCHOR_OBJECTS: Record<string, WorldObject[]> = {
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

/** 场景菜单里「楼内子场景/锚点」展示顺序 */
export function anchorsOfScene(sceneId: string): AnchorDef[] {
  return Object.values(ANCHORS).filter((a) => a.sceneId === sceneId);
}

export function sceneOfAnchor(anchorId: string): SceneDef | null {
  const anchor = ANCHORS[anchorId];
  if (!anchor) return null;
  return SCENES[anchor.sceneId] ?? null;
}
