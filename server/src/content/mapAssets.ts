/**
 * Wave 10 地图资产键映射：节点 → 底图资产 key（们）。
 * - L0 大世界：map_tile_1..9 九宫格拼合（中转站图生图 4K）
 * - L1 区：district_map:<districtId>（中转站图生图）
 * - L2 以下：place_map:<template> 类型模板图（Muse 内置生图），
 *   小区按片区档次分图（高档高层/普通高层/老小区/县城/乡镇/村屋）。
 * 资产缺失时客户端回退程序化布局底图；清单见 mapAssetManifest.ts。
 */
import type { PlaceNode } from "./places.ts";
import { MAP_ASSET_MANIFEST as MANIFEST_V1 } from "./mapAssetManifest.ts";
import { MAP_ASSET_MANIFEST2 } from "./mapAssetManifest2.ts";

/** Wave 21：新清单合并进总清单，importMapAsset 通道复用（新键校验同口径） */
export const MAP_ASSET_MANIFEST = { ...MANIFEST_V1, ...MAP_ASSET_MANIFEST2 };
export type { MapAssetManifestEntry } from "./mapAssetManifest.ts";

/** 小区档次模板（按片区） */
export function compoundTemplateOf(districtId: string): string {
  switch (districtId) {
    case "binjiang": return "compound_luxury";
    case "downtown": return "compound_modern";
    case "oldtown": return "compound_old";
    case "anping": return "compound_county";
    case "linjiangtown": return "compound_township";
    case "liuxi": return "compound_village";
    default: return "compound_modern";
  }
}

const TYPE_TEMPLATE: Record<string, string> = {
  university: "campus", campus: "campus", dormitory: "campus", classroom: "campus",
  canteen: "campus", campus_gate: "campus", campus_path: "campus",
  hospital: "hospital", hospital_place: "hospital", hospital_ward: "hospital",
  hospital_emergency: "hospital", pharmacy: "hospital",
  mall: "mall", mall_place: "mall", mall_floor: "mall",
  park: "park", plaza: "park", stadium: "park", stadium_place: "park", bus_stop: "park",
  gov: "gov", gov_place: "gov",
  school: "school", school_place: "school", school_gate: "school",
  primary_school: "school", middle_school: "school", high_school: "school",
  vocational_school: "school", university_gate: "campus",
  office_building: "office", office_place: "office", office: "office", office_lobby: "office",
  factory: "factory", factory_place: "factory", logistics: "factory", logistics_place: "factory",
  rural: "rural", village_gate: "rural",
  building: "building", residential_building: "building", residence_interior: "building",
  building_floor: "floor", household_door: "floor",
  commercial_street: "commercial_street", alley: "commercial_street",
  supermarket: "commercial_street", supermarket_place: "commercial_street",
  restaurant: "commercial_street", cafe: "commercial_street", milk_tea: "commercial_street",
  bar: "commercial_street", billiards: "commercial_street", internet_cafe: "commercial_street",
  convenience_store: "commercial_street", bank: "commercial_street",
  hotel: "commercial_street", hotel_place: "commercial_street",
  library: "commercial_street", library_place: "commercial_street",
  compound_shop: "commercial_street",
};

/** Wave 10 旧底图 keys（Wave 21 起作回退：新图未导入时客户端用旧图） */
export function mapAssetFallbackKeysForNode(node: Pick<PlaceNode, "level" | "type" | "districtId">): string[] {
  if (node.level === 0) {
    return Array.from({ length: 9 }, (_, i) => `map_tile_${i + 1}`);
  }
  if (node.level === 1) {
    return node.districtId ? [`district_map:${node.districtId}`] : [];
  }
  if (node.type === "compound" || node.type === "residential_gate" ||
      node.type === "property_center" || node.type === "express_locker" ||
      node.type === "parking_lot" || node.type === "residential_corner") {
    return [`place_map:${compoundTemplateOf(node.districtId)}`];
  }
  const template = TYPE_TEMPLATE[node.type];
  if (template) return [`place_map:${template}`];
  if (node.level >= 4) return ["place_map:floor"];
  if (node.level === 3) return ["place_map:building"];
  return [];
}

/**
 * Wave 21 新底图 keys（单张）：L0 完整卫星大图 map_world_satellite；
 * L1 近景 map_district2_<区>；L2 以下等距 place2_map_<模板>（模板同旧映射）。
 * 无映射返回空数组（走程序化底图）。
 */
export function mapAssetKeysForNode(node: Pick<PlaceNode, "level" | "type" | "districtId">): string[] {
  if (node.level === 0) return ["map_world_satellite"];
  if (node.level === 1) return node.districtId ? [`map_district2_${node.districtId}`] : [];
  const old = mapAssetFallbackKeysForNode(node)[0];
  if (!old) return [];
  const template = old.replace(/^place_map:/, "");
  return [`place2_map_${template}`];
}

/** 主资产 key（Wave 21 新图 key；无映射 null） */
export function mapAssetKeyForNode(node: Pick<PlaceNode, "level" | "type" | "districtId">): string | null {
  return mapAssetKeysForNode(node)[0] ?? null;
}

/** Wave 21 热点类型分类（名牌小图标）：商业/住宅/公共/交通/其他 */
export type MapCategory = "commercial" | "residential" | "public" | "transport" | "other";
export function mapCategoryOf(type: string): MapCategory {
  if (/bus_stop|station|parking|logistics/.test(type)) return "transport";
  if (/mall|shop|commercial|supermarket|restaurant|cafe|milk_tea|bar|billiards|internet|convenience|bank|hotel|pharmacy|market/.test(type)) return "commercial";
  if (/compound|residential|household|dormitory|residence|building|village|alley|corner|gate/.test(type) && !/school_gate|university_gate|campus_gate/.test(type)) return "residential";
  if (/hospital|school|university|campus|gov|library|park|plaza|stadium|classroom|canteen|office|factory|property|express|rural|district|world/.test(type)) return "public";
  return "other";
}
