/**
 * Wave 9 嵌套地图层级生成器（确定性，勿手改产出）。
 * 输入：world-expand.generated.ts 的 426 场景 + 下方 14 个手写场景（坐标同 content/map.ts）。
 * 产出：server/src/content/places.generated.ts
 *   - PLACE_NODES：层级树节点元组 [id,parentId,name,type,level,districtId,x,y,sceneId|null]
 *   - INTERIOR_SCENES：L3+ 新增内部场景元组 [sceneId,name,districtId,type,nodeId,areaId]
 *   - PLACE_LAYOUTS：每节点布局（地形/道路/建筑块），Wave 10 草稿与热点坐标单一数据源
 * 复现：bun server/scripts/generate-places.ts（连跑两次校验和一致）
 */
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const expandPath = join(here, "../src/content/world-expand.generated.ts");
const outPath = join(here, "../src/content/places.generated.ts");

interface BaseScene { id: string; name: string; districtId: string; type: string; x: number; y: number }
const LEGACY: BaseScene[] = [
  ["scene_oldtown_street", "站前商业街", "oldtown", "commercial_street", 0.5, 0.5],
  ["scene_oldtown_alley", "商业街后巷", "oldtown", "alley", 0.64, 0.58],
  ["scene_xingfuli_gate", "幸福里小区门口", "oldtown", "residential_gate", 0.24, 0.64],
  ["scene_xingfuli_b3_entrance", "幸福里3栋楼下", "oldtown", "residential_building", 0.18, 0.42],
  ["scene_xingfuli_b3_502", "幸福里3栋502室", "oldtown", "residence_interior", 0.14, 0.3],
  ["scene_xingfuli_trash_point", "幸福里垃圾投放点", "oldtown", "residential_corner", 0.32, 0.34],
  ["scene_oldtown_rental", "站前·合租小屋", "oldtown", "residence_interior", 0.34, 0.7],
  ["scene_univ_gate", "大学城·校门", "university", "campus_gate", 0.5, 0.86],
  ["scene_univ_road", "大学城·路边小道", "university", "campus_path", 0.5, 0.72],
  ["scene_univ_dorm_3", "大学城·3号宿舍楼", "university", "dormitory", 0.22, 0.5],
  ["scene_univ_canteen", "大学城·第一食堂", "university", "canteen", 0.72, 0.56],
  ["scene_univ_class_302", "大学城·教学楼A302教室", "university", "classroom", 0.3, 0.32],
  ["scene_univ_convenience", "大学城·便利店", "university", "convenience_store", 0.76, 0.32],
  ["scene_univ_tutor_center", "大学城·启航家教中心", "university", "office", 0.56, 0.16],
].map(([id, name, districtId, type, x, y]) => ({ id, name, districtId, type, x, y }) as BaseScene);

const expandText = readFileSync(expandPath, "utf8");
const expanded: BaseScene[] = [];
for (const m of expandText.matchAll(/\["(scene_[^"]+)","([^"]+)","([^"]+)","([^"]+)",([\d.]+),([\d.]+),[01],"[^"]+"\]/g)) {
  expanded.push({ id: m[1]!, name: m[2]!, districtId: m[3]!, type: m[4]!, x: Number(m[5]), y: Number(m[6]) });
}
if (expanded.length !== 426) throw new Error(`expanded scenes ${expanded.length} != 426`);
const baseScenes = [...LEGACY, ...expanded];

const DISTRICTS: Array<[string, string, number, number]> = [
  ["university", "大学城", 0.2, 0.22], ["anping", "安平县城", 0.8, 0.2],
  ["oldtown", "老城·站前", 0.17, 0.52], ["downtown", "市中心", 0.5, 0.5],
  ["binjiang", "滨江新区", 0.83, 0.53], ["linjiangtown", "临江镇", 0.2, 0.83],
  ["liuxi", "柳溪村", 0.82, 0.84],
];

type NodeTuple = [string, string, string, string, number, string, number, number, string | null];
const nodes: NodeTuple[] = [];
const nodeById = new Map<string, NodeTuple>();
const interior: Array<[string, string, string, string, string, string]> = [];
const sceneNode: Record<string, string> = {};
const usedSceneIds = new Set(baseScenes.map((s) => s.id));

function addNode(id: string, parentId: string, name: string, type: string, level: number,
  districtId: string, x: number, y: number, sceneId: string | null = null): string {
  if (nodeById.has(id)) return id;
  const t: NodeTuple = [id, parentId, name, type, level, districtId,
    Math.round(Math.min(0.97, Math.max(0.03, x)) * 1000) / 1000,
    Math.round(Math.min(0.97, Math.max(0.03, y)) * 1000) / 1000, sceneId];
  nodes.push(t); nodeById.set(id, t);
  return id;
}
function addInteriorScene(placeSlug: string, slug: string, name: string, districtId: string,
  type: string, nodeId: string, areaId: string): string {
  let id = `scene_${placeSlug}_${slug}`;
  if (usedSceneIds.has(id)) id = `${id}_in`;
  usedSceneIds.add(id);
  interior.push([id, name, districtId, type, nodeId, areaId]);
  sceneNode[id] = nodeId;
  return id;
}
/** 场景节点（热点指向具体场景） */
function sceneChild(parentId: string, scene: BaseScene, level: number, x = scene.x, y = scene.y): string {
  const id = `node_${scene.id}`;
  addNode(id, parentId, scene.name, scene.type, level, scene.districtId, x, y, scene.id);
  sceneNode[scene.id] = id;
  return id;
}
function interiorChild(parentId: string, placeSlug: string, slug: string, name: string,
  districtId: string, type: string, level: number, x: number, y: number, areaId: string): string {
  const nodeId = `node_scene_${placeSlug}_${slug}`;
  const sceneId = addInteriorScene(placeSlug, slug, name, districtId, type, nodeId, areaId);
  addNode(nodeId, parentId, name, type, level, districtId, x, y, sceneId);
  return nodeId;
}

addNode("place_world", "", "临江市", "world", 0, "", 0.5, 0.5);
for (const [id, name, x, y] of DISTRICTS) {
  addNode(`place_district_${id}`, "place_world", name, "district", 1, id, x, y);
}
const districtNode = (d: string) => `place_district_${d}`;

// ---------- 小区归组 ----------
function compoundKey(scene: BaseScene): string | null {
  if (!["residential_gate", "residential_building", "residential_corner", "residence_interior"].includes(scene.type)) return null;
  if (scene.id === "scene_oldtown_rental") return null;
  const name = scene.name.split("·")[0]!;
  const m = name.match(/^(.+?)(小区门口|门口|垃圾投放点|中心花园|健身角|\d+栋.*)$/);
  const raw = m ? m[1]! : name;
  return raw.replace(/小区$/, "");
}
const compounds = new Map<string, { districtId: string; label: string; scenes: BaseScene[] }>();
for (const s of baseScenes) {
  const key = compoundKey(s);
  if (!key) continue;
  const k = `${s.districtId}|${key}`;
  const g = compounds.get(k) ?? { districtId: s.districtId, label: key, scenes: [] };
  g.scenes.push(s); compounds.set(k, g);
}

const SHOP_POOL: Array<[string, string]> = [
  ["便利店", "convenience_store"], ["早餐店", "restaurant"], ["理发店", "compound_shop"],
  ["药店", "pharmacy"], ["水果店", "compound_shop"], ["五金店", "compound_shop"],
  ["快递驿站", "express_locker"], ["小超市", "supermarket"], ["奶茶店", "milk_tea"],
  ["面馆", "restaurant"], ["烘焙店", "compound_shop"], ["文具店", "compound_shop"],
  ["洗衣店", "compound_shop"], ["宠物店", "compound_shop"], ["花店", "compound_shop"],
  ["棋牌室", "compound_shop"], ["打印店", "compound_shop"], ["修车铺", "compound_shop"],
  ["菜鸟驿站", "express_locker"], ["社区食堂", "canteen"],
];

const handled = new Set<string>();
let compoundSeq = 0;
for (const g of compounds.values()) {
  compoundSeq += 1;
  const slug = `${g.districtId}_compound${compoundSeq}`;
  const placeId = `place_${slug}`;
  const gateScene = g.scenes.find((s) => s.type === "residential_gate");
  const anchor = gateScene ?? g.scenes[0]!;
  addNode(placeId, districtNode(g.districtId), `${g.label}小区`, "compound", 2, g.districtId, anchor.x, anchor.y);
  const areaId = slug;
  // L3 内部
  if (gateScene) { sceneChild(placeId, gateScene, 3, 0.5, 0.92); handled.add(gateScene.id); }
  else interiorChild(placeId, slug, "gate", `${g.label}小区门口`, g.districtId, "residential_gate", 3, 0.5, 0.92, areaId);
  interiorChild(placeId, slug, "property", `${g.label}物业服务中心`, g.districtId, "property_center", 3, 0.16, 0.78, areaId);
  interiorChild(placeId, slug, "park", `${g.label}中心花园`, g.districtId, "park", 3, 0.5, 0.52, areaId);
  interiorChild(placeId, slug, "crossing", `${g.label}小区路口`, g.districtId, "residential_corner", 3, 0.5, 0.72, areaId);
  interiorChild(placeId, slug, "locker", `${g.label}快递柜`, g.districtId, "express_locker", 3, 0.84, 0.78, areaId);
  interiorChild(placeId, slug, "parking", `${g.label}停车场`, g.districtId, "parking_lot", 3, 0.84, 0.16, areaId);
  const cornerScene = g.scenes.find((s) => s.type === "residential_corner");
  if (cornerScene) { sceneChild(placeId, cornerScene, 3, 0.16, 0.16); handled.add(cornerScene.id); }
  else interiorChild(placeId, slug, "trash", `${g.label}垃圾投放点`, g.districtId, "residential_corner", 3, 0.16, 0.16, areaId);
  // 商铺圈：有门口场景的小区全深度 20 间，其余小区 8 间（规模控制，见报告）
  const fullDepth = Boolean(gateScene);
  SHOP_POOL.slice(0, fullDepth ? 20 : 8).forEach(([shopName, shopType], i) => {
    const top = i < 10;
    const x = 0.08 + (i % 10) * 0.093;
    interiorChild(placeId, slug, `shop${i + 1}`, `${g.label}${shopName}`, g.districtId,
      shopType, 3, x, top ? 0.06 : 0.86, areaId);
  });
  // 楼栋：已有楼号 ∪ {1,2,3}
  const buildingNums = new Set<number>([1, 2, 3]);
  for (const s of g.scenes) {
    const m = s.name.match(/(\d+)栋/);
    if (m) buildingNums.add(Number(m[1]));
  }
  const existingNums = [...buildingNums].filter((n) => g.scenes.some((sc) => sc.name.includes(`${n}栋`)));
  const sortedNums = [...new Set([...existingNums, 1, 2, 3])].sort((a, b) => a - b).slice(0, 3);
  sortedNums.forEach((num, bi) => {
    const bx = 0.24 + (bi % 3) * 0.26;
    const by = bi < 3 ? 0.34 : 0.62;
    const buildingId = `place_${slug}_b${num}`;
    addNode(buildingId, placeId, `${g.label}${num}栋`, "residential_building", 4, g.districtId, bx, by);
    const entrance = g.scenes.find((s) => s.type === "residential_building" && s.name.includes(`${num}栋`));
    if (entrance) { sceneChild(buildingId, entrance, 4, 0.5, 0.92); handled.add(entrance.id); }
    else interiorChild(buildingId, slug, `b${num}_entrance`, `${g.label}${num}栋楼下`, g.districtId, "residential_building", 4, 0.5, 0.92, areaId);
    for (let floor = 1; floor <= (gateScene ? 6 : 4); floor += 1) {
      const floorId = `place_${slug}_b${num}_f${floor}`;
      addNode(floorId, buildingId, `${num}栋${floor}层`, "building_floor", 4, g.districtId, 0.5, 0.88 - floor * 0.13);
      for (let door = 1; door <= (gateScene ? 2 : 1); door += 1) {
        const room = `${floor}0${door}`;
        const existing = g.scenes.find((s) => s.type === "residence_interior" &&
          s.name.includes(`${num}栋`) && s.name.includes(`${room}室`));
        if (existing && !handled.has(existing.id)) {
          sceneChild(floorId, existing, 5, door === 1 ? 0.3 : 0.7, 0.5);
          handled.add(existing.id);
        } else {
          interiorChild(floorId, slug, `b${num}_${room}`, `${g.label}${num}栋${room}室`,
            g.districtId, "household_door", 5, door === 1 ? 0.3 : 0.7, 0.5, areaId);
        }
      }
    }
  });
  // 未挂上的组内场景（楼号超上限等）直挂小区
  for (const s of g.scenes) {
    if (!handled.has(s.id)) { sceneChild(placeId, s, 3); handled.add(s.id); }
  }
}

// ---------- 大学校园 ----------
const CAMPUS_TYPES = new Set(["campus_gate", "campus_path", "dormitory", "canteen", "classroom",
  "university_gate", "library", "stadium"]);
const campusScenes = baseScenes.filter((s) => s.districtId === "university" &&
  (CAMPUS_TYPES.has(s.type) || s.name.startsWith("大学城") || s.name.startsWith("教学楼")));
if (campusScenes.length > 0) {
  addNode("place_university_campus", districtNode("university"), "临江大学", "university", 2, "university", 0.45, 0.45);
  for (const s of campusScenes) { sceneChild("place_university_campus", s, 3); handled.add(s.id); }
  interiorChild("place_university_campus", "university_campus", "sports_field",
    "大学城·田径操场", "university", "stadium", 3, 0.82, 0.5, "university_campus");
  interiorChild("place_university_campus", "university_campus", "admin",
    "大学城·行政楼", "university", "office", 3, 0.3, 0.68, "university_campus");
}

// ---------- 医院 / 商场 / 学校 / 其他大地点 ----------
const PLACE_TYPES: Record<string, { placeType: string; internals: Array<[string, string, string]> }> = {
  hospital: { placeType: "hospital", internals: [
    ["ward", "住院部", "hospital_ward"], ["emergency", "急诊科", "hospital_emergency"],
    ["pharmacy", "药房", "pharmacy"], ["parking", "停车场", "parking_lot"]] },
  mall: { placeType: "mall", internals: [
    ["f1", "一层商铺区", "mall_floor"], ["f2", "二层商铺区", "mall_floor"],
    ["f3", "三层餐饮区", "mall_floor"], ["parking", "地下停车场", "parking_lot"]] },
  primary_school: { placeType: "school", internals: [
    ["teaching", "教学楼", "classroom"], ["field", "操场", "stadium"], ["canteen", "学校食堂", "canteen"]] },
  middle_school: { placeType: "school", internals: [
    ["teaching", "教学楼", "classroom"], ["field", "操场", "stadium"], ["canteen", "学校食堂", "canteen"]] },
  high_school: { placeType: "school", internals: [
    ["teaching", "教学楼", "classroom"], ["field", "操场", "stadium"], ["canteen", "学校食堂", "canteen"]] },
  vocational_school: { placeType: "school", internals: [
    ["training", "实训楼", "classroom"], ["field", "操场", "stadium"], ["canteen", "学校食堂", "canteen"]] },
  gov: { placeType: "gov", internals: [["hall", "办事大厅", "gov"], ["square", "门前广场", "plaza"]] },
  factory: { placeType: "factory", internals: [["workshop", "生产车间", "factory"], ["dorm", "职工宿舍", "dormitory"]] },
  logistics: { placeType: "logistics", internals: [["warehouse", "仓储区", "logistics"], ["office", "调度办公室", "office"]] },
  hotel: { placeType: "hotel", internals: [["corridor", "客房走廊", "hotel"], ["restaurant", "酒店餐厅", "restaurant"]] },
  office_lobby: { placeType: "office_building", internals: [["f8", "8层办公区", "office"], ["f16", "16层办公区", "office"]] },
  stadium: { placeType: "stadium", internals: [["field", "场内跑道", "stadium"], ["gate", "场馆入口", "plaza"]] },
  library: { placeType: "library", internals: [["reading", "阅览区", "library"], ["study", "自习区", "library"]] },
  supermarket: { placeType: "supermarket", internals: [["fresh", "生鲜区", "supermarket"], ["checkout", "收银区", "supermarket"]] },
};
for (const s of baseScenes) {
  if (handled.has(s.id)) continue;
  const spec = PLACE_TYPES[s.type];
  if (!spec) continue;
  const slug = s.id.replace(/^scene_/, "");
  const placeId = `place_${slug}`;
  const placeName = s.name.replace(/门口$/, "");
  addNode(placeId, districtNode(s.districtId), placeName, spec.placeType, 2, s.districtId, s.x, s.y);
  sceneChild(placeId, s, 3, 0.5, 0.78);
  handled.add(s.id);
  spec.internals.forEach(([suffix, label, type], i) => {
    const x = 0.22 + (i % 2) * 0.56;
    const y = 0.3 + Math.floor(i / 2) * 0.3;
    interiorChild(placeId, slug, suffix, `${placeName}·${label}`, s.districtId, type, 3, x, y, slug);
  });
}
// 其余场景直挂片区
for (const s of baseScenes) {
  if (handled.has(s.id)) continue;
  sceneChild(districtNode(s.districtId), s, 2);
  handled.add(s.id);
}
if (handled.size !== baseScenes.length) throw new Error(`handled ${handled.size}/${baseScenes.length}`);

// ---------- 布局 JSON（道路/建筑块/地形，Wave 10 草稿单一数据源） ----------
function hashOf(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i += 1) { h ^= text.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
const childrenOf = new Map<string, NodeTuple[]>();
for (const n of nodes) {
  if (!n[1]) continue;
  const list = childrenOf.get(n[1]) ?? []; list.push(n); childrenOf.set(n[1], list);
}
const TERRAIN: Record<string, string> = {
  world: "city", district: "city", compound: "residential", university: "campus",
  hospital: "medical", mall: "commercial", school: "campus", gov: "civic",
  factory: "industrial", logistics: "industrial", hotel: "commercial",
  office_building: "office", stadium: "sports", library: "civic",
  supermarket: "commercial", residential_building: "residential", building_floor: "indoor",
};
type Layout = { terrain: string; roads: number[][]; blocks: Array<[number, number, number, number, string]> };
const layouts: Record<string, Layout> = {};
for (const n of nodes) {
  const kids = childrenOf.get(n[0]) ?? [];
  if (kids.length === 0 || n[3] === "building_floor") continue;
  const h = hashOf(n[0]);
  const roads: number[][] = n[4] >= 4
    ? [[0.08, 0.5, 0.92, 0.5, 0.06]]
    : [[0, 0.5 + ((h % 21) - 10) / 100, 1, 0.5 + (((h >> 5) % 21) - 10) / 100, 0.045],
       [0.5 + (((h >> 9) % 21) - 10) / 100, 0, 0.5 + (((h >> 13) % 21) - 10) / 100, 1, 0.045]];
  const blocks: Layout["blocks"] = kids.map((k) => {
    const bw = k[4] <= 2 ? 0.16 : 0.09;
    const bh = k[4] <= 2 ? 0.12 : 0.07;
    return [Math.round((k[6] - bw / 2) * 1000) / 1000, Math.round((k[7] - bh / 2) * 1000) / 1000, bw, bh, k[3]];
  });
  layouts[n[0]] = { terrain: TERRAIN[n[3]] ?? "city", roads, blocks };
}

const payload = JSON.stringify({ nodes, interior, sceneNode, layouts });
const checksum = createHash("sha256").update(payload).digest("hex");
const byLevel = new Map<number, number>();
for (const n of nodes) byLevel.set(n[4], (byLevel.get(n[4]) ?? 0) + 1);

const out = `/**
 * Wave 9 嵌套地图层级静态配置（生成文件，勿手改）。
 * 生成器：server/scripts/generate-places.ts（bun server/scripts/generate-places.ts）
 * 节点 ${nodes.length} 个（L0=${byLevel.get(0) ?? 0} L1=${byLevel.get(1) ?? 0} L2=${byLevel.get(2) ?? 0} L3=${byLevel.get(3) ?? 0} L4=${byLevel.get(4) ?? 0} L5=${byLevel.get(5) ?? 0}）；
 * 内部场景 ${interior.length} 个；基线 440 场景全挂载、id 不变。
 * PLACE_NODES 元组：[id,parentId,name,type,level,districtId,x,y,sceneId|null]
 * INTERIOR_SCENES 元组：[sceneId,name,districtId,type,nodeId,areaId]
 * 校验和 sha256=${checksum}
 */
export type PlaceNodeTuple = readonly [id: string, parentId: string, name: string, type: string,
  level: number, districtId: string, x: number, y: number, sceneId: string | null];
export type InteriorSceneTuple = readonly [sceneId: string, name: string, districtId: string,
  type: string, nodeId: string, areaId: string];
export interface PlaceLayout {
  terrain: string;
  roads: number[][];
  blocks: Array<[number, number, number, number, string]>;
}
export const PLACES_CHECKSUM = "${checksum}";
export const PLACE_NODES: readonly PlaceNodeTuple[] = ${JSON.stringify(nodes)};
export const INTERIOR_SCENES: readonly InteriorSceneTuple[] = ${JSON.stringify(interior)};
export const PLACE_LAYOUTS: Readonly<Record<string, PlaceLayout>> = ${JSON.stringify(layouts)};
`;
writeFileSync(outPath, out);
console.log(`nodes=${nodes.length} interior=${interior.length} scenes=${Object.keys(sceneNode).length} checksum=${checksum}`);
console.log(`levels=${[...byLevel.entries()].sort().map(([k, v]) => `L${k}:${v}`).join(" ")} compounds=${compounds.size}`);
