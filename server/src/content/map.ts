/**
 * 片区中心坐标 + 场景热点坐标（Wave 3/6 起，Wave49 清理后仅供 movement
 * walkMinutes 估算步行耗时；地图展示走 getMapNode 嵌套节点，不再有
 * getCityMap/getDistrictMap 旧接口）。坐标均为归一化 0–1。
 * 生成场景热点坐标来自 world-expand.generated.ts；Wave 44 瘦身删除的
 * 场景经 SCENE_ALIASES 过滤，不再作热点。
 */
import { EXPANDED_SCENES } from "./world-expand.generated.ts";
import { SCENE_ALIASES } from "./places.generated.ts";

export interface DistrictDef {
  id: string;
  name: string;
  /** 城市图归一化中心坐标（walkMinutes 跨片区估算用） */
  x: number;
  y: number;
}

export const DISTRICTS: DistrictDef[] = [
  { id: "university", name: "大学城", x: 0.2, y: 0.22 },
  { id: "anping", name: "安平县城", x: 0.8, y: 0.2 },
  { id: "oldtown", name: "老城·站前", x: 0.17, y: 0.52 },
  { id: "downtown", name: "市中心", x: 0.5, y: 0.5 },
  { id: "binjiang", name: "滨江新区", x: 0.83, y: 0.53 },
  { id: "linjiangtown", name: "临江镇", x: 0.2, y: 0.83 },
  { id: "liuxi", name: "柳溪村", x: 0.82, y: 0.84 },
];

export interface HotspotDef {
  sceneId: string;
  /** 片区图归一化坐标 */
  x: number;
  y: number;
  /** 主要热点：片区图默认显示带标签胶囊；非主要热点按类型筛选/全部圆点显示 */
  major: boolean;
}

const LEGACY_HOTSPOTS: Record<string, HotspotDef[]> = {
  university: [
    { sceneId: "scene_univ_gate", x: 0.5, y: 0.86, major: true },
    { sceneId: "scene_univ_road", x: 0.5, y: 0.72, major: true },
    { sceneId: "scene_univ_dorm_3", x: 0.22, y: 0.5, major: true },
    { sceneId: "scene_univ_canteen", x: 0.72, y: 0.56, major: true },
    { sceneId: "scene_univ_class_302", x: 0.3, y: 0.32, major: true },
    { sceneId: "scene_univ_convenience", x: 0.76, y: 0.32, major: false },
    { sceneId: "scene_univ_tutor_center", x: 0.56, y: 0.16, major: false },
  ],
  oldtown: [
    { sceneId: "scene_oldtown_street", x: 0.5, y: 0.5, major: true },
    { sceneId: "scene_oldtown_alley", x: 0.64, y: 0.58, major: true },
    { sceneId: "scene_xingfuli_gate", x: 0.24, y: 0.64, major: true },
    { sceneId: "scene_xingfuli_b3_entrance", x: 0.18, y: 0.42, major: true },
    { sceneId: "scene_xingfuli_b3_502", x: 0.14, y: 0.3, major: true },
    { sceneId: "scene_xingfuli_trash_point", x: 0.32, y: 0.34, major: true },
    { sceneId: "scene_oldtown_rental", x: 0.34, y: 0.7, major: true },
  ],
};

/** 片区地图热点（440 场景；原 14 坐标不变，生成场景坐标来自生成数据） */
export const DISTRICT_HOTSPOTS: Record<string, HotspotDef[]> = (() => {
  const result: Record<string, HotspotDef[]> = {};
  for (const district of DISTRICTS) {
    result[district.id] = (LEGACY_HOTSPOTS[district.id] ?? []).filter((h) => !SCENE_ALIASES[h.sceneId]);
  }
  for (const [sceneId, , districtId, , x, y, major] of EXPANDED_SCENES) {
    if (SCENE_ALIASES[sceneId]) continue; // Wave 44 瘦身删除的场景不再作热点
    (result[districtId] ??= []).push({ sceneId, x, y, major: major === 1 });
  }
  return result;
})();
