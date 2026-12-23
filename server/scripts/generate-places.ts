/**
 * Wave 44 地点瘦身生成器（确定性，勿手改产出）。
 * 输入：world-expand.generated.ts 的 426 场景 + 下方 14 个手写场景（坐标同 content/map.ts）。
 * 产出：server/src/content/places.generated.ts
 *   - PLACE_NODES：L0 世界 → L1 片区 → L2 大地点 → L3 内部 → L4 楼层 → L5 房间（后两级只在小区栋内）
 *   - INTERIOR_SCENES：L3 新增内部场景（底商/楼栋内/住院部/校门/办公区/厂区/仓储区等）
 *   - SCENE_ALIASES：Wave 43 旧 sceneId → 瘦身后 sceneId（老存档惰性迁移，站位/住房/工作不丢）
 *   - PLACE_LAYOUTS：每节点布局（地形/道路/建筑块）
 * 瘦身口径（方案 §3 + 用户 2026-12-23 拍板）：
 *   - 小区：门口 1（南侧中央）+ 每栋楼下 1 + 每栋楼层节点 1 + 房间场景 1
 *     （栋/层/间精确地址）+ 四周底商环带固定位不随机（档次分级楼栋/底商
 *     2–5 间按档次业态）；删角落/快递柜/花园/停车/物业独立场景（物业并入门口）。
 *   - 超市/商场/酒店/图书馆/政务/体育等一律单场景；医院大厅+住院部；
 *     学校校门+校园；写字楼大堂+逐层公司；工厂门口+厂区；物流门口+仓储区；
 *     大学校门+教学区+宿舍区+食堂+图书馆+操场约 6 场景。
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
const baseById = new Map(baseScenes.map((s) => [s.id, s]));

const DISTRICTS: Array<[string, string, number, number]> = [
  ["university", "大学城", 0.2, 0.22], ["anping", "安平县城", 0.8, 0.2],
  ["oldtown", "老城·站前", 0.17, 0.52], ["downtown", "市中心", 0.5, 0.5],
  ["binjiang", "滨江新区", 0.83, 0.53], ["linjiangtown", "临江镇", 0.2, 0.83],
  ["liuxi", "柳溪村", 0.82, 0.84],
];

// ---------- 小区归组（与 Wave 9 同口径，slug 顺序不变保 id 稳定） ----------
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

type Tier = "luxury" | "modern" | "old" | "county" | "township" | "village";
/** 与 engine/rent.ts compoundTierOf 同口径（片区+名字关键词） */
function tierOf(districtId: string, compoundName: string): Tier {
  if (districtId === "liuxi") return "village";
  if (districtId === "linjiangtown") return "township";
  if (districtId === "anping") return "county";
  if (/府|湾|国际|壹号|御|澜|璟|天玺|云境|江景/.test(compoundName)) return "luxury";
  if (/新村|宿舍|家属|老|里$|弄/.test(compoundName)) return "old";
  return districtId === "downtown" || districtId === "binjiang" ? "modern" : "old";
}
const BUILDINGS_BY_TIER: Record<Tier, number> = { luxury: 3, modern: 3, old: 2, county: 2, township: 2, village: 1 };
/** 各档次楼高（层）：住户房间楼层在此范围内确定性落位；空房间只作地址文本 */
const FLOORS_BY_TIER: Record<Tier, number> = { luxury: 28, modern: 18, old: 6, county: 11, township: 6, village: 3 };
function hashOf(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i += 1) { h ^= text.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
/** 底商业态按档次（方案 §3.3）：豪华偏咖啡/烘焙/宠物/花店，老小区偏五金/修车/棋牌/小吃 */
const SHOPS_BY_TIER: Record<Tier, Array<[string, string]>> = {
  luxury: [["咖啡馆", "cafe"], ["烘焙店", "compound_shop"], ["宠物店", "compound_shop"], ["花店", "compound_shop"], ["便利店", "convenience_store"]],
  modern: [["便利店", "convenience_store"], ["早餐店", "restaurant"], ["药店", "pharmacy"], ["奶茶店", "milk_tea"]],
  old: [["五金店", "compound_shop"], ["修车铺", "compound_shop"], ["棋牌室", "compound_shop"], ["面馆", "restaurant"]],
  county: [["便利店", "convenience_store"], ["早餐店", "restaurant"], ["药店", "pharmacy"]],
  township: [["小超市", "supermarket"], ["五金店", "compound_shop"], ["面馆", "restaurant"]],
  village: [["小卖部", "convenience_store"], ["农资店", "compound_shop"]],
};
/** 底商环带槽位：西/东/西南/东南/西北（门口南侧中央、楼栋北侧成排，底商沿东西南三边） */
const SHOP_SLOTS: Array<[number, number]> = [[0.08, 0.55], [0.92, 0.55], [0.2, 0.9], [0.8, 0.9], [0.08, 0.28]];

interface CompoundPlan {
  slug: string; placeId: string; districtId: string; label: string; tier: Tier;
  gateSceneId: string; gateIsBase: boolean;
  buildings: number[];
  entranceSceneId: Map<number, string>; entranceIsBase: Map<number, boolean>;
  /** 每栋一间住户房间场景（NPC 住处精确到栋/层/间；Wave45 名单落位后按住户增减） */
  roomSceneId: Map<number, string>; roomIsBase: Map<number, boolean>;
  roomFloor: Map<number, number>; roomName: Map<number, string>;
  shopSceneIds: string[];
}
const compoundPlans: CompoundPlan[] = [];
const compoundPlanBySlug = new Map<string, CompoundPlan>();
{
  let seq = 0;
  for (const g of compounds.values()) {
    seq += 1;
    const slug = `${g.districtId}_compound${seq}`;
    const tier = tierOf(g.districtId, `${g.label}小区`);
    const gateScene = g.scenes.find((s) => s.type === "residential_gate");
    // 楼栋：优先保留已有住处/楼下场景的楼号，再补 1、2、3…，按档次截断
    const residenceNums = g.scenes.filter((s) => s.type === "residence_interior")
      .map((s) => Number(s.name.match(/(\d+)栋/)?.[1] ?? 0)).filter((n) => n > 0);
    const entranceNums = g.scenes.filter((s) => s.type === "residential_building")
      .map((s) => Number(s.name.match(/(\d+)栋/)?.[1] ?? 0)).filter((n) => n > 0);
    const wanted = [...new Set([...residenceNums, ...entranceNums])];
    const buildings: number[] = [];
    for (const n of wanted) if (buildings.length < BUILDINGS_BY_TIER[tier]) buildings.push(n);
    for (let n = 1; buildings.length < BUILDINGS_BY_TIER[tier]; n += 1) {
      if (!buildings.includes(n)) buildings.push(n);
    }
    buildings.sort((a, b) => a - b);
    const entranceSceneId = new Map<number, string>();
    const entranceIsBase = new Map<number, boolean>();
    const roomSceneId = new Map<number, string>();
    const roomIsBase = new Map<number, boolean>();
    const roomFloor = new Map<number, number>();
    const roomName = new Map<number, string>();
    for (const num of buildings) {
      const entrance = g.scenes.find((s) => s.type === "residential_building" && Number(s.name.match(/(\d+)栋/)?.[1] ?? 0) === num);
      entranceSceneId.set(num, entrance?.id ?? `scene_${slug}_b${num}_entrance`);
      entranceIsBase.set(num, Boolean(entrance));
      const residence = g.scenes.find((s) => s.type === "residence_interior" && Number(s.name.match(/(\d+)栋/)?.[1] ?? 0) === num);
      if (residence) {
        const roomNo = residence.name.match(/(\d+)室/)?.[1] ?? "101";
        roomSceneId.set(num, residence.id);
        roomIsBase.set(num, true);
        roomFloor.set(num, Math.max(1, Math.floor(Number(roomNo) / 100)));
        roomName.set(num, residence.name);
      } else {
        const h = hashOf(`${slug}_b${num}`);
        const floor = 1 + (h % FLOORS_BY_TIER[tier]);
        const unit = 1 + (Math.floor(h / 97) % 2);
        const roomNo = `${floor}0${unit}`;
        roomSceneId.set(num, `scene_${slug}_b${num}_${roomNo}`);
        roomIsBase.set(num, false);
        roomFloor.set(num, floor);
        roomName.set(num, `${g.label}${num}栋${roomNo}室`);
      }
    }
    const plan: CompoundPlan = {
      slug, placeId: `place_${slug}`, districtId: g.districtId, label: g.label, tier,
      gateSceneId: gateScene?.id ?? `scene_${slug}_gate`, gateIsBase: Boolean(gateScene),
      buildings, entranceSceneId, entranceIsBase, roomSceneId, roomIsBase, roomFloor, roomName,
      shopSceneIds: SHOPS_BY_TIER[tier].map((_, i) => `scene_${slug}_shop${i + 1}`),
    };
    compoundPlans.push(plan);
    compoundPlanBySlug.set(slug, plan);
  }
}
const compoundPlanOfScene = new Map<string, CompoundPlan>();
{
  let seq = 0;
  for (const g of compounds.values()) {
    seq += 1;
    const plan = compoundPlans[seq - 1]!;
    for (const s of g.scenes) compoundPlanOfScene.set(s.id, plan);
  }
}

// ---------- 大学约 6 场景 ----------
const UNIVERSITY_SCENES: Array<[sceneId: string, nodeName: string, x: number, y: number]> = [
  ["scene_univ_gate", "临江大学·校门", 0.5, 0.9],
  ["scene_univ_class_302", "临江大学·教学区", 0.32, 0.3],
  ["scene_univ_dorm_3", "临江大学·宿舍区", 0.18, 0.58],
  ["scene_univ_canteen", "临江大学·食堂", 0.72, 0.58],
  ["scene_university_library", "临江大学·图书馆", 0.68, 0.28],
  ["scene_university_gymnasium", "临江大学·操场", 0.86, 0.82],
];
const UNIVERSITY_ALIASES: Record<string, string> = {
  scene_univ_road: "scene_univ_gate",
  scene_university_north_gate: "scene_univ_gate",
  scene_university_hupan_campus_path: "scene_univ_gate",
  scene_university_zhixing_campus_path: "scene_univ_gate",
  scene_university_dorm_5: "scene_univ_dorm_3",
  scene_university_hupan_dormitory: "scene_univ_dorm_3",
  scene_university_second_canteen: "scene_univ_canteen",
  scene_university_class_b203: "scene_univ_class_302",
  scene_university_dongyuan_classroom_2: "scene_univ_class_302",
};

// ---------- 两场景容器（L2 容器 + 2 个 L3 场景） ----------
interface ContainerSpec {
  placeType: string;
  /** [后缀, 场景名后缀, 类型, x, y]；后缀 "" 表示本体场景即第一场景 */
  first: [string, string, string, number, number];
  second: [string, string, string, number, number];
}
const CONTAINERS: Record<string, ContainerSpec> = {
  hospital: { placeType: "hospital",
    first: ["", "大厅", "hospital", 0.5, 0.78], second: ["ward", "住院部", "hospital_ward", 0.5, 0.32] },
  primary_school: { placeType: "school",
    first: ["gate", "校门", "school_gate", 0.5, 0.9], second: ["", "校园", "primary_school", 0.5, 0.4] },
  middle_school: { placeType: "school",
    first: ["gate", "校门", "school_gate", 0.5, 0.9], second: ["", "校园", "middle_school", 0.5, 0.4] },
  high_school: { placeType: "school",
    first: ["gate", "校门", "school_gate", 0.5, 0.9], second: ["", "校园", "high_school", 0.5, 0.4] },
  vocational_school: { placeType: "school",
    first: ["gate", "校门", "school_gate", 0.5, 0.9], second: ["", "校园", "vocational_school", 0.5, 0.4] },
  office_lobby: { placeType: "office_building",
    first: ["", "大堂", "office_lobby", 0.5, 0.78], second: ["f8", "办公区", "office", 0.5, 0.32] }, // second 不用：写字楼逐层公司，见下方特例
  factory: { placeType: "factory",
    first: ["", "门口", "factory", 0.5, 0.9], second: ["workshop", "厂区", "factory_zone", 0.5, 0.4] },
  logistics: { placeType: "logistics",
    first: ["", "门口", "logistics", 0.5, 0.9], second: ["warehouse", "仓储区", "logistics_zone", 0.5, 0.4] },
};

// ---------- 新树构建 ----------
type NodeTuple = [string, string, string, string, number, string, number, number, string | null];
const nodes: NodeTuple[] = [];
const nodeById = new Map<string, NodeTuple>();
const interior: Array<[string, string, string, string, string, string]> = [];
const survivingScenes = new Set<string>();

function addNode(id: string, parentId: string, name: string, type: string, level: number,
  districtId: string, x: number, y: number, sceneId: string | null = null): string {
  if (nodeById.has(id)) throw new Error(`duplicate node ${id} existing=${JSON.stringify(nodeById.get(id))} new=${JSON.stringify([parentId,name,type,level,sceneId])}`);
  const t: NodeTuple = [id, parentId, name, type, level, districtId,
    Math.round(Math.min(0.97, Math.max(0.03, x)) * 1000) / 1000,
    Math.round(Math.min(0.97, Math.max(0.03, y)) * 1000) / 1000, sceneId];
  nodes.push(t); nodeById.set(id, t);
  if (sceneId) {
    if (survivingScenes.has(sceneId)) throw new Error(`scene mounted twice ${sceneId}`);
    survivingScenes.add(sceneId);
  }
  return id;
}
function addInterior(sceneId: string, name: string, districtId: string, type: string, nodeId: string, areaId: string): void {
  interior.push([sceneId, name, districtId, type, nodeId, areaId]);
}
const districtNode = (d: string) => `place_district_${d}`;

addNode("place_world", "", "临江市", "world", 0, "", 0.5, 0.5);
for (const [id, name, x, y] of DISTRICTS) addNode(districtNode(id), "place_world", name, "district", 1, id, x, y);

const handled = new Set<string>();
// 小区：门口（南）+ 楼栋北排（楼下→楼层→住户房间）+ 底商环带
for (const plan of compoundPlans) {
  const g = [...compounds.values()][compoundPlans.indexOf(plan)]!;
  const anchor = g.scenes.find((s) => s.type === "residential_gate") ?? g.scenes[0]!;
  addNode(plan.placeId, districtNode(plan.districtId), `${plan.label}小区`, "compound", 2, plan.districtId, anchor.x, anchor.y);
  const gateNodeId = plan.gateIsBase ? `node_${plan.gateSceneId}` : `node_scene_${plan.slug}_gate`;
  addNode(gateNodeId, plan.placeId, `${plan.label}小区门口`, "residential_gate", 3, plan.districtId, 0.5, 0.92, plan.gateSceneId);
  if (!plan.gateIsBase) addInterior(plan.gateSceneId, `${plan.label}小区门口`, plan.districtId, "residential_gate", gateNodeId, plan.slug);
  else handled.add(plan.gateSceneId);
  plan.buildings.forEach((num, bi) => {
    const bx = plan.buildings.length === 1 ? 0.5 : 0.26 + bi * (0.48 / (plan.buildings.length - 1));
    const entranceId = plan.entranceSceneId.get(num)!;
    const entranceNodeId = plan.entranceIsBase.get(num) ? `node_${entranceId}` : `node_scene_${plan.slug}_b${num}_entrance`;
    addNode(entranceNodeId, plan.placeId, `${plan.label}${num}栋楼下`, "residential_building", 3, plan.districtId, bx, 0.4, entranceId);
    if (!plan.entranceIsBase.get(num)) addInterior(entranceId, `${plan.label}${num}栋楼下`, plan.districtId, "residential_building", entranceNodeId, plan.slug);
    else handled.add(entranceId);
    const floor = plan.roomFloor.get(num)!;
    const floorNodeId = `place_${plan.slug}_b${num}_f${floor}`;
    addNode(floorNodeId, entranceNodeId, `${plan.label}${num}栋${floor}层`, "building_floor", 4, plan.districtId, 0.5, 0.5);
    const roomId = plan.roomSceneId.get(num)!;
    const roomNodeId = `node_${roomId}`;
    addNode(roomNodeId, floorNodeId, plan.roomName.get(num)!, "residence_interior", 5, plan.districtId, 0.5, 0.5, roomId);
    if (!plan.roomIsBase.get(num)) addInterior(roomId, plan.roomName.get(num)!, plan.districtId, "residence_interior", roomNodeId, plan.slug);
    else handled.add(roomId);
  });
  SHOPS_BY_TIER[plan.tier].forEach(([shopName, shopType], i) => {
    const sceneId = plan.shopSceneIds[i]!;
    const nodeId = `node_scene_${plan.slug}_shop${i + 1}`;
    const [sx, sy] = SHOP_SLOTS[i]!;
    addNode(nodeId, plan.placeId, `${plan.label}${shopName}`, shopType, 3, plan.districtId, sx, sy, sceneId);
    addInterior(sceneId, `${plan.label}${shopName}`, plan.districtId, shopType, nodeId, plan.slug);
  });
}
// 大学 6 场景
addNode("place_university_campus", districtNode("university"), "临江大学", "university", 2, "university", 0.45, 0.45);
for (const [sceneId, nodeName, x, y] of UNIVERSITY_SCENES) {
  const s = baseById.get(sceneId)!;
  addNode(`node_${sceneId}`, "place_university_campus", nodeName, s.type, 3, "university", x, y, sceneId);
  handled.add(sceneId);
}
// 写字楼逐层公司：每层一家，上班 NPC 精确到公司/楼层
const COMPANY_POOL = ["云启科技", "恒信贸易", "明州设计", "安途咨询", "江澜传媒", "瑞丰会计",
  "青禾教育", "蓝桥软件", "金石地产经纪", "远航外贸", "橙子电商", "白鹭广告",
  "天工建筑设计", "汇通金融服务", "星野文创", "柏年律师事务所"];
const officeTopScene = new Map<string, string>();
// 两场景容器 + 单场景直挂片区
for (const s of baseScenes) {
  if (handled.has(s.id) || compoundPlanOfScene.has(s.id) || UNIVERSITY_ALIASES[s.id]) continue;
  const spec = CONTAINERS[s.type];
  if (!spec) {
    addNode(`node_${s.id}`, districtNode(s.districtId), s.name, s.type, 2, s.districtId, s.x, s.y, s.id);
    handled.add(s.id);
    continue;
  }
  const slug = s.id.replace(/^scene_/, "");
  const placeId = `place_${slug}`;
  const placeName = s.name.replace(/门口$/, "");
  addNode(placeId, districtNode(s.districtId), placeName, spec.placeType, 2, s.districtId, s.x, s.y);
  if (s.type === "office_lobby") {
    addNode(`node_${s.id}`, placeId, `${placeName}·大堂`, "office_lobby", 3, s.districtId, 0.5, 0.85, s.id);
    const companyFloors = s.districtId === "anping" ? 4 : 6;
    const offset = hashOf(slug) % COMPANY_POOL.length;
    for (let i = 0; i < companyFloors; i += 1) {
      const floor = i + 2;
      const company = COMPANY_POOL[(offset + i) % COMPANY_POOL.length]!;
      const sceneId = `scene_${slug}_f${floor}`;
      const nodeId = `node_scene_${slug}_f${floor}`;
      const name = `${placeName}·${floor}层 ${company}`;
      addNode(nodeId, placeId, name, "office", 3, s.districtId, 0.5, 0.72 - i * (0.6 / Math.max(1, companyFloors - 1)), sceneId);
      addInterior(sceneId, name, s.districtId, "office", nodeId, slug);
      officeTopScene.set(slug, sceneId);
    }
    handled.add(s.id);
    continue;
  }
  for (const [suffix, label, type, x, y] of [spec.first, spec.second]) {
    if (suffix === "") {
      addNode(`node_${s.id}`, placeId, `${placeName}·${label}`, type, 3, s.districtId, x, y, s.id);
    } else {
      const sceneId = `scene_${slug}_${suffix}`;
      const nodeId = `node_scene_${slug}_${suffix}`;
      addNode(nodeId, placeId, `${placeName}·${label}`, type, 3, s.districtId, x, y, sceneId);
      addInterior(sceneId, `${placeName}·${label}`, s.districtId, type, nodeId, slug);
    }
  }
  handled.add(s.id);
}

// ---------- 旧 sceneId 别名（Wave 43 全量枚举 → 新场景） ----------
const aliases: Record<string, string> = {};
function alias(oldId: string, target: string): void {
  if (oldId === target) return;
  if (aliases[oldId] && aliases[oldId] !== target) throw new Error(`alias conflict ${oldId}`);
  aliases[oldId] = target;
}
// 被删基线场景
for (const s of baseScenes) {
  if (survivingScenes.has(s.id)) continue;
  if (UNIVERSITY_ALIASES[s.id]) { alias(s.id, UNIVERSITY_ALIASES[s.id]!); continue; }
  const plan = compoundPlanOfScene.get(s.id);
  if (!plan) throw new Error(`base scene deleted without alias rule: ${s.id} ${s.name} ${s.type}`);
  const num = Number(s.name.match(/(\d+)栋/)?.[1] ?? 0);
  if (s.type === "residential_corner") alias(s.id, plan.gateSceneId);
  else if (s.type === "residential_building") {
    alias(s.id, plan.entranceSceneId.get(num) ?? plan.entranceSceneId.get(plan.buildings[0]!)!);
  } else if (s.type === "residence_interior") {
    alias(s.id, plan.roomSceneId.get(num) ?? plan.roomSceneId.get(plan.buildings[0]!)!);
  } else throw new Error(`compound base scene deleted without alias rule: ${s.id}`);
}
// Wave 9 旧内部场景枚举（复刻旧生成顺序与 id 碰撞口径，只为别名完整性）
{
  const used = new Set(baseScenes.map((s) => s.id));
  const legacyHandled = new Set<string>();
  const legacyInterior = (placeSlug: string, slug: string, target: string) => {
    let id = `scene_${placeSlug}_${slug}`;
    if (used.has(id)) id = `${id}_in`;
    used.add(id);
    alias(id, target);
  };
  let seq = 0;
  for (const g of compounds.values()) {
    seq += 1;
    const plan = compoundPlans[seq - 1]!;
    const slug = plan.slug;
    const gateScene = g.scenes.find((s) => s.type === "residential_gate");
    if (gateScene) legacyHandled.add(gateScene.id);
    else legacyInterior(slug, "gate", plan.gateSceneId);
    for (const suffix of ["property", "park", "crossing", "locker", "parking"]) {
      legacyInterior(slug, suffix, plan.gateSceneId);
    }
    const cornerScene = g.scenes.find((s) => s.type === "residential_corner");
    if (cornerScene) legacyHandled.add(cornerScene.id);
    else legacyInterior(slug, "trash", plan.gateSceneId);
    const shopCount = gateScene ? 20 : 8;
    for (let i = 1; i <= shopCount; i += 1) {
      legacyInterior(slug, `shop${i}`, plan.shopSceneIds[Math.min(i, plan.shopSceneIds.length) - 1]!);
    }
    const buildingNums = new Set<number>([1, 2, 3]);
    for (const s of g.scenes) {
      const m = s.name.match(/(\d+)栋/);
      if (m) buildingNums.add(Number(m[1]));
    }
    const existingNums = [...buildingNums].filter((n) => g.scenes.some((sc) => sc.name.includes(`${n}栋`)));
    const sortedNums = [...new Set([...existingNums, 1, 2, 3])].sort((a, b) => a - b).slice(0, 3);
    for (const num of sortedNums) {
      const entrance = g.scenes.find((s) => s.type === "residential_building" && Number(s.name.match(/(\d+)栋/)?.[1] ?? 0) === num);
      if (entrance) legacyHandled.add(entrance.id);
      else legacyInterior(slug, `b${num}_entrance`,
        plan.entranceSceneId.get(num) ?? plan.entranceSceneId.get(plan.buildings[0]!)!);
      for (let floor = 1; floor <= (gateScene ? 6 : 4); floor += 1) {
        for (let door = 1; door <= (gateScene ? 2 : 1); door += 1) {
          const room = `${floor}0${door}`;
          const existing = g.scenes.find((s) => s.type === "residence_interior" &&
            Number(s.name.match(/(\d+)栋/)?.[1] ?? 0) === num && s.name.includes(`${room}室`));
          if (existing && !legacyHandled.has(existing.id)) legacyHandled.add(existing.id);
          else legacyInterior(slug, `b${num}_${room}`,
            plan.roomSceneId.get(num) ?? plan.roomSceneId.get(plan.buildings[0]!)!);
        }
      }
    }
    for (const s of g.scenes) legacyHandled.add(s.id);
  }
  // 大学旧内部
  const CAMPUS_TYPES = new Set(["campus_gate", "campus_path", "dormitory", "canteen", "classroom",
    "university_gate", "library", "stadium"]);
  for (const s of baseScenes) {
    if (s.districtId === "university" &&
      (CAMPUS_TYPES.has(s.type) || s.name.startsWith("大学城") || s.name.startsWith("教学楼"))) {
      legacyHandled.add(s.id);
    }
  }
  legacyInterior("university_campus", "sports_field", "scene_university_gymnasium");
  legacyInterior("university_campus", "admin", "scene_univ_class_302");
  // 旧容器内部
  const OLD_INTERNALS: Record<string, Array<[string, string]>> = {
    // [后缀, 别名目标：self=本体 / second=第二场景]
    hospital: [["ward", "second"], ["emergency", "self"], ["pharmacy", "self"], ["parking", "self"]],
    mall: [["f1", "self"], ["f2", "self"], ["f3", "self"], ["parking", "self"]],
    primary_school: [["teaching", "self"], ["field", "self"], ["canteen", "self"]],
    middle_school: [["teaching", "self"], ["field", "self"], ["canteen", "self"]],
    high_school: [["teaching", "self"], ["field", "self"], ["canteen", "self"]],
    vocational_school: [["training", "self"], ["field", "self"], ["canteen", "self"]],
    gov: [["hall", "self"], ["square", "self"]],
    factory: [["workshop", "second"], ["dorm", "second"]],
    logistics: [["warehouse", "second"], ["office", "second"]],
    hotel: [["corridor", "self"], ["restaurant", "self"]],
    office_lobby: [["f8", "second"], ["f16", "second"]],
    stadium: [["field", "self"], ["gate", "self"]],
    library: [["reading", "self"], ["study", "self"]],
    supermarket: [["fresh", "self"], ["checkout", "self"]],
  };
  for (const s of baseScenes) {
    if (legacyHandled.has(s.id)) continue;
    const internals = OLD_INTERNALS[s.type];
    if (!internals) continue;
    const slug = s.id.replace(/^scene_/, "");
    const spec = CONTAINERS[s.type];
    const secondId = s.type === "office_lobby" ? officeTopScene.get(slug)!
      : spec ? (spec.second[0] === "" ? s.id : `scene_${slug}_${spec.second[0]}`) : s.id;
    for (const [suffix, target] of internals) {
      legacyInterior(slug, suffix, target === "second" ? secondId : s.id);
    }
    legacyHandled.add(s.id);
  }
}
// 别名校验：目标必须存活、源不得存活
for (const [oldId, target] of Object.entries(aliases)) {
  if (!survivingScenes.has(target)) throw new Error(`alias target not surviving: ${oldId} -> ${target}`);
  if (survivingScenes.has(oldId)) throw new Error(`alias source still surviving: ${oldId}`);
}
for (const s of baseScenes) {
  if (!survivingScenes.has(s.id) && !aliases[s.id]) throw new Error(`base scene lost: ${s.id}`);
}

// ---------- 布局 JSON ----------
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
  hospital: "medical", school: "campus", office_building: "office",
  factory: "industrial", logistics: "industrial",
};
type Layout = { terrain: string; roads: number[][]; blocks: Array<[number, number, number, number, string]> };
const layouts: Record<string, Layout> = {};
for (const n of nodes) {
  const kids = childrenOf.get(n[0]) ?? [];
  if (kids.length === 0) continue;
  const h = hashOf(n[0]);
  const roads: number[][] = n[3] === "compound"
    // 小区：南门主路北上 + 东西环带路（与底商环带/楼栋北排语义一致）
    ? [[0.5, 1, 0.5, 0.34, 0.05], [0.08, 0.55, 0.92, 0.55, 0.04], [0.08, 0.9, 0.92, 0.9, 0.04]]
    : [[0, 0.5 + ((h % 21) - 10) / 100, 1, 0.5 + (((h >> 5) % 21) - 10) / 100, 0.045],
       [0.5 + (((h >> 9) % 21) - 10) / 100, 0, 0.5 + (((h >> 13) % 21) - 10) / 100, 1, 0.045]];
  const blocks: Layout["blocks"] = kids.map((k) => {
    const bw = k[4] <= 2 ? 0.16 : 0.09;
    const bh = k[4] <= 2 ? 0.12 : 0.07;
    return [Math.round((k[6] - bw / 2) * 1000) / 1000, Math.round((k[7] - bh / 2) * 1000) / 1000, bw, bh, k[3]];
  });
  layouts[n[0]] = { terrain: TERRAIN[n[3]] ?? "city", roads, blocks };
}

const sortedAliases = Object.fromEntries(Object.entries(aliases).sort(([a], [b]) => a.localeCompare(b)));
const payload = JSON.stringify({ nodes, interior, aliases: sortedAliases, layouts });
const checksum = createHash("sha256").update(payload).digest("hex");
const byLevel = new Map<number, number>();
for (const n of nodes) byLevel.set(n[4], (byLevel.get(n[4]) ?? 0) + 1);

const out = `/**
 * Wave 44 地点瘦身静态配置（生成文件，勿手改）。
 * 生成器：server/scripts/generate-places.ts（bun server/scripts/generate-places.ts）
 * 节点 ${nodes.length} 个（L0=${byLevel.get(0) ?? 0} L1=${byLevel.get(1) ?? 0} L2=${byLevel.get(2) ?? 0} L3=${byLevel.get(3) ?? 0}）；
 * 可站立场景 ${survivingScenes.size} 个（内部场景 ${interior.length} 个）；旧 sceneId 别名 ${Object.keys(sortedAliases).length} 条。
 * PLACE_NODES 元组：[id,parentId,name,type,level,districtId,x,y,sceneId|null]
 * INTERIOR_SCENES 元组：[sceneId,name,districtId,type,nodeId,areaId]
 * SCENE_ALIASES：Wave 43 旧 sceneId → 瘦身后 sceneId（老存档惰性迁移）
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
export const SCENE_ALIASES: Readonly<Record<string, string>> = ${JSON.stringify(sortedAliases)};
export const PLACE_LAYOUTS: Readonly<Record<string, PlaceLayout>> = ${JSON.stringify(layouts)};
`;
writeFileSync(outPath, out);
console.log(`nodes=${nodes.length} scenes=${survivingScenes.size} interior=${interior.length} aliases=${Object.keys(sortedAliases).length} checksum=${checksum}`);
console.log(`levels=${[...byLevel.entries()].sort().map(([k, v]) => `L${k}:${v}`).join(" ")} compounds=${compounds.size}`);
