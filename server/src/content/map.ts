/**
 * 地图配置（Wave 3）：7 片区城市图坐标 + 2 地标 + 已开放片区的场景热点。
 * 坐标均为归一化 0–1（城市图参照九宫格 T1–T9；热点为片区图内坐标）。
 * 图片资产约定（Wave 4 接入，资产未到位时前端程序化 SVG 兜底）：
 *   map_tile_1..9（城市九宫格拼图）、map_overview（城市总览）、
 *   district_map:<districtId>（片区图，如 district_map:university）。
 * Wave 6 扩容时：新场景在此补热点、新片区把 available 置 true 即可，引擎不动。
 */
import { SCENES } from "./world.ts";

export interface DistrictDef {
  id: string;
  name: string;
  /** 城市图归一化坐标 */
  x: number;
  y: number;
  color: string;
  /** 九宫格编号 T1–T9（对应 map_tile_<n>） */
  tile: number;
  available: boolean;
}

export const DISTRICTS: DistrictDef[] = [
  { id: "university", name: "大学城", x: 0.2, y: 0.22, color: "#8fbf7f", tile: 1, available: true },
  { id: "anping", name: "安平县城", x: 0.8, y: 0.2, color: "#d9a05b", tile: 3, available: false },
  { id: "oldtown", name: "老城·站前", x: 0.17, y: 0.52, color: "#e08a5a", tile: 4, available: true },
  { id: "downtown", name: "市中心", x: 0.5, y: 0.5, color: "#7aa7c7", tile: 5, available: false },
  { id: "binjiang", name: "滨江新区", x: 0.83, y: 0.53, color: "#6fb3b8", tile: 6, available: false },
  { id: "linjiangtown", name: "临江镇", x: 0.2, y: 0.83, color: "#b089c9", tile: 7, available: false },
  { id: "liuxi", name: "柳溪村", x: 0.82, y: 0.84, color: "#a3b86b", tile: 9, available: false },
];

export const DISTRICT_BY_ID: Record<string, DistrictDef> = Object.fromEntries(
  DISTRICTS.map((d) => [d.id, d]),
);

/** 不可点地标文字（城市图叠层） */
export const MAP_LANDMARKS: Array<{ name: string; x: number; y: number }> = [
  { name: "北城", x: 0.5, y: 0.2 },
  { name: "工业园", x: 0.5, y: 0.82 },
];

/** 城市图拼图块数（3×3） */
export const MAP_TILE_COUNT = 9;

export interface HotspotDef {
  sceneId: string;
  /** 片区图归一化坐标 */
  x: number;
  y: number;
}

/** 片区地图热点（当前 14 场景；坐标按方案 Wave 3 表格） */
export const DISTRICT_HOTSPOTS: Record<string, HotspotDef[]> = {
  university: [
    { sceneId: "scene_univ_gate", x: 0.5, y: 0.86 },
    { sceneId: "scene_univ_road", x: 0.5, y: 0.72 },
    { sceneId: "scene_univ_dorm_3", x: 0.22, y: 0.5 },
    { sceneId: "scene_univ_canteen", x: 0.72, y: 0.56 },
    { sceneId: "scene_univ_class_302", x: 0.3, y: 0.32 },
    { sceneId: "scene_univ_convenience", x: 0.76, y: 0.32 },
    { sceneId: "scene_univ_tutor_center", x: 0.56, y: 0.16 },
  ],
  oldtown: [
    { sceneId: "scene_oldtown_street", x: 0.5, y: 0.5 },
    { sceneId: "scene_oldtown_alley", x: 0.64, y: 0.58 },
    { sceneId: "scene_xingfuli_gate", x: 0.24, y: 0.64 },
    { sceneId: "scene_xingfuli_b3_entrance", x: 0.18, y: 0.42 },
    { sceneId: "scene_xingfuli_b3_502", x: 0.14, y: 0.3 },
    { sceneId: "scene_xingfuli_trash_point", x: 0.32, y: 0.34 },
    { sceneId: "scene_oldtown_rental", x: 0.34, y: 0.7 },
  ],
};

export function districtOf(districtId: string): DistrictDef | undefined {
  return DISTRICT_BY_ID[districtId];
}

/** 片区内已配置场景数（未开放片区为 0） */
export function sceneCountOf(districtId: string): number {
  let n = 0;
  for (const scene of Object.values(SCENES)) {
    if (scene.districtId === districtId) n += 1;
  }
  return n;
}

export function hotspotsOf(districtId: string): HotspotDef[] {
  return DISTRICT_HOTSPOTS[districtId] ?? [];
}
