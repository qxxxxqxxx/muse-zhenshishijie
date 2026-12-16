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

/**
 * 场景类型 → 默认底图（Wave 4 底图池）：新场景只要类型对得上就自动套用，
 * 不必逐个登记 SCENE_BACKDROPS；开发机扩充 photoData 模板时在这里补类型映射即可。
 */
const TYPE_BACKDROPS: Record<string, BackdropDef> = {
  commercial_street: { art: "street" },
  alley: { art: "alley" },
  residential_gate: { art: "gate" },
  residential_building: { art: "building" },
  residence_interior: { art: "home" },
  residential_corner: { art: "corner" },
  campus_gate: { art: "campus_gate" },
  campus_path: { art: "campus_path" },
  dormitory: { photo: "dorm" },
  canteen: { photo: "canteen" },
  classroom: { photo: "classroom" },
  convenience_store: { photo: "convenience" },
  office: { photo: "cafe" },
  library: { photo: "library" },
  cafe: { photo: "cafe" },
  milk_tea: { photo: "cafe" },
  restaurant: { photo: "canteen" },
  // Wave 6 生成场景类型（复用现有照片/插画池，专属场景图按需生成替换）
  hospital: { photo: "cafe" },
  gov: { art: "building" },
  bank: { photo: "cafe" },
  mall: { art: "street" },
  supermarket: { photo: "convenience" },
  park: { art: "campus_path" },
  plaza: { art: "street" },
  stadium: { art: "campus_path" },
  bus_stop: { art: "street" },
  internet_cafe: { photo: "cafe" },
  billiards: { art: "alley" },
  bar: { photo: "cafe" },
  factory: { art: "building" },
  logistics: { art: "building" },
  rural: { art: "campus_path" },
  village_gate: { art: "gate" },
  school_gate: { art: "campus_gate" },
  primary_school: { art: "campus_gate" },
  middle_school: { photo: "classroom" },
  high_school: { photo: "classroom" },
  vocational_school: { photo: "classroom" },
  university_gate: { art: "campus_gate" },
  office_lobby: { art: "building" },
  hotel: { art: "home" },
  // Wave 9 内部场景类型
  compound_shop: { photo: "convenience" },
  property_center: { art: "building" },
  express_locker: { art: "corner" },
  parking_lot: { art: "street" },
  hospital_ward: { photo: "cafe" },
  hospital_emergency: { photo: "cafe" },
  pharmacy: { photo: "convenience" },
  mall_floor: { art: "street" },
  household_door: { art: "home" },
};

/** 场景 → 背景图 data URI（覆盖整屏）：专属登记优先，其次按 sceneType 默认，最后街道兜底 */
export function backdropOf(sceneId: string, sceneType?: string): string {
  const def = SCENE_BACKDROPS[sceneId] ?? (sceneType ? TYPE_BACKDROPS[sceneType] : undefined);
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
