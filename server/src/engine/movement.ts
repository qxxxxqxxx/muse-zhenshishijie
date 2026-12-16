/**
 * 场景间步行移动：
 *  - Wave 6 前 14 场景之间保持原口径（同片区 4–10 分钟、老城↔大学城 14–24 分钟）；
 *  - 生成场景同片区按片区图坐标距离估算（约 4–24 分钟）；
 *  - 其他跨片区按城市图片区中心距离估算（相邻约 35–45 分钟、最远约 75 分钟），
 *    公交/网约车/电动车/汽车耗时与票价由 transport.ts 在步行分钟上换算。
 */
import { SCENES } from "../content/world.ts";
import { DISTRICTS, DISTRICT_HOTSPOTS } from "../content/map.ts";
import { breadcrumbOf, nodeOfScene } from "../content/places.ts";
import { mix32 } from "./rng.ts";

export const DISTRICT_LABELS: Record<string, string> = {
  oldtown: "老城·站前",
  university: "大学城",
  downtown: "市中心",
  binjiang: "滨江新区",
  anping: "安平县城",
  linjiangtown: "临江镇",
  liuxi: "柳溪村",
};

const LEGACY_SCENE_IDS = new Set([
  "scene_oldtown_street", "scene_oldtown_alley", "scene_xingfuli_gate",
  "scene_xingfuli_b3_entrance", "scene_xingfuli_b3_502", "scene_xingfuli_trash_point",
  "scene_oldtown_rental", "scene_univ_gate", "scene_univ_road", "scene_univ_dorm_3",
  "scene_univ_canteen", "scene_univ_class_302", "scene_univ_convenience",
  "scene_univ_tutor_center",
]);
const HOTSPOT_COORDS = new Map<string, { x: number; y: number }>();
for (const hotspots of Object.values(DISTRICT_HOTSPOTS)) {
  for (const hotspot of hotspots) HOTSPOT_COORDS.set(hotspot.sceneId, hotspot);
}
const DISTRICT_CENTERS = new Map(DISTRICTS.map((d) => [d.id, d]));

export interface TravelOption {
  sceneId: string;
  name: string;
  districtId: string;
  districtName: string;
  minutes: number;
  sameDistrict: boolean;
}

export function districtLabel(districtId: string): string {
  return DISTRICT_LABELS[districtId] ?? districtId;
}

/** 两个场景之间的步行耗时（分钟）；同一对场景结果恒定且对称 */
export function walkMinutes(fromSceneId: string, toSceneId: string): number {
  if (fromSceneId === toSceneId) return 0;
  const a = SCENES[fromSceneId];
  const b = SCENES[toSceneId];
  if (!a || !b) return 10;
  const x = fromSceneId < toSceneId ? fromSceneId : toSceneId;
  const y = fromSceneId < toSceneId ? toSceneId : fromSceneId;
  const h = mix32("walk", x, y) % 1000;
  // Wave 9 跨层耗时：同一大地点内 1–5 分钟（同小区 1–3、楼内按层差），
  // 进出大地点在原跨场景公式上加 2–5 分钟；原 14 场景两两口径不变（下方 legacy 分支）。
  const nodeA = nodeOfScene(fromSceneId);
  const nodeB = nodeOfScene(toSceneId);
  if (nodeA && nodeB && (a.interior || b.interior)) {
    const chainA = breadcrumbOf(nodeA.id);
    const chainB = breadcrumbOf(nodeB.id);
    let common = -1;
    for (let i = 0; i < Math.min(chainA.length, chainB.length); i += 1) {
      if (chainA[i]!.id === chainB[i]!.id) common = chainA[i]!.level;
      else break;
    }
    if (common >= 4) {
      // 同楼栋：楼层差 1 分钟/层 + 房门间 1 分钟
      const floorOf = (chain: typeof chainA) =>
        Number(chain.find((n) => n.type === "building_floor")?.name.match(/(\d+)层/)?.[1] ?? 1);
      return Math.max(1, Math.abs(floorOf(chainA) - floorOf(chainB)) + 1);
    }
    if (common === 3 || common === 2) {
      // 同大地点（小区/医院/大学/商场内部）：1–5 分钟
      const dist = Math.hypot(nodeA.x - nodeB.x, nodeA.y - nodeB.y);
      return Math.min(5, Math.max(1, Math.round(1 + dist * 4 + (h % 2))));
    }
    if (common === 1) {
      // 同片区、进出大地点：片区内公式 + 2–5 分钟进出
      const ca = HOTSPOT_COORDS.get(fromSceneId) ?? chainA.find((n) => n.level === 2) ?? nodeA;
      const cb = HOTSPOT_COORDS.get(toSceneId) ?? chainB.find((n) => n.level === 2) ?? nodeB;
      const distance = Math.hypot(ca.x - cb.x, ca.y - cb.y);
      const base = Math.min(24, Math.max(4, Math.round(4 + distance * 18 + (h % 3))));
      return base + 2 + (h % 4);
    }
    // 跨片区涉及内部场景：片区距离公式 + 进出 3 分钟
    const da = DISTRICT_CENTERS.get(a.districtId);
    const db = DISTRICT_CENTERS.get(b.districtId);
    if (da && db) {
      const distance = Math.hypot(da.x - db.x, da.y - db.y);
      return Math.min(98, Math.max(23, Math.round(18 + distance * 62 + (h % 5)) + 3));
    }
  }
  const legacyPair = LEGACY_SCENE_IDS.has(fromSceneId) && LEGACY_SCENE_IDS.has(toSceneId);
  const oldUniversityPair =
    (a.districtId === "oldtown" && b.districtId === "university") ||
    (a.districtId === "university" && b.districtId === "oldtown");
  if (a.districtId === b.districtId) {
    if (legacyPair) return 4 + (h % 7); // 原口径 4–10 分钟
    const ca = HOTSPOT_COORDS.get(fromSceneId);
    const cb = HOTSPOT_COORDS.get(toSceneId);
    if (!ca || !cb) return 4 + (h % 7);
    const distance = Math.hypot(ca.x - cb.x, ca.y - cb.y);
    return Math.min(24, Math.max(4, Math.round(4 + distance * 18 + (h % 3))));
  }
  if (legacyPair || oldUniversityPair) return 14 + (h % 11); // 原口径 14–24 分钟
  const da = DISTRICT_CENTERS.get(a.districtId);
  const db = DISTRICT_CENTERS.get(b.districtId);
  if (!da || !db) return 14 + (h % 11);
  const distance = Math.hypot(da.x - db.x, da.y - db.y);
  return Math.min(95, Math.max(20, Math.round(18 + distance * 62 + (h % 5))));
}

/**
 * 从当前场景出发可步行前往的其他场景：同片区排前、耗时短的排前。
 * limit 用于场景页快捷列表截断（全量 439 个目的地走片区地图热点进入）。
 */
export function travelOptionsFrom(currentSceneId: string, limit?: number): TravelOption[] {
  const from = SCENES[currentSceneId];
  const list: TravelOption[] = [];
  for (const scene of Object.values(SCENES)) {
    if (scene.id === currentSceneId || scene.interior) continue; // 快捷列表只列 440 基线场景
    list.push({
      sceneId: scene.id,
      name: scene.name,
      districtId: scene.districtId,
      districtName: districtLabel(scene.districtId),
      minutes: walkMinutes(currentSceneId, scene.id),
      sameDistrict: from ? scene.districtId === from.districtId : false,
    });
  }
  list.sort(
    (a, b) =>
      Number(b.sameDistrict) - Number(a.sameDistrict) ||
      a.minutes - b.minutes ||
      a.sceneId.localeCompare(b.sceneId),
  );
  return limit === undefined ? list : list.slice(0, Math.max(0, limit));
}
