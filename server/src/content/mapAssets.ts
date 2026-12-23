/**
 * Wave 10 地图资产键映射：节点 → 底图资产 key（们）。
 * - L0 大世界：map_tile_1..9 九宫格拼合（中转站图生图 4K）
 * - L1 区：district_map:<districtId>（中转站图生图）
 * - L2 以下：place_map:<template> 类型模板图（Muse 内置生图），
 *   小区按片区档次分图（高档高层/普通高层/老小区/县城/乡镇/村屋）。
 * 资产缺失时客户端回退程序化布局底图；清单见 mapAssetManifest.ts。
 */
import { PLACE_NODE_BY_ID, type PlaceNode } from "./places.ts";
import { MAP_ASSET_MANIFEST as MANIFEST_V1 } from "./mapAssetManifest.ts";
import { MAP_ASSET_MANIFEST2 } from "./mapAssetManifest2.ts";
import { COMPOUND_MANIFEST } from "./compoundManifest.ts";
import { INTERIOR_MANIFEST } from "./interiorManifest.ts";
import { compoundTierOf } from "../engine/rent.ts";

/** Wave 21/24：新清单合并进总清单，importMapAsset 通道复用（新键校验同口径） */
export const MAP_ASSET_MANIFEST = { ...MANIFEST_V1, ...MAP_ASSET_MANIFEST2, ...COMPOUND_MANIFEST, ...INTERIOR_MANIFEST };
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

/** Wave 24 小区内部节点类型（地图底图按所属小区片区×档次） */
const COMPOUND_NODE_TYPES = new Set([
  "compound", "residential_gate", "residential_building", "building_floor", "residence_interior",
]);

export type CompoundMapSlot = "luxury" | "modern" | "old" | "county" | "township" | "village";

/** 各片区三档图槽位（高/中/低，与 compound-assets 实际键名一致） */
const DISTRICT_SLOTS: Record<string, [CompoundMapSlot, CompoundMapSlot, CompoundMapSlot]> = {
  downtown: ["luxury", "modern", "old"],
  binjiang: ["luxury", "modern", "old"],
  oldtown: ["luxury", "modern", "old"],
  university: ["luxury", "modern", "old"],
  anping: ["modern", "county", "old"],
  linjiangtown: ["modern", "township", "old"],
  liuxi: ["modern", "village", "old"],
};

/**
 * Wave 24 档次槽位：compoundTierOf 六档为基，映射到片区三档图；
 * 名字豪华词→高档、老旧词→低档，其余按小区 id 种子在三档间分布
 * （高档片区高档占比高），保证每片区三张图都被用到、豪华程度有别。
 */
export function compoundMapSlotOf(compound: PlaceNode): CompoundMapSlot {
  const slots = DISTRICT_SLOTS[compound.districtId] ?? DISTRICT_SLOTS.downtown!;
  const tier = compoundTierOf(compound);
  if (tier === "luxury") return slots[0];
  if (/府|湾|国际|壹号|御|澜|璟|天玺|云境|江景|花园|别墅|洋房/.test(compound.name)) return slots[0];
  if (/新村|宿舍|家属|老|里$|弄|安置|自建/.test(compound.name)) return slots[2];
  let h = 2166136261;
  for (const ch of compound.id) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  const r = ((h >>> 0) % 100) / 100;
  const rich = compound.districtId === "downtown" || compound.districtId === "binjiang";
  const topCut = rich ? 0.3 : 0.15;
  const midCut = rich ? 0.8 : 0.6;
  return r < topCut ? slots[0] : r < midCut ? slots[1] : slots[2];
}

/** 所属小区节点（自身或祖先链上的 compound；无则 null） */
function compoundAncestorOf(node: Pick<PlaceNode, "id" | "type" | "parentId">): PlaceNode | null {
  let cur: PlaceNode | undefined = PLACE_NODE_BY_ID[node.id];
  if (!cur) return node.type === "compound" ? (node as PlaceNode) : null;
  while (cur) {
    if (cur.type === "compound") return cur;
    cur = cur.parentId ? PLACE_NODE_BY_ID[cur.parentId] : undefined;
  }
  return null;
}

/** Wave 24 小区地图键 compound2_<片区>_<档次>；非小区节点 null */
export function compoundMapKeyForNode(node: Pick<PlaceNode, "id" | "type" | "parentId" | "districtId" | "name" | "level">): string | null {
  if (!COMPOUND_NODE_TYPES.has(node.type)) return null;
  const compound = compoundAncestorOf(node);
  const districtId = compound?.districtId ?? node.districtId;
  if (!districtId) return null;
  const slot = compound ? compoundMapSlotOf(compound) : "modern";
  return `compound2_${districtId}_${slot}`;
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
  factory: "factory", factory_zone: "factory", factory_place: "factory", logistics: "factory", logistics_zone: "factory", logistics_place: "factory",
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
  if (COMPOUND_NODE_TYPES.has(node.type)) {
    // Wave 24 回退链：place2 等距旧图 → place_map 正俯视旧图 → 程序底图
    const template = compoundTemplateOf(node.districtId);
    return [`place2_map_${template}`, `place_map:${template}`];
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
export function mapAssetKeysForNode(node: PlaceNode): string[] {
  if (node.level === 0) return ["map_world_satellite"];
  if (node.level === 1) return node.districtId ? [`map_district2_${node.districtId}`] : [];
  const compoundKey = compoundMapKeyForNode(node);
  if (compoundKey) return [compoundKey];
  const interior = INTERIOR_TEMPLATE[node.type];
  if (interior) return [interior];
  const old = mapAssetFallbackKeysForNode(node)[0];
  if (!old) return [];
  const template = old.replace(/^place_map:/, "").replace(/^place2_map_/, "");
  return [`place2_map_${template}`];
}

/**
 * Wave 25 建筑内视地图：小建筑/内部节点用近距离内景模板，
 * 不再套商业街街区图（超市货架/酒店大堂/图书馆阅览/仓库/体育馆/药店/便利店/餐馆/银行）。
 */
export const INTERIOR_TEMPLATE: Record<string, string> = {
  supermarket: "interior_map_supermarket",
  hotel: "interior_map_hotel", hotel_place: "interior_map_hotel",
  library: "interior_map_library", library_place: "interior_map_library",
  logistics: "interior_map_warehouse", logistics_place: "interior_map_warehouse",
  stadium: "interior_map_stadium", stadium_place: "interior_map_stadium",
  pharmacy: "interior_map_pharmacy",
  convenience_store: "interior_map_convenience", compound_shop: "interior_map_convenience",
  restaurant: "interior_map_restaurant", canteen: "interior_map_restaurant",
  bank: "interior_map_bank",
};

/** 主资产 key（Wave 21 新图 key；无映射 null） */
export function mapAssetKeyForNode(node: PlaceNode): string | null {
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
