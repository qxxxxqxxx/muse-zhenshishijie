/**
 * 场景底图与时段滤镜：
 *  - 已有通用场景模板（中转站裁切照片）的场景直接用照片；
 *  - 其余场景用内联 SVG 氛围插画占位，后续由 Muse 按需生成专属场景图替换；
 *  - 按分钟计算时段（清晨/白天/黄昏/夜晚/深夜），给底图叠对应色调。
 */
import { BACKDROP_ARTS, type BackdropArtKey } from "./backdropArt";
import { BACKDROP_PHOTOS, type BackdropPhotoKey } from "./photoData";

type BackdropDef = { photo: BackdropPhotoKey } | { art: BackdropArtKey };

const SCENE_BACKDROPS: Record<string, BackdropDef> = {
  // 老城·站前 / 幸福里小区
  scene_oldtown_street: { art: "street" },
  scene_oldtown_alley: { art: "alley" },
  scene_xingfuli_gate: { art: "gate" },
  scene_xingfuli_b3_entrance: { art: "building" },
  scene_xingfuli_b3_502: { art: "home" },
  scene_xingfuli_trash_point: { art: "corner" },
  scene_oldtown_rental: { art: "home" },
  // 大学城
  scene_univ_gate: { art: "campus_gate" },
  scene_univ_road: { art: "campus_path" },
  scene_univ_dorm_3: { photo: "dorm" },
  scene_univ_canteen: { photo: "canteen" },
  scene_univ_class_302: { photo: "classroom" },
  scene_univ_convenience: { photo: "convenience" },
  scene_univ_tutor_center: { photo: "cafe" },
};

/** 场景 → 背景图 data URI（覆盖整屏） */
export function backdropOf(sceneId: string): string {
  const def = SCENE_BACKDROPS[sceneId];
  if (!def) return BACKDROP_ARTS.street;
  if ("photo" in def) return BACKDROP_PHOTOS[def.photo];
  return BACKDROP_ARTS[def.art];
}

/** 落地页封面 */
export function landingBackdrop(): string {
  return BACKDROP_ARTS.campus_path;
}

export type TimeOfDay = "dawn" | "day" | "dusk" | "night" | "deepnight";

export function timeOfDay(absMinute: number): TimeOfDay {
  const m = ((absMinute % 1440) + 1440) % 1440;
  const h = m / 60;
  if (h >= 5 && h < 8) return "dawn";
  if (h >= 8 && h < 17) return "day";
  if (h >= 17 && h < 19.5) return "dusk";
  if (h >= 19.5 && h < 23) return "night";
  return "deepnight";
}

export const TIME_LABEL: Record<TimeOfDay, string> = {
  dawn: "清晨",
  day: "白天",
  dusk: "黄昏",
  night: "夜晚",
  deepnight: "深夜",
};
