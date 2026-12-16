/**
 * 场景间步行移动（阶段 1 轻量版）：
 *  - 两个场景的步行耗时只由场景对决定（同片区 4–10 分钟，跨片区 14–24 分钟），固定不变；
 *  - 交通方式（公交/网约车/电动车/汽车）与耗时/票价在后续阶段接入，这里先提供步行直达，
 *    保证玩家可以走到所有已开放场景（不同底图/不同人群/不同时段）。
 */
import { SCENES } from "../content/world.ts";
import { mix32 } from "./rng.ts";

export const DISTRICT_LABELS: Record<string, string> = {
  oldtown: "老城·站前",
  university: "大学城",
};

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

/** 两个场景之间的步行耗时（分钟）；同一对场景结果恒定 */
export function walkMinutes(fromSceneId: string, toSceneId: string): number {
  if (fromSceneId === toSceneId) return 0;
  const a = SCENES[fromSceneId];
  const b = SCENES[toSceneId];
  if (!a || !b) return 10;
  const x = fromSceneId < toSceneId ? fromSceneId : toSceneId;
  const y = fromSceneId < toSceneId ? toSceneId : fromSceneId;
  const h = mix32("walk", x, y) % 1000;
  if (a.districtId === b.districtId) return 4 + (h % 7); // 4–10 分钟
  return 14 + (h % 11); // 14–24 分钟
}

/** 从当前场景出发可步行前往的全部其他场景：同片区排前、耗时短的排前 */
export function travelOptionsFrom(currentSceneId: string): TravelOption[] {
  const from = SCENES[currentSceneId];
  const list: TravelOption[] = [];
  for (const scene of Object.values(SCENES)) {
    if (scene.id === currentSceneId) continue;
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
  return list;
}
