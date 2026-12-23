/**
 * Wave 45 固定 NPC 名单生成器（确定性种子 wave45-roster-v1，勿手改产出）。
 * 产出：server/src/content/npc-roster.generated.ts（6,000 人配置表 + checksum）
 * 口径：方案 §14（重点约1,800/核心240手写/普通约4,200）+ §13 真实周轨迹人气
 * + 关系网（家庭户/闺蜜/兄弟/朋友/恋人/同事/同学/邻居/棋友/球友，轨迹联动）
 * + 场景全覆盖（冷门地点周内轮换有人，覆盖审计+补位）。
 * 复现：bun server/scripts/generate-npc-roster.ts（连跑两次 checksum 一致）
 */
import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { SCENES } from "../src/content/world.ts";
import { PLACE_NODE_BY_ID, placeChildren } from "../src/content/places.ts";
import { CORE_NPCS, type Archetype, type CoreNpcDef, type HouseholdKind } from "../src/content/npc-core.ts";
import { NAME_POOLS } from "../src/content/names.generated.ts";
import { Rng, checksumOf, mix32 } from "../src/engine/rng.ts";

const SEED = "wave45-roster-v1";
const rng = new Rng(mix32(SEED, "main"));
const here = dirname(fileURLToPath(import.meta.url));
const outPath = join(here, "../src/content/npc-roster.generated.ts");

export const DISTRICTS = ["downtown", "binjiang", "oldtown", "university", "anping", "linjiangtown", "liuxi"] as const;
type DistrictId = (typeof DISTRICTS)[number];
// 重点口径（2026-12-23 变更）：只有 18-30 岁女性容貌>69 为重点；数量参数化，
// 定版 525（175x3）：18-30 女性约700-750人，重点占其约70-75%。
const KEY_TARGET = 525;
const KEY_AGE_MIN = 18;
const KEY_AGE_MAX = 30;
const DISTRICT_QUOTA: Record<DistrictId, number> = {
  downtown: 1350, binjiang: 1300, oldtown: 650, university: 350,
  anping: 975, linjiangtown: 825, liuxi: 550,
};
const ARCHETYPES: Archetype[] = ["office", "student", "service", "retiree", "freelancer", "night", "child"];
const RELATIONS = ["spouse", "parent", "child", "sibling", "roommate", "lover", "bestie", "brother", "friend", "colleague", "classmate", "neighbor", "chess", "ball"] as const;
type RelationKind = (typeof RELATIONS)[number];
const INVERSE: Record<RelationKind, RelationKind> = {
  spouse: "spouse", parent: "child", child: "parent", sibling: "sibling", roommate: "roommate",
  lover: "lover", bestie: "bestie", brother: "brother", friend: "friend", colleague: "colleague",
  classmate: "classmate", neighbor: "neighbor", chess: "chess", ball: "ball",
};

// ---------------------------------------------------------------------------
// 场景盘点
// ---------------------------------------------------------------------------

interface Building {
  compoundName: string;
  label: string; // 幸福里3栋
  downstairsSceneId: string;
  roomSceneId: string;
  roomUnit: string; // 502
  gateSceneId: string;
  districtId: DistrictId;
}

const scenesByDistrictType = new Map<string, string[]>();
for (const scene of Object.values(SCENES)) {
  const key = `${scene.districtId}|${scene.type}`;
  const list = scenesByDistrictType.get(key) ?? [];
  list.push(scene.id);
  scenesByDistrictType.set(key, list);
}
for (const list of scenesByDistrictType.values()) list.sort();
const scenesOf = (districtId: string, type: string): string[] =>
  scenesByDistrictType.get(`${districtId}|${type}`) ?? [];

const buildingsByDistrict = new Map<DistrictId, Building[]>();
const compoundShopsByDistrict = new Map<DistrictId, string[]>();
for (const node of Object.values(PLACE_NODE_BY_ID)) {
  if (node.type !== "compound") continue;
  const districtId = node.districtId as DistrictId;
  const kids = placeChildren(node.id);
  const gate = kids.find((k) => k.type === "residential_gate");
  if (!gate?.sceneId) continue;
  for (const kid of kids) {
    if (kid.type === "residential_building" && kid.sceneId) {
      const floor = placeChildren(kid.id)[0];
      const room = floor ? placeChildren(floor.id)[0] : undefined;
      if (!room?.sceneId) continue;
      const label = kid.name.replace(/楼下$/, "");
      const unit = room.name.replace(label, "").replace(/室$/, "");
      const list = buildingsByDistrict.get(districtId) ?? [];
      list.push({
        compoundName: node.name, label,
        downstairsSceneId: kid.sceneId, roomSceneId: room.sceneId, roomUnit: unit,
        gateSceneId: gate.sceneId, districtId,
      });
      buildingsByDistrict.set(districtId, list);
    } else if (kid.sceneId && kid.type !== "residential_gate") {
      const list = compoundShopsByDistrict.get(districtId) ?? [];
      list.push(kid.sceneId);
      compoundShopsByDistrict.set(districtId, list);
    }
  }
}
// 林晓雨所在楼栋（幸福里3栋）单独标记
const XINGFULI_B3 = (buildingsByDistrict.get("oldtown") ?? []).find((b) => b.roomSceneId === "scene_xingfuli_b3_502")!;

// ---------------------------------------------------------------------------
// 草稿
// ---------------------------------------------------------------------------

interface Segment { from: number; to: number; sceneId: string; activity: string; priv: boolean }

interface Draft {
  idx: number;
  id: string;
  name: string;
  gender: "f" | "m";
  age: number;
  districtId: DistrictId;
  archetype: Archetype;
  title: string;
  core?: CoreNpcDef;
  householdId: number;
  householdKind: HouseholdKind;
  building: Building | null; // university dorm 时为 null
  homeSceneId: string;
  homeAddress: string;
  homeExact: boolean;
  workSceneId: string | null;
  workLabel: string;
  workKind: string; // 期望工作场景类型
  shift: "day" | "early" | "late" | "night" | "flex";
  hangouts: string[];
  relations: Array<{ other: number; kind: RelationKind }>;
  days: Segment[][]; // 7 天平铺
  appearance: number;
  tier: "core" | "key" | "coreCommon" | "common";
  personality: string;
  background: string;
  birthday: string;
  giftPref: string;
  evening: "home" | "out" | "social" | "sport" | "study";
  schoolSceneId: string | null;
  cohort: string;
}

const drafts: Draft[] = [];
let householdSeq = 0;
const usedNames = new Set<string>(CORE_NPCS.map((c) => c.name));

function eraOf(age: number): string {
  const birth = 2026 - age;
  if (birth < 1960) return "50";
  if (birth < 1970) return "60";
  if (birth < 1980) return "70";
  if (birth < 1990) return "80";
  if (birth < 2000) return "90";
  if (birth < 2010) return "00";
  return "10";
}

function drawName(gender: "f" | "m", age: number): string {
  const pool = NAME_POOLS[`${eraOf(age)}_${gender}`] ?? NAME_POOLS[`通用_${gender}`]!;
  for (let attempt = 0; attempt < 200; attempt += 1) {
    const name = pool[Math.floor(rng.next() * pool.length)]!;
    if (!usedNames.has(name)) {
      usedNames.add(name);
      return name;
    }
  }
  const fallback = NAME_POOLS[`通用_${gender}`]!;
  for (const name of fallback) {
    if (!usedNames.has(name)) {
      usedNames.add(name);
      return name;
    }
  }
  throw new Error("姓名池耗尽");
}

const pick = <T,>(list: readonly T[]): T => list[Math.floor(rng.next() * list.length)]!;
const chance = (p: number): boolean => rng.next() < p;
const int = (min: number, max: number): number => min + Math.floor(rng.next() * (max - min + 1));
function weightedPick<T>(entries: Array<[T, number]>): T {
  let total = 0;
  for (const [, w] of entries) total += w;
  let roll = rng.next() * total;
  for (const [value, w] of entries) {
    roll -= w;
    if (roll <= 0) return value;
  }
  return entries[entries.length - 1]![0];
}
function shuffled<T>(list: T[]): T[] {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng.next() * (i + 1));
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}

function addRelation(a: Draft, b: Draft, kind: RelationKind): void {
  if (a.idx === b.idx) return;
  if (!a.relations.some((r) => r.other === b.idx && r.kind === kind)) {
    a.relations.push({ other: b.idx, kind });
  }
  const inv = INVERSE[kind];
  if (!b.relations.some((r) => r.other === a.idx && r.kind === inv)) {
    b.relations.push({ other: a.idx, kind: inv });
  }
}
const hasRelation = (a: Draft, b: Draft): boolean => a.relations.some((r) => r.other === b.idx);

function newDraft(partial: Partial<Draft> & Pick<Draft, "name" | "gender" | "age" | "districtId" | "archetype">): Draft {
  const draft: Draft = {
    idx: drafts.length,
    id: "",
    title: "",
    householdId: -1,
    householdKind: "single",
    building: null,
    homeSceneId: "",
    homeAddress: "",
    homeExact: false,
    workSceneId: null,
    workLabel: "",
    workKind: "home",
    shift: "day",
    hangouts: [],
    relations: [],
    days: Array.from({ length: 7 }, () => []),
    appearance: 0,
    tier: "common",
    personality: "",
    background: "",
    birthday: "",
    giftPref: "",
    evening: "home",
    schoolSceneId: null,
    cohort: "",
    ...partial,
  };
  drafts.push(draft);
  return draft;
}

// ---------------------------------------------------------------------------
// 片区风格：原型占比 / 职业标题 / 家庭户构成
// ---------------------------------------------------------------------------

const ARCHETYPE_MIX: Record<DistrictId, Array<[Archetype, number]>> = {
  downtown: [["office", 36], ["service", 20], ["freelancer", 12], ["retiree", 16], ["student", 4], ["night", 4], ["child", 4]],
  binjiang: [["office", 35], ["service", 20], ["freelancer", 11], ["retiree", 16], ["student", 5], ["night", 3.5], ["child", 5]],
  oldtown: [["office", 24], ["service", 22], ["retiree", 24], ["student", 5], ["freelancer", 9], ["night", 3], ["child", 5]],
  university: [["student", 72], ["service", 12], ["office", 8], ["retiree", 3], ["freelancer", 3], ["night", 2]],
  anping: [["office", 30], ["service", 20], ["student", 6], ["retiree", 18], ["freelancer", 9], ["night", 3], ["child", 6]],
  linjiangtown: [["office", 30], ["service", 18], ["student", 6], ["retiree", 16], ["freelancer", 11], ["night", 4], ["child", 6]],
  liuxi: [["freelancer", 32], ["retiree", 26], ["service", 12], ["office", 10], ["student", 5], ["child", 7], ["night", 1]],
};

const OFFICE_TITLES: Record<DistrictId, Array<[string, string]>> = {
  // [title, workKind]
  downtown: [["上班族", "office"], ["公司职员", "office"], ["银行职员", "bank"], ["公务员", "gov"], ["医生", "hospital"], ["教师", "middle_school"], ["工程师", "office"], ["设计师", "office"]],
  binjiang: [["上班族", "office"], ["程序员", "office"], ["工程师", "office"], ["设计师", "office"], ["产品经理", "office"], ["银行职员", "bank"], ["医生", "hospital"], ["教师", "primary_school"]],
  oldtown: [["上班族", "office"], ["教师", "middle_school"], ["医生", "hospital"], ["公务员", "gov"], ["银行职员", "bank"], ["公司职员", "office"]],
  university: [["大学教师", "classroom"], ["辅导老师", "office"], ["图书管理员", "library"]],
  anping: [["公务员", "gov"], ["教师", "high_school"], ["医生", "hospital"], ["银行职员", "bank"], ["上班族", "office"], ["教师", "primary_school"]],
  linjiangtown: [["工厂职工", "factory_zone"], ["工厂技术员", "factory_zone"], ["物流员工", "logistics_zone"], ["乡镇教师", "primary_school"], ["镇政府干部", "gov"], ["医生", "hospital"]],
  liuxi: [["合作社职工", "rural"], ["乡村教师", "primary_school"], ["村委会干部", "gov"], ["医生", "hospital"], ["工厂职工", "factory_zone"]],
};

const SERVICE_TITLES: Record<DistrictId, Array<[string, string]>> = {
  downtown: [["店员", "mall"], ["服务员", "restaurant"], ["奶茶店员", "milk_tea"], ["咖啡师", "cafe"], ["便利店店员", "convenience_store"], ["药店店员", "pharmacy"], ["超市店员", "supermarket"], ["酒店前台", "hotel"], ["外卖骑手", "commercial_street"], ["店主", "compound_shop"]],
  binjiang: [["店员", "mall"], ["服务员", "restaurant"], ["奶茶店员", "milk_tea"], ["咖啡师", "cafe"], ["便利店店员", "convenience_store"], ["药店店员", "pharmacy"], ["超市店员", "supermarket"], ["宠物店店员", "compound_shop"], ["外卖骑手", "commercial_street"], ["店主", "compound_shop"]],
  oldtown: [["小吃摊主", "commercial_street"], ["店员", "compound_shop"], ["服务员", "restaurant"], ["便利店店员", "convenience_store"], ["药店店员", "pharmacy"], ["超市店员", "supermarket"], ["修车师傅", "compound_shop"], ["外卖骑手", "commercial_street"], ["店主", "compound_shop"]],
  university: [["食堂员工", "canteen"], ["便利店店员", "convenience_store"], ["咖啡师", "cafe"], ["宿管", "dormitory"], ["保安", "campus_gate"]],
  anping: [["店员", "mall"], ["服务员", "restaurant"], ["便利店店员", "convenience_store"], ["药店店员", "pharmacy"], ["超市店员", "supermarket"], ["店主", "commercial_street"], ["外卖骑手", "commercial_street"]],
  linjiangtown: [["店员", "supermarket"], ["服务员", "restaurant"], ["便利店店员", "convenience_store"], ["店主", "commercial_street"], ["外卖骑手", "commercial_street"], ["超市店员", "supermarket"]],
  liuxi: [["小卖部店员", "convenience_store"], ["店主", "compound_shop"], ["服务员", "restaurant"], ["农家乐服务员", "restaurant"]],
};

const FREELANCER_TITLES: Record<DistrictId, Array<[string, string]>> = {
  downtown: [["自由职业者", "home"], ["插画师", "home"], ["主播", "home"], ["摄影师", "cafe"], ["文案", "cafe"]],
  binjiang: [["自由职业者", "home"], ["插画师", "home"], ["健身博主", "stadium"], ["全职妈妈", "home"], ["独立开发者", "home"]],
  oldtown: [["自由职业者", "home"], ["全职主妇", "home"], ["网店店主", "home"]],
  university: [["自由职业者", "home"], ["家教老师", "office"]],
  anping: [["自由职业者", "home"], ["全职主妇", "home"], ["网店店主", "home"]],
  linjiangtown: [["农户", "rural"], ["自由职业者", "home"], ["全职主妇", "home"]],
  liuxi: [["农户", "rural"], ["茶农", "rural"], ["合作社社员", "rural"], ["返乡青年", "rural"], ["全职主妇", "home"]],
};

const NIGHT_TITLES: Array<[string, string]> = [
  ["酒吧调酒师", "bar"], ["网吧网管", "internet_cafe"], ["台球厅店员", "billiards"],
  ["夜班护士", "hospital"], ["夜班保安", "residential_gate"], ["便利店夜班店员", "convenience_store"],
];

function titleFor(districtId: DistrictId, archetype: Archetype, age: number): [string, string] {
  switch (archetype) {
    case "office": return pick(OFFICE_TITLES[districtId]);
    case "service": return pick(SERVICE_TITLES[districtId]);
    case "freelancer": return pick(FREELANCER_TITLES[districtId]);
    case "night": return pick(NIGHT_TITLES);
    case "retiree": return [pick(["退休老人", "退休职工", "退休教师", "退休工人"]), "none"];
    case "child": return ["小学生", "primary_school"];
    case "student":
      if (districtId === "university" && age >= 18) return [age >= 23 ? "研究生" : "大学生", "classroom"];
      if (age <= 14) return ["初中生", "middle_school"];
      if (age <= 17) return [chance(0.35) ? "中专生" : "高中生", chance(0.35) ? "vocational_school" : "high_school"];
      return ["大学生", "classroom"];
  }
}

function ageFor(archetype: Archetype, districtId: DistrictId): number {
  switch (archetype) {
    case "child": return int(6, 11);
    case "student": return districtId === "university" ? int(18, 25) : weightedPick([[int(12, 14), 4], [int(15, 17), 5], [int(18, 22), 0.3]]);
    case "retiree": return int(58, 82);
    case "night": return int(24, 54);
    case "service": return weightedPick([[int(20, 30), 2.2], [int(31, 45), 4.3], [int(46, 58), 3.5]]);
    case "freelancer": return weightedPick([[int(21, 30), 1.8], [int(31, 45), 4.2], [int(46, 58), 4]]);
    case "office": return weightedPick([[int(24, 30), 1.8], [int(31, 45), 5.2], [int(46, 58), 3]]);
  }
}

// ---------------------------------------------------------------------------
// 家庭户生成
// ---------------------------------------------------------------------------

const HOUSEHOLD_MIX: Record<DistrictId, Array<[HouseholdKind, number]>> = {
  downtown: [["single", 38], ["couple", 22], ["family", 15], ["shared", 8], ["single_parent", 3], ["three_gen", 3], ["elder_couple", 9]],
  binjiang: [["single", 36], ["couple", 22], ["family", 16], ["shared", 8], ["single_parent", 3], ["three_gen", 4], ["elder_couple", 9]],
  oldtown: [["single", 28], ["couple", 18], ["family", 17], ["elder_couple", 14], ["three_gen", 8], ["shared", 7], ["single_parent", 4]],
  university: [["dorm", 40], ["single", 24], ["couple", 14], ["family", 12], ["elder_couple", 8]],
  anping: [["single", 28], ["couple", 20], ["family", 20], ["elder_couple", 10], ["three_gen", 8], ["shared", 6], ["single_parent", 4]],
  linjiangtown: [["single", 26], ["couple", 20], ["family", 21], ["elder_couple", 10], ["three_gen", 9], ["shared", 5], ["single_parent", 4]],
  liuxi: [["single", 22], ["couple", 18], ["family", 22], ["elder_couple", 16], ["three_gen", 13], ["shared", 2], ["single_parent", 4]],
};

const buildingLoad = new Map<string, number>();
function assignBuilding(districtId: DistrictId): Building | null {
  const buildings = buildingsByDistrict.get(districtId) ?? [];
  if (buildings.length === 0) return null;
  let best: Building | null = null;
  let bestScore = Infinity;
  for (const b of buildings) {
    const load = buildingLoad.get(b.downstairsSceneId) ?? 0;
    const score = load + rng.next() * 14;
    if (score < bestScore) {
      bestScore = score;
      best = b;
    }
  }
  buildingLoad.set(best!.downstairsSceneId, (buildingLoad.get(best!.downstairsSceneId) ?? 0) + 1);
  return best;
}

const MAX_FLOOR: Record<DistrictId, number> = {
  downtown: 18, binjiang: 18, oldtown: 7, university: 6, anping: 12, linjiangtown: 7, liuxi: 6,
};

function setHome(members: Draft[], districtId: DistrictId, forceBuilding?: Building): void {
  const building = forceBuilding ?? assignBuilding(districtId);
  if (districtId === "university" || !building) {
    const isDorm = members[0]!.householdKind === "dorm";
    const room = isDorm ? int(101, 628) : int(101, 428);
    const address = isDorm ? `临江大学3号宿舍楼${room}室` : `临江大学教职工宿舍${room}室`;
    for (const m of members) {
      m.building = null;
      m.homeSceneId = "scene_univ_dorm_3";
      m.homeAddress = address;
    }
    return;
  }
  const floor = int(1, MAX_FLOOR[districtId]);
  const unit = floor * 100 + int(1, 4);
  const address = `${building.label}${unit}室`;
  for (const m of members) {
    m.building = building;
    m.homeSceneId = building.roomSceneId;
    m.homeAddress = address;
  }
}

function adultArchetype(districtId: DistrictId): Archetype {
  const entries = ARCHETYPE_MIX[districtId].filter(([a]) => a !== "child");
  return weightedPick(entries);
}

function makeAdult(districtId: DistrictId, archetype: Archetype, gender?: "f" | "m", age?: number): Draft {
  const g = gender ?? (chance(0.505) ? "f" : "m");
  const a = age ?? ageFor(archetype, districtId);
  const [title, workKind] = titleFor(districtId, archetype, a);
  return newDraft({
    name: drawName(g, a), gender: g, age: a, districtId, archetype, title, workKind,
    evening: weightedPick([["home", 4], ["out", 3], ["social", 2], ["sport", 1], ["study", 1]] as Array<[Draft["evening"], number]>),
  });
}

function makeChild(districtId: DistrictId, parentAge: number, otherParentAge = parentAge): Draft | null {
  const maxAge = Math.min(16, parentAge - 22);
  if (maxAge < 6) return null;
  const age = int(Math.max(6, Math.max(parentAge, otherParentAge) - 50), maxAge);
  const gender = chance(0.5) ? "f" : "m";
  const archetype: Archetype = age <= 11 ? "child" : "student";
  const [title, workKind] = titleFor(districtId, archetype, age);
  return newDraft({
    name: drawName(gender, age), gender, age, districtId, archetype, title, workKind, evening: "home",
  });
}

function makeSpouse(districtId: DistrictId, head: Draft): Draft {
  const gender = head.gender === "f" ? "m" : "f";
  const archetype: Archetype = head.archetype === "retiree" ? "retiree" : adultArchetype(districtId);
  const age = Math.max(20, Math.min(82, head.age + (gender === "f" ? int(-2, 7) : int(-7, 2))));
  return makeAdult(districtId, archetype, gender, age);
}

/** 建一户：coreMember 给定时以其为户主补齐家人；返回成员列表 */
function createHousehold(districtId: DistrictId, kind: HouseholdKind, coreMember?: Draft): Draft[] {
  const householdId = householdSeq++;
  const members: Draft[] = [];
  const add = (d: Draft): Draft => {
    d.householdId = householdId;
    d.householdKind = kind;
    members.push(d);
    return d;
  };

  if (kind === "dorm") {
    const gender = coreMember?.gender ?? (chance(0.52) ? "f" : "m");
    const head = add(coreMember ?? makeAdult(districtId, "student", gender, int(18, 23)));
    for (let i = 1; i < 4; i += 1) add(makeAdult(districtId, "student", gender, int(18, 24)));
    for (const m of members) {
      if (m !== head) addRelation(head, m, "roommate");
    }
    for (let i = 0; i < members.length; i += 1) {
      for (let j = i + 1; j < members.length; j += 1) addRelation(members[i]!, members[j]!, "roommate");
    }
    setHome(members, districtId);
    return members;
  }

  if (kind === "shared") {
    const gender = coreMember?.gender ?? (chance(0.52) ? "f" : "m");
    const head = add(coreMember ?? makeAdult(districtId, weightedPick([["service", 4], ["office", 3], ["freelancer", 2], ["student", 1]] as Array<[Archetype, number]>), gender, int(23, 38)));
    const count = int(2, 3);
    for (let i = 1; i < count; i += 1) {
      add(makeAdult(districtId, weightedPick([["service", 4], ["office", 3], ["freelancer", 2]] as Array<[Archetype, number]>), gender, int(24, 44)));
    }
    for (let i = 0; i < members.length; i += 1) {
      for (let j = i + 1; j < members.length; j += 1) addRelation(members[i]!, members[j]!, "roommate");
    }
    setHome(members, districtId);
    return members;
  }

  // 家庭型
  const headArchetype = coreMember?.archetype
    ?? (kind === "elder_couple" ? "retiree"
      : kind === "single" ? adultArchetype(districtId)
        : weightedPick(ARCHETYPE_MIX[districtId].filter(([a]) => ["office", "service", "freelancer", "night"].includes(a))));
  const head = add(coreMember ?? makeAdult(districtId, headArchetype));
  if (kind === "single") {
    setHome(members, districtId, head.core?.id === "npc_lin" ? XINGFULI_B3 : undefined);
    return members;
  }
  let spouse: Draft | null = null;
  if (kind === "couple" || kind === "family" || kind === "three_gen" || kind === "elder_couple") {
    spouse = add(makeSpouse(districtId, head));
    addRelation(head, spouse, "spouse");
  }
  const children: Draft[] = [];
  if (kind === "family" || kind === "three_gen" || kind === "single_parent") {
    const childCount = weightedPick([[1, 6], [2, 4]]);
    for (let i = 0; i < childCount; i += 1) {
      const made = makeChild(districtId, Math.min(head.age, spouse?.age ?? head.age), Math.max(head.age, spouse?.age ?? head.age));
      if (!made) break;
      const child = add(made);
      children.push(child);
      addRelation(head, child, "parent");
      if (spouse) addRelation(spouse, child, "parent");
    }
    for (let i = 0; i < children.length; i += 1) {
      for (let j = i + 1; j < children.length; j += 1) addRelation(children[i]!, children[j]!, "sibling");
    }
  }
  if (kind === "three_gen") {
    const elderCount = head.age > 58 ? 0 : weightedPick([[1, 7], [2, 3]]);
    for (let i = 0; i < elderCount; i += 1) {
      const elderAge = Math.min(85, head.age + int(24, 36));
      const elder = add(makeAdult(districtId, "retiree", i === 0 ? (chance(0.5) ? "f" : "m") : undefined, elderAge));
      addRelation(elder, head, "parent");
    }
  }
  setHome(members, districtId);
  return members;
}

// ---------------------------------------------------------------------------
// 人口填充：核心户先行，其余家庭户补满片区配额
// ---------------------------------------------------------------------------

function fillPopulation(): void {
  for (const districtId of DISTRICTS) {
    const quota = DISTRICT_QUOTA[districtId];
    const startCount = drafts.filter((d) => d.districtId === districtId).length;
    let count = startCount;
    // 核心重点逐人成户（家人为名单内真实 NPC）
    for (const core of CORE_NPCS.filter((c) => c.districtId === districtId)) {
      const [title, workKind] = [core.title, core.workKind];
      const member = newDraft({
        id: core.id ?? "",
        name: core.name, gender: core.gender, age: core.age, districtId,
        archetype: core.archetype, title, workKind, core,
        personality: core.personality, background: core.background,
        birthday: core.birthday, giftPref: core.giftPref, evening: core.evening,
      });
      const members = createHousehold(districtId, core.household, member);
      count += members.length;
    }
    while (count < quota) {
      const remaining = quota - count;
      let kind = weightedPick(HOUSEHOLD_MIX[districtId]);
      if (remaining <= 2) kind = remaining === 1 ? "single" : (districtId === "university" ? "couple" : "shared");
      else if (remaining === 3 && kind === "dorm") kind = "shared";
      const members = createHousehold(districtId, kind);
      count += members.length;
      if (count > quota) {
        // 超额：裁掉最后一户的非户主成员（关系同步清理），保证总数精确
        const excess = count - quota;
        const removable = members.slice(1).slice(-excess);
        for (const r of removable) {
          const at = drafts.indexOf(r);
          if (at >= 0) drafts.splice(at, 1);
          for (const d of drafts) d.relations = d.relations.filter((rel) => rel.other !== r.idx);
        }
        count = quota;
      }
    }
  }
  // idx 重排（关系引用同步映射）+ id 分配
  const remap = new Map<number, number>();
  drafts.forEach((d, i) => remap.set(d.idx, i));
  for (const d of drafts) {
    d.relations = d.relations
      .filter((rel) => remap.has(rel.other))
      .map((rel) => ({ other: remap.get(rel.other)!, kind: rel.kind }));
  }
  drafts.forEach((d, i) => { d.idx = i; });
  const seqByDistrict = new Map<string, number>();
  const coreSeqByDistrict = new Map<string, number>();
  for (const d of drafts) {
    if (d.id) continue;
    if (d.core) {
      const seq = (coreSeqByDistrict.get(d.districtId) ?? 0) + 1;
      coreSeqByDistrict.set(d.districtId, seq);
      d.id = `npc_core_${d.districtId}_${String(seq).padStart(2, "0")}`;
    } else {
      const seq = (seqByDistrict.get(d.districtId) ?? 0) + 1;
      seqByDistrict.set(d.districtId, seq);
      d.id = `npc_${d.districtId}_${String(seq).padStart(4, "0")}`;
    }
  }
}

/** 每栋选一户为 exact 住户（住址=已建房间门牌，在家时房间场景可见） */
function assignExactHouseholds(): void {
  const byRoom = new Map<string, Draft[]>();
  for (const d of drafts) {
    if (d.districtId === "university") continue;
    const list = byRoom.get(d.homeSceneId) ?? [];
    list.push(d);
    byRoom.set(d.homeSceneId, list);
  }
  for (const members of byRoom.values()) {
    const households = new Map<number, Draft[]>();
    for (const m of members) {
      const list = households.get(m.householdId) ?? [];
      list.push(m);
      households.set(m.householdId, list);
    }
    const candidates = [...households.values()];
    const chosen = candidates.find((h) => h.some((m) => m.core))
      ?? candidates.find((h) => h.length >= 2)
      ?? candidates[0]!;
    const building = chosen[0]!.building!;
    for (const m of chosen) {
      m.homeExact = true;
      m.homeAddress = `${building.label}${building.roomUnit}室`;
    }
  }
  // 苏晚晴宿舍 412 exact（室友同住）
  const su = drafts.find((d) => d.id === "npc_su")!;
  for (const m of drafts.filter((d) => d.householdId === su.householdId)) {
    m.homeExact = true;
    m.homeAddress = "临江大学3号宿舍楼412室";
  }
  const lin = drafts.find((d) => d.id === "npc_lin")!;
  for (const m of drafts.filter((d) => d.householdId === lin.householdId)) {
    m.homeExact = true;
    m.homeAddress = "幸福里3栋502室";
  }
}

// ---------------------------------------------------------------------------
// 层级与容貌（重点口径：18-30 岁女性容貌>69，其余全部普通人）
// ---------------------------------------------------------------------------

const isKeyEligible = (d: Draft): boolean =>
  d.gender === "f" && d.age >= KEY_AGE_MIN && d.age <= KEY_AGE_MAX;

function assignTiers(): { coreKey: number; coreCommon: number; key: number; eligible: number } {
  let coreKey = 0;
  let coreCommon = 0;
  for (const d of drafts) {
    if (!d.core) continue;
    if (isKeyEligible(d)) {
      d.tier = "core";
      d.appearance = Math.max(70, d.core.appearance);
      coreKey += 1;
    } else {
      d.tier = "coreCommon";
      d.appearance = d.age < 18 ? 0 : 45 + (d.core.appearance % 24); // 普通人图 <70
      coreCommon += 1;
    }
  }
  const eligible = drafts.filter((d) => !d.core && isKeyEligible(d));
  const keySlots = Math.max(0, KEY_TARGET - coreKey);
  const shuffledEligible = shuffled(eligible);
  const keySet = new Set(shuffledEligible.slice(0, keySlots).map((d) => d.idx));
  let key = 0;
  for (const d of drafts) {
    if (d.core) continue;
    d.birthday = `${String(int(1, 12)).padStart(2, "0")}-${String(int(1, 28)).padStart(2, "0")}`;
    if (keySet.has(d.idx)) {
      d.tier = "key";
      const roll = rng.next();
      d.appearance = roll < 0.55 ? int(70, 79) : roll < 0.87 ? int(80, 89) : int(90, 95);
      d.giftPref = pick(["flower", "book", "snack", "perfume", "watch", "toy", "tea", "game"]);
      key += 1;
    } else {
      d.tier = "common";
      d.appearance = d.age < 18 ? 0 : weightedPick([[int(55, 69), 6], [int(45, 54), 3], [int(35, 44), 1]]);
    }
  }
  redistributeKeyAppearance();
  return { coreKey, coreCommon, key, eligible: eligible.length + coreKey };
}

/**
 * Wave50 重点容貌分档回调（用户拍板）：525 重点绿 70–79 约 60%（315）、
 * 蓝 80–89 约 30%（158）、金 90+ 约 10%（52）；林晓雨 72 绿、苏晚晴 95 金
 * 保留计入。按原容貌排序切档（原高分仍居高档），档内按名次线性映射分值；
 * 不消费主 rng 流，轨迹/关系网/覆盖/人气与 Wave49 完全一致，只变容貌与 checksum。
 */
const KEY_APPEARANCE_BANDS = [
  { label: "金90+", count: 52, lo: 90, hi: 95 },
  { label: "蓝80-89", count: 158, lo: 80, hi: 89 },
  { label: "绿70-79", count: 315, lo: 70, hi: 79 },
] as const;

function redistributeKeyAppearance(): void {
  const keyDrafts = drafts.filter((d) => d.tier === "core" || d.tier === "key");
  if (keyDrafts.length !== KEY_TARGET) {
    throw new Error(`重点人数 ${keyDrafts.length} != ${KEY_TARGET}，容貌分档中止`);
  }
  const pinned = new Map<string, number>([["npc_lin", 72], ["npc_su", 95]]);
  for (const [id, score] of pinned) {
    const d = keyDrafts.find((x) => x.id === id);
    if (!d) throw new Error(`重点名单缺 ${id}，容貌分档中止`);
    d.appearance = score;
  }
  const rest = keyDrafts
    .filter((d) => !pinned.has(d.id))
    .sort((a, b) =>
      b.appearance - a.appearance
      || mix32(SEED, "wave50-appearance", b.idx) - mix32(SEED, "wave50-appearance", a.idx));
  let cursor = 0;
  for (const band of KEY_APPEARANCE_BANDS) {
    const pinnedInBand = [...pinned.values()].filter((s) => s >= band.lo && s <= band.hi).length;
    const slots = band.count - pinnedInBand;
    for (let i = 0; i < slots; i += 1) {
      const d = rest[cursor]!;
      cursor += 1;
      // 档内名次线性映射：档首=hi、档尾=lo，均匀铺开不扎堆
      d.appearance = slots <= 1
        ? band.hi
        : band.hi - Math.floor((i / slots) * (band.hi - band.lo + 1));
    }
  }
  if (cursor !== rest.length) throw new Error("容貌分档名额与重点人数不符");
}

// ---------------------------------------------------------------------------
// 工作场所分配：每家店铺/公司楼层/学校/医院/工厂都有人当班
// ---------------------------------------------------------------------------

interface StaffSpec { target: number; cap: number; archetypes: Archetype[]; titles: string[] }
const STAFF_SPEC: Record<string, StaffSpec> = {
  convenience_store: { target: 3, cap: 6, archetypes: ["service", "night"], titles: ["便利店店员"] },
  restaurant: { target: 3, cap: 6, archetypes: ["service"], titles: ["服务员", "厨师", "餐馆店员"] },
  milk_tea: { target: 3, cap: 5, archetypes: ["service"], titles: ["奶茶店员"] },
  cafe: { target: 3, cap: 5, archetypes: ["service", "freelancer"], titles: ["咖啡师", "咖啡店员"] },
  pharmacy: { target: 2, cap: 4, archetypes: ["service", "office"], titles: ["药店店员", "药剂师"] },
  compound_shop: { target: 2, cap: 4, archetypes: ["service"], titles: ["店员", "店主"] },
  supermarket: { target: 4, cap: 8, archetypes: ["service"], titles: ["超市店员", "收银员"] },
  mall: { target: 6, cap: 12, archetypes: ["service"], titles: ["商场导购", "店员"] },
  hotel: { target: 3, cap: 6, archetypes: ["service"], titles: ["酒店前台", "酒店服务员"] },
  bar: { target: 3, cap: 5, archetypes: ["night", "service"], titles: ["调酒师", "酒吧服务员"] },
  internet_cafe: { target: 2, cap: 4, archetypes: ["night", "service"], titles: ["网吧网管"] },
  billiards: { target: 2, cap: 4, archetypes: ["night", "service"], titles: ["台球厅店员"] },
  bank: { target: 3, cap: 6, archetypes: ["office"], titles: ["银行职员"] },
  gov: { target: 4, cap: 8, archetypes: ["office"], titles: ["公务员"] },
  library: { target: 2, cap: 5, archetypes: ["office", "freelancer"], titles: ["图书管理员"] },
  hospital: { target: 6, cap: 12, archetypes: ["office", "night"], titles: ["医生", "护士"] },
  hospital_ward: { target: 2, cap: 4, archetypes: ["office", "night"], titles: ["护士"] },
  primary_school: { target: 5, cap: 9, archetypes: ["office"], titles: ["小学教师"] },
  middle_school: { target: 5, cap: 9, archetypes: ["office"], titles: ["中学教师"] },
  high_school: { target: 5, cap: 9, archetypes: ["office"], titles: ["高中教师"] },
  vocational_school: { target: 4, cap: 8, archetypes: ["office"], titles: ["职校教师"] },
  office: { target: 10, cap: 18, archetypes: ["office", "freelancer"], titles: ["上班族", "公司职员"] },
  office_lobby: { target: 1, cap: 3, archetypes: ["service", "night"], titles: ["前台", "保安"] },
  factory_zone: { target: 16, cap: 30, archetypes: ["office", "night"], titles: ["工厂职工"] },
  logistics_zone: { target: 12, cap: 22, archetypes: ["office", "night", "service"], titles: ["物流员工"] },
  factory: { target: 1, cap: 3, archetypes: ["service", "night"], titles: ["保安"] },
  logistics: { target: 1, cap: 3, archetypes: ["service", "night"], titles: ["保安"] },
  residential_gate: { target: 2, cap: 4, archetypes: ["service", "night"], titles: ["保安", "物业管家"] },
  school_gate: { target: 1, cap: 3, archetypes: ["service", "night"], titles: ["校门门卫"] },
  campus_gate: { target: 2, cap: 4, archetypes: ["service", "night"], titles: ["校门门卫"] },
  dormitory: { target: 2, cap: 5, archetypes: ["service"], titles: ["宿管"] },
  canteen: { target: 6, cap: 12, archetypes: ["service"], titles: ["食堂员工"] },
  classroom: { target: 3, cap: 10, archetypes: ["office"], titles: ["大学教师"] },
  stadium: { target: 2, cap: 5, archetypes: ["service", "freelancer"], titles: ["健身教练", "体育馆管理员"] },
  rural: { target: 3, cap: 10, archetypes: ["freelancer"], titles: ["农户", "合作社社员"] },
};

const workLoad = new Map<string, number>();
const staffLoad = new Map<string, number>();
function assignWork(d: Draft, sceneId: string, shift?: Draft["shift"]): void {
  d.workSceneId = sceneId;
  d.workLabel = SCENES[sceneId]?.name ?? sceneId;
  workLoad.set(sceneId, (workLoad.get(sceneId) ?? 0) + 1);
  if (d.archetype !== "student" && d.archetype !== "child") {
    staffLoad.set(sceneId, (staffLoad.get(sceneId) ?? 0) + 1);
  }
  if (shift) d.shift = shift;
}

function leastLoadedScene(districtId: DistrictId, type: string, cap: number): string | null {
  const candidates = scenesOf(districtId, type).filter((id) => (staffLoad.get(id) ?? 0) < cap);
  if (candidates.length === 0) return null;
  candidates.sort((a, b) => (staffLoad.get(a) ?? 0) - (staffLoad.get(b) ?? 0) || (a < b ? -1 : 1));
  const top = candidates.slice(0, Math.min(3, candidates.length));
  return pick(top);
}

function shiftForSlot(type: string, slotIndex: number, d: Draft): Draft["shift"] {
  if (type === "bar" || type === "internet_cafe" || type === "billiards") return "night";
  if (type === "convenience_store") return slotIndex === 0 ? "early" : slotIndex === 1 ? "late" : chance(0.85) ? "night" : "late";
  if (type === "hospital" || type === "hospital_ward") return slotIndex === 0 ? "night" : "day";
  if (type === "residential_gate" || type === "school_gate" || type === "campus_gate" || type === "factory" || type === "logistics" || type === "office_lobby") {
    return slotIndex % 2 === 1 && chance(0.8) ? "night" : "day";
  }
  if (type === "factory_zone" || type === "logistics_zone") return slotIndex % 5 === 4 ? "night" : "day";
  if (d.archetype === "service") return slotIndex % 2 === 0 ? "early" : "late";
  if (d.archetype === "night") return "night";
  return "day";
}

function assignWorkplaces(): void {
  // 学生先定学校（workScene=校园/教学区）
  const schoolLoad = new Map<string, number>();
  for (const d of drafts) {
    if (d.archetype !== "student" && d.archetype !== "child") continue;
    let type = d.workKind;
    if (d.districtId === "university") type = "classroom";
    let candidates = scenesOf(d.districtId, type);
    if (candidates.length === 0) candidates = scenesOf(d.districtId, "middle_school");
    if (candidates.length === 0) candidates = scenesOf(d.districtId, "primary_school");
    if (candidates.length === 0) continue;
    candidates = [...candidates].sort((a, b) => (schoolLoad.get(a) ?? 0) - (schoolLoad.get(b) ?? 0));
    const sceneId = candidates[0]!;
    schoolLoad.set(sceneId, (schoolLoad.get(sceneId) ?? 0) + 1);
    d.schoolSceneId = sceneId;
    d.cohort = `${sceneId}#${Math.floor((schoolLoad.get(sceneId) ?? 0) / 24)}`;
    if (!(d.core && d.workKind === "convenience_store")) {
      assignWork(d, sceneId, "day");
    }
  }

  const unassigned = () => drafts.filter((d) =>
    !d.workSceneId && d.archetype !== "retiree" && d.archetype !== "child" && d.archetype !== "student");

  // 核心先按 workKind 落位
  for (const d of drafts.filter((x) => x.core && !x.workSceneId && x.archetype !== "retiree")) {
    if (d.workKind === "home" || d.workKind === "none") {
      d.workSceneId = d.homeSceneId;
      d.workLabel = "居家";
      d.shift = "flex";
      continue;
    }
    const spec = STAFF_SPEC[d.workKind];
    const sceneId = leastLoadedScene(d.districtId, d.workKind, spec?.cap ?? 99)
      ?? scenesOf(d.districtId, "commercial_street")[0];
    if (sceneId) assignWork(d, sceneId, shiftForSlot(d.workKind, staffLoad.get(sceneId) ?? 0, d));
  }

  // 每场所 staffing 目标：从本片区未分配且原型匹配者填充（workKind 匹配优先）
  for (const districtId of DISTRICTS) {
    for (const [type, spec] of Object.entries(STAFF_SPEC)) {
      for (const sceneId of scenesOf(districtId, type)) {
        while ((staffLoad.get(sceneId) ?? 0) < spec.target) {
          const pool = unassigned().filter((d) => d.districtId === districtId && spec.archetypes.includes(d.archetype));
          if (pool.length === 0) break;
          const preferred = pool.filter((d) => d.workKind === type);
          const chosen = pick(preferred.length > 0 ? preferred : pool);
          if (chosen.workKind !== type && !chosen.core) chosen.title = pick(spec.titles);
          assignWork(chosen, sceneId, shiftForSlot(type, staffLoad.get(sceneId) ?? 0, chosen));
        }
      }
    }
  }

  // 其余未分配者：按 workKind 落位（超目标但不超 cap），实在不行居家/街道
  for (const d of unassigned()) {
    if (d.workKind === "home" || d.workKind === "none") {
      d.workSceneId = d.homeSceneId;
      d.workLabel = "居家";
      d.shift = "flex";
      continue;
    }
    const spec = STAFF_SPEC[d.workKind];
    let sceneId = leastLoadedScene(d.districtId, d.workKind, spec?.cap ?? 99);
    if (!sceneId && d.archetype === "office") sceneId = leastLoadedScene(d.districtId, "office", 24);
    if (!sceneId && d.archetype === "service") sceneId = leastLoadedScene(d.districtId, "restaurant", 10);
    if (!sceneId) sceneId = scenesOf(d.districtId, "commercial_street")[0] ?? d.homeSceneId;
    assignWork(d, sceneId, shiftForSlot(SCENES[sceneId]?.type ?? "", staffLoad.get(sceneId) ?? 0, d));
  }
  for (const d of drafts.filter((x) => x.archetype === "retiree")) {
    d.workSceneId = null;
    d.workLabel = "退休在家";
    d.shift = "flex";
  }
}

// ---------------------------------------------------------------------------
// 常去地点与休闲落点（覆盖轮换：同类型选负载最低场景）
// ---------------------------------------------------------------------------

const leisureLoad = new Map<string, number>();
function pickSceneByType(districtId: DistrictId, type: string): string | null {
  const candidates = scenesOf(districtId, type);
  if (candidates.length === 0) return null;
  const sorted = [...candidates].sort((a, b) =>
    ((leisureLoad.get(a) ?? 0) + mix32(SEED, a) % 7) - ((leisureLoad.get(b) ?? 0) + mix32(SEED, b) % 7));
  const sceneId = sorted[0]!;
  leisureLoad.set(sceneId, (leisureLoad.get(sceneId) ?? 0) + 1);
  return sceneId;
}

const LEISURE_TYPES: Array<[string, number]> = [
  ["commercial_street", 7], ["mall", 1.5], ["supermarket", 6], ["park", 7], ["plaza", 6],
  ["restaurant", 9], ["milk_tea", 6], ["cafe", 6], ["library", 5], ["stadium", 3],
  ["convenience_store", 6], ["pharmacy", 2], ["bank", 1.5], ["gov", 1], ["bus_stop", 2],
  ["alley", 2], ["bar", 3], ["internet_cafe", 3], ["billiards", 2], ["compound_shop", 4],
  ["village_gate", 3], ["rural", 3], ["hotel", 1],
];

function pickLeisure(d: Draft, types?: Array<[string, number]>): string {
  // 优先常去地点（固定感），其次按类型权重轮换（覆盖）
  const hangoutPool = types
    ? d.hangouts.filter((h) => types.some(([t]) => t === SCENES[h]?.type))
    : d.hangouts;
  if (hangoutPool.length > 0) {
    const chosen = pick(hangoutPool);
    const chosenType = SCENES[chosen]?.type;
    if (chance(chosenType === "mall" || chosenType === "commercial_street" ? 0.15 : 0.4)) return chosen;
  }
  const pool = (types ?? LEISURE_TYPES).filter(([t]) => scenesOf(d.districtId, t).length > 0);
  if (pool.length === 0) return d.hangouts[0] ?? d.homeSceneId;
  const type = weightedPick(pool);
  return pickSceneByType(d.districtId, type) ?? d.homeSceneId;
}

function assignHangouts(): void {
  for (const d of drafts) {
    const kinds = d.core?.hangoutKinds ?? [];
    const hangouts: string[] = [];
    for (const kind of kinds) {
      const sceneId = pickSceneByType(d.districtId, kind);
      if (sceneId && !hangouts.includes(sceneId)) hangouts.push(sceneId);
    }
    const target = d.archetype === "child" ? 2 : 3;
    let guard = 0;
    while (hangouts.length < target && guard < 20) {
      guard += 1;
      const pool = LEISURE_TYPES.filter(([t]) => scenesOf(d.districtId, t).length > 0);
      if (pool.length === 0) break;
      const sceneId = pickSceneByType(d.districtId, weightedPick(pool));
      if (sceneId && !hangouts.includes(sceneId)) hangouts.push(sceneId);
    }
    d.hangouts = hangouts;
  }
}

// ---------------------------------------------------------------------------
// 周轨迹模板（§13 原型 + 个体抖动；每人 7 天平铺）
// ---------------------------------------------------------------------------

const hm = (h: number, m = 0): number => h * 60 + m;
const jitter = (base: number, spread: number): number => base + int(-spread, spread);

function downstairsOf(d: Draft): string {
  return d.building?.downstairsSceneId ?? "scene_univ_dorm_3";
}
function gateOf(d: Draft): string {
  return d.building?.gateSceneId ?? "scene_univ_gate";
}

function finalizeDay(d: Draft, weekday: number, segments: Segment[]): void {
  const sorted = segments
    .map((s) => ({ ...s, from: Math.max(0, s.from), to: Math.min(1440, s.to) }))
    .filter((s) => s.to > s.from)
    .sort((a, b) => a.from - b.from);
  const out: Segment[] = [];
  let cursor = 0;
  for (const seg of sorted) {
    const from = Math.max(seg.from, cursor);
    if (from > cursor) {
      out.push({ from: cursor, to: from, sceneId: d.homeSceneId, activity: "在家休息", priv: true });
    }
    if (seg.to > from) {
      out.push({ ...seg, from, to: Math.min(seg.to, 1440) });
      cursor = Math.min(seg.to, 1440);
    }
  }
  if (cursor < 1440) {
    out.push({ from: cursor, to: 1440, sceneId: d.homeSceneId, activity: "在家休息", priv: true });
  }
  // 合并相邻同场景同活动
  const merged: Segment[] = [];
  for (const seg of out) {
    const last = merged[merged.length - 1];
    if (last && last.sceneId === seg.sceneId && last.activity === seg.activity && last.priv === seg.priv && last.to === seg.from) {
      last.to = seg.to;
    } else {
      merged.push({ ...seg });
    }
  }
  d.days[weekday] = merged;
}

/** 覆写某天某时段（家庭同步/社交联动/覆盖补位用） */
function overwrite(d: Draft, weekday: number, from: number, to: number, sceneId: string, activity: string, priv = false): void {
  const segments: Segment[] = [];
  for (const seg of d.days[weekday]!) {
    if (seg.to <= from || seg.from >= to) {
      segments.push(seg);
      continue;
    }
    if (seg.from < from) segments.push({ ...seg, to: from });
    if (seg.to > to) segments.push({ ...seg, from: to });
  }
  segments.push({ from, to, sceneId, activity, priv });
  finalizeDay(d, weekday, segments);
}

function segmentAt(d: Draft, weekday: number, minute: number): Segment | null {
  return d.days[weekday]!.find((s) => minute >= s.from && minute < s.to) ?? null;
}
const isFreeAt = (d: Draft, weekday: number, from: number, to: number): boolean => {
  // 时段内不在工作/上学/睡觉私密块（在家休息可被联动覆写，睡觉不行——以活动区分）
  for (let m = from; m < to; m += 30) {
    const seg = segmentAt(d, weekday, m);
    if (!seg) return false;
    if (seg.activity.includes("上班") || seg.activity.includes("上课") || seg.activity.includes("当班")
      || seg.activity.includes("睡觉") || seg.activity.includes("夜班")) return false;
  }
  return true;
};

interface DayParams {
  wake: number;
  sleep: number;
  workStart: number;
  workEnd: number;
  lunchOut: boolean;
  eveningScene: string;
  eveningActivity: string;
}

function eveningBlock(d: Draft, weekday: number, friNight: boolean): Segment[] {
  const out: Segment[] = [];
  const start = hm(18, jitter(10, 20));
  const roll = rng.next();
  const outProb = friNight ? (d.age >= 18 && d.age <= 40 ? 0.82 : 0.6) : d.evening === "home" ? 0.38 : 0.78;
  if (roll > outProb) {
    if (chance(0.85)) {
      out.push({ from: hm(18, 40), to: hm(20, 40), sceneId: downstairsOf(d), activity: "在楼下散步", priv: false });
    }
    return out;
  }
  const end = friNight ? hm(23, jitter(0, 45)) : hm(20, jitter(30, 35));
  let sceneId: string;
  let activity: string;
  if (friNight && d.age >= 18 && d.age <= 40 && chance(0.5)) {
    sceneId = pickLeisure(d, [["bar", 5], ["internet_cafe", 4], ["billiards", 3], ["commercial_street", 3], ["restaurant", 3]]);
    activity = "周五夜里和朋友玩";
  } else if (d.evening === "sport") {
    sceneId = pickLeisure(d, [["stadium", 5], ["park", 5], ["plaza", 2]]);
    activity = "在运动健身";
  } else if (d.evening === "study") {
    sceneId = pickLeisure(d, [["library", 6], ["cafe", 4]]);
    activity = "在看书学习";
  } else if (d.evening === "social") {
    sceneId = pickLeisure(d, [["restaurant", 6], ["milk_tea", 4], ["commercial_street", 4], ["mall", 3]]);
    activity = "和朋友聚会";
  } else {
    sceneId = pickLeisure(d, [["commercial_street", 6], ["mall", 2], ["supermarket", 5], ["park", 4], ["restaurant", 4], ["plaza", 3]]);
    activity = "在外面逛逛";
  }
  out.push({ from: start, to: end, sceneId, activity, priv: false });
  if (chance(0.35)) {
    out.push({ from: end, to: end + 25, sceneId: gateOf(d), activity: "回小区路上", priv: false });
  }
  return out;
}

function weekendDay(d: Draft, weekday: number): Segment[] {
  const segs: Segment[] = [];
  const wake = jitter(hm(8, 30), 50);
  segs.push({ from: 0, to: wake, sceneId: d.homeSceneId, activity: "在家睡觉", priv: true });
  if (chance(0.55)) {
    segs.push({ from: wake + 20, to: wake + 70, sceneId: pickLeisure(d, [["supermarket", 5], ["commercial_street", 4], ["park", 4], ["compound_shop", 3], ["village_gate", 2]]), activity: "周末上午出门办事", priv: false });
  } else if (chance(0.5)) {
    segs.push({ from: wake + 20, to: wake + 60, sceneId: downstairsOf(d), activity: "在楼下活动", priv: false });
  }
  const afternoonOut = weekday === 5 ? 0.52 : 0.42;
  const goOut = chance(afternoonOut);
  if (!goOut && chance(0.6)) {
    segs.push({ from: hm(15, jitter(10, 20)), to: hm(16, jitter(20, 20)), sceneId: downstairsOf(d), activity: "在楼下活动", priv: false });
  }
  if (goOut) {
    const sceneId = pickLeisure(d, [["mall", 1], ["commercial_street", 5], ["park", 4], ["supermarket", 5], ["library", 4], ["plaza", 3], ["restaurant", 6], ["cafe", 5], ["stadium", 3], ["milk_tea", 4], ["compound_shop", 4], ["convenience_store", 3]]);
    segs.push({ from: hm(14, jitter(15, 25)), to: hm(17, jitter(15, 30)), sceneId, activity: "周末下午逛街游玩", priv: false });
  }
  segs.push(...eveningBlock(d, weekday, weekday === 5));
  const sleep = weekday === 5 ? hm(23, jitter(20, 30)) : hm(22, jitter(40, 30));
  segs.push({ from: sleep, to: 1440, sceneId: d.homeSceneId, activity: "在家睡觉", priv: true });
  return segs;
}

function buildSchedule(d: Draft): void {
  const work = d.workSceneId ?? d.homeSceneId;
  for (let weekday = 0; weekday < 7; weekday += 1) {
    const weekend = weekday >= 5;
    const fri = weekday === 4;
    let segs: Segment[] = [];

    if (d.shift === "night") {
      const workType = SCENES[work]?.type ?? "";
      const tillDawn = workType === "convenience_store" || workType === "hospital" || workType === "hospital_ward"
        || workType === "residential_gate" || workType === "factory_zone" || workType === "logistics_zone";
      const workEnd = tillDawn ? hm(6) : hm(2);
      const workStart = tillDawn ? hm(22) : hm(17, 30);
      if (weekend && chance(0.25)) {
        segs = weekendDay(d, weekday);
      } else {
        segs.push({ from: 0, to: workEnd, sceneId: work, activity: "上夜班", priv: false });
        segs.push({ from: workEnd, to: workEnd + hm(7), sceneId: d.homeSceneId, activity: "在家睡觉", priv: true });
        const wake = workEnd + hm(7);
        if (chance(0.7)) {
          segs.push({ from: wake + 30, to: wake + 110, sceneId: pickLeisure(d), activity: "下午出门逛逛", priv: false });
        }
        segs.push({ from: workStart, to: 1440, sceneId: work, activity: "上夜班", priv: false });
      }
      finalizeDay(d, weekday, segs);
      continue;
    }

    const arch = d.archetype === "night" || (d.archetype === "student" && SCENES[work]?.type === "convenience_store")
      ? "service" : d.archetype;
    if (weekend && arch !== "service") {
      finalizeDay(d, weekday, weekendDay(d, weekday));
      continue;
    }

    switch (arch) {
      case "office": {
        const wake = jitter(hm(7, 5), 25);
        const start = jitter(hm(8, 50), 20);
        const end = jitter(hm(17, 50), 25);
        segs.push({ from: 0, to: wake, sceneId: d.homeSceneId, activity: "在家睡觉", priv: true });
        segs.push({ from: wake + 15, to: start - 10, sceneId: chance(0.5) ? gateOf(d) : downstairsOf(d), activity: "出门上班路上", priv: false });
        segs.push({ from: start, to: hm(12), sceneId: work, activity: "在上班", priv: false });
        if (chance(0.5)) {
          segs.push({ from: hm(12), to: hm(13, 20), sceneId: pickLeisure(d, [["restaurant", 7], ["milk_tea", 3], ["cafe", 3], ["convenience_store", 2]]), activity: "午休外出吃饭", priv: false });
        } else {
          segs.push({ from: hm(12), to: hm(13, 20), sceneId: work, activity: "午休", priv: false });
        }
        segs.push({ from: hm(13, 20), to: end, sceneId: work, activity: "在上班", priv: false });
        segs.push(...eveningBlock(d, weekday, fri));
        segs.push({ from: jitter(hm(23, 10), 30), to: 1440, sceneId: d.homeSceneId, activity: "在家睡觉", priv: true });
        break;
      }
      case "service": {
        if (weekend && chance(0.2)) {
          segs = weekendDay(d, weekday);
          break;
        }
        if (d.shift === "early" || d.shift === "day") {
          const start = jitter(hm(8), 30);
          segs.push({ from: 0, to: start - 50, sceneId: d.homeSceneId, activity: "在家睡觉", priv: true });
          segs.push({ from: start - 30, to: start, sceneId: gateOf(d), activity: "出门上班路上", priv: false });
          segs.push({ from: start, to: hm(12), sceneId: work, activity: "在当班", priv: false });
          segs.push({ from: hm(12), to: hm(12, 50), sceneId: pickLeisure(d, [["restaurant", 6], ["convenience_store", 3]]), activity: "午休吃饭", priv: false });
          segs.push({ from: hm(12, 50), to: jitter(hm(16, 30), 30), sceneId: work, activity: "在当班", priv: false });
          segs.push(...eveningBlock(d, weekday, fri));
          segs.push({ from: jitter(hm(22, 50), 30), to: 1440, sceneId: d.homeSceneId, activity: "在家睡觉", priv: true });
        } else {
          // 晚班
          const wake = jitter(hm(9), 40);
          const start = jitter(hm(14), 40);
          const end = jitter(hm(21, 40), 25);
          segs.push({ from: 0, to: wake, sceneId: d.homeSceneId, activity: "在家睡觉", priv: true });
          if (chance(0.6)) {
            segs.push({ from: wake + 30, to: wake + 100, sceneId: pickLeisure(d, [["supermarket", 5], ["commercial_street", 4], ["park", 3], ["compound_shop", 3]]), activity: "上午出门办事", priv: false });
          } else if (chance(0.5)) {
            segs.push({ from: wake + 30, to: wake + 80, sceneId: downstairsOf(d), activity: "在楼下活动", priv: false });
          }
          segs.push({ from: start, to: end, sceneId: work, activity: "在当班", priv: false });
          if (fri && chance(0.45)) {
            segs.push({ from: end, to: hm(23, 30), sceneId: pickLeisure(d, [["restaurant", 6], ["commercial_street", 4], ["bar", 2]]), activity: "周五夜里和朋友玩", priv: false });
          } else if (chance(0.3)) {
            segs.push({ from: end, to: end + 30, sceneId: pickLeisure(d, [["convenience_store", 5], ["restaurant", 4]]), activity: "下班吃夜宵", priv: false });
          }
          segs.push({ from: jitter(hm(23, 40), 20), to: 1440, sceneId: d.homeSceneId, activity: "在家睡觉", priv: true });
        }
        break;
      }
      case "student": {
        const wake = jitter(hm(7), 20);
        segs.push({ from: 0, to: wake, sceneId: d.homeSceneId, activity: "在家睡觉", priv: true });
        if (d.districtId === "university") {
          const morningClass = (mix32(SEED, d.cohort) % 2) === 0;
          const canteen = scenesOf("university", "canteen")[0]!;
          const library = scenesOf("university", "library")[0]!;
          segs.push({ from: wake + 10, to: hm(8), sceneId: canteen, activity: "在食堂吃早餐", priv: false });
          segs.push({ from: hm(8), to: hm(11, 30), sceneId: morningClass ? work : (chance(0.6) ? library : downstairsOf(d)), activity: morningClass ? "在上课" : "在图书馆自习", priv: false });
          segs.push({ from: hm(11, 30), to: hm(12, 30), sceneId: canteen, activity: "在食堂吃午饭", priv: false });
          segs.push({ from: hm(12, 30), to: hm(14), sceneId: downstairsOf(d), activity: "在宿舍区休息", priv: false });
          segs.push({ from: hm(14), to: hm(17, 30), sceneId: morningClass ? (chance(0.55) ? library : pickLeisure(d)) : work, activity: morningClass ? "在图书馆自习" : "在上课", priv: false });
          segs.push({ from: hm(17, 30), to: hm(18, 30), sceneId: canteen, activity: "在食堂吃晚饭", priv: false });
          if (fri && chance(0.55)) {
            segs.push({ from: hm(19), to: hm(22, 30), sceneId: pickLeisure(d, [["cafe", 5], ["convenience_store", 4], ["park", 3], ["stadium", 2]]), activity: "周五夜里和朋友玩", priv: false });
          } else if (chance(0.5)) {
            segs.push({ from: hm(19), to: hm(21, 30), sceneId: chance(0.6) ? library : pickLeisure(d), activity: "在图书馆自习", priv: false });
          } else {
            segs.push({ from: hm(19), to: hm(23), sceneId: downstairsOf(d), activity: "在宿舍区和室友聊天", priv: false });
          }
          segs.push({ from: jitter(hm(23, 20), 25), to: 1440, sceneId: d.homeSceneId, activity: "在家睡觉", priv: true });
        } else {
          segs.push({ from: wake + 15, to: hm(7, 50), sceneId: gateOf(d), activity: "出门上学路上", priv: false });
          segs.push({ from: hm(7, 50), to: hm(11, 40), sceneId: work, activity: "在上课", priv: false });
          const lunchHome = chance(0.5);
          segs.push({ from: hm(11, 40), to: hm(13, 30), sceneId: lunchHome ? d.homeSceneId : work, activity: "午休", priv: lunchHome });
          segs.push({ from: hm(13, 30), to: hm(16, 40), sceneId: work, activity: "在上课", priv: false });
          if (chance(0.55)) {
            segs.push({ from: hm(17), to: hm(18, 20), sceneId: pickLeisure(d, [["library", 4], ["milk_tea", 4], ["park", 4], ["commercial_street", 3]]), activity: "放学后活动", priv: false });
          } else {
            segs.push({ from: hm(17), to: hm(18), sceneId: downstairsOf(d), activity: "在楼下活动", priv: false });
          }
          if (fri && chance(0.4)) {
            segs.push({ from: hm(19, 30), to: hm(21, 30), sceneId: pickLeisure(d, [["commercial_street", 5], ["milk_tea", 4], ["restaurant", 3]]), activity: "周五夜里和朋友玩", priv: false });
          }
          segs.push({ from: jitter(hm(22, 30), 25), to: 1440, sceneId: d.homeSceneId, activity: "在家睡觉", priv: true });
        }
        break;
      }
      case "child": {
        segs.push({ from: 0, to: hm(7), sceneId: d.homeSceneId, activity: "在家睡觉", priv: true });
        segs.push({ from: hm(7, 20), to: hm(7, 50), sceneId: gateOf(d), activity: "出门上学路上", priv: false });
        segs.push({ from: hm(7, 50), to: hm(11, 30), sceneId: work, activity: "在上课", priv: false });
        segs.push({ from: hm(11, 30), to: hm(13, 30), sceneId: work, activity: "午休", priv: false });
        segs.push({ from: hm(13, 30), to: hm(15, 40), sceneId: work, activity: "在上课", priv: false });
        segs.push({ from: hm(16), to: hm(17, 40), sceneId: chance(0.7) ? downstairsOf(d) : pickLeisure(d, [["park", 5], ["plaza", 4]]), activity: "放学后在楼下玩", priv: false });
        segs.push({ from: jitter(hm(21, 20), 20), to: 1440, sceneId: d.homeSceneId, activity: "在家睡觉", priv: true });
        break;
      }
      case "retiree": {
        const wake = jitter(hm(6), 30);
        segs.push({ from: 0, to: wake, sceneId: d.homeSceneId, activity: "在家睡觉", priv: true });
        segs.push({ from: wake + 20, to: hm(10, 30), sceneId: pickLeisure(d, [["park", 7], ["plaza", 6], ["supermarket", 6], ["commercial_street", 5], ["village_gate", 3]]), activity: "清晨锻炼买菜", priv: false });
        if (chance(0.6)) {
          segs.push({ from: hm(14), to: hm(17), sceneId: pickLeisure(d, [["plaza", 6], ["park", 5], ["compound_shop", 4], ["library", 3], ["village_gate", 3]]), activity: "下午休闲活动", priv: false });
        } else if (chance(0.6)) {
          segs.push({ from: hm(15), to: hm(17), sceneId: downstairsOf(d), activity: "在楼下聊天", priv: false });
        }
        if (chance(0.65)) {
          segs.push({ from: hm(18, 40), to: hm(20, 10), sceneId: chance(0.55) ? downstairsOf(d) : pickLeisure(d, [["plaza", 5], ["park", 5]]), activity: "晚饭后散步", priv: false });
        }
        segs.push({ from: jitter(hm(21, 40), 30), to: 1440, sceneId: d.homeSceneId, activity: "在家睡觉", priv: true });
        break;
      }
      case "freelancer": {
        const farmer = d.workKind === "rural";
        const wake = farmer ? jitter(hm(6, 10), 25) : jitter(hm(8, 40), 40);
        segs.push({ from: 0, to: wake, sceneId: d.homeSceneId, activity: "在家睡觉", priv: true });
        if (farmer) {
          segs.push({ from: wake + 20, to: hm(11, 30), sceneId: work, activity: "在田间劳作", priv: false });
          segs.push({ from: hm(14, 30), to: hm(18), sceneId: work, activity: "在田间劳作", priv: false });
        } else {
          const workScene = d.workLabel === "居家" ? d.homeSceneId : work;
          const workPriv = workScene === d.homeSceneId;
          if (chance(0.45)) {
            segs.push({ from: wake + 30, to: wake + 90, sceneId: pickLeisure(d, [["supermarket", 5], ["park", 4], ["commercial_street", 4], ["cafe", 3]]), activity: "上午出门办事", priv: false });
          }
          segs.push({ from: hm(10), to: hm(12, 30), sceneId: workScene, activity: "在工作", priv: workPriv });
          segs.push({ from: hm(12, 30), to: hm(13, 30), sceneId: pickLeisure(d, [["restaurant", 6], ["convenience_store", 3], ["milk_tea", 2]]), activity: "午休吃饭", priv: false });
          segs.push({ from: hm(14), to: hm(17, 30), sceneId: workScene, activity: "在工作", priv: workPriv });
        }
        segs.push(...eveningBlock(d, weekday, fri));
        segs.push({ from: jitter(hm(23, 20), 35), to: 1440, sceneId: d.homeSceneId, activity: "在家睡觉", priv: true });
        break;
      }
      default:
        segs = weekendDay(d, weekday);
    }
    finalizeDay(d, weekday, segs);
  }
}

// ---------------------------------------------------------------------------
// 家庭同步：晚饭同户 / 周末同行 / 送学亲子同行 / 夫妻逛市场
// ---------------------------------------------------------------------------

function households(): Draft[][] {
  const map = new Map<number, Draft[]>();
  for (const d of drafts) {
    const list = map.get(d.householdId) ?? [];
    list.push(d);
    map.set(d.householdId, list);
  }
  return [...map.values()];
}

function familySync(): void {
  for (const members of households()) {
    if (members.length < 2) continue;
    const kind = members[0]!.householdKind;
    const adults = members.filter((m) => m.age >= 18);
    const kids = members.filter((m) => m.age < 18);
    // 工作日晚饭同户（不在当班/夜班者回家吃饭）
    if (["family", "couple", "three_gen", "single_parent", "elder_couple"].includes(kind) && chance(0.75)) {
      for (const weekday of [0, 1, 2, 3]) {
        for (const m of members) {
          if (isFreeAt(m, weekday, hm(18, 30), hm(19, 30))) {
            overwrite(m, weekday, hm(18, 30), hm(19, 30), m.homeSceneId, "在家吃晚饭", true);
          }
        }
      }
    }
    // 周末同行
    if (["family", "couple", "three_gen", "single_parent"].includes(kind) && chance(0.6)) {
      const head = adults[0] ?? members[0]!;
      const sceneId = pickLeisure(head, [["mall", 1], ["park", 6], ["supermarket", 5], ["commercial_street", 4], ["plaza", 4]]);
      for (const m of members) {
        if (isFreeAt(m, 5, hm(14, 30), hm(17))) {
          overwrite(m, 5, hm(14, 30), hm(17), sceneId, "和家人一起出门", false);
        }
      }
    }
    // 夫妻周六上午逛市场
    if ((kind === "couple" || kind === "family") && adults.length >= 2 && chance(0.5)) {
      const sceneId = pickLeisure(adults[0]!, [["supermarket", 6], ["commercial_street", 5], ["compound_shop", 3]]);
      for (const m of adults.slice(0, 2)) {
        if (isFreeAt(m, 5, hm(9, 30), hm(11))) {
          overwrite(m, 5, hm(9, 30), hm(11), sceneId, "和爱人一起买菜", false);
        }
      }
    }
    // 送学：亲子同在小区门口与校门口
    if (kids.length > 0 && adults.length > 0) {
      const parent = adults.find((a) => a.archetype === "retiree" || a.archetype === "freelancer")
        ?? adults.find((a) => a.shift !== "night" && a.archetype !== "night");
      if (parent && chance(0.8)) {
        for (const kid of kids) {
          const schoolGate = scenesOf(kid.districtId, "school_gate")
            .find((id) => SCENES[id]!.name.startsWith((SCENES[kid.schoolSceneId ?? ""]?.name ?? "").split("·")[0]!))
            ?? scenesOf(kid.districtId, "school_gate")[0];
          for (const weekday of [0, 1, 2, 3, 4]) {
            if (isFreeAt(parent, weekday, hm(7, 20), hm(8, 10))) {
              overwrite(parent, weekday, hm(7, 20), hm(7, 45), gateOf(parent), "送孩子上学", false);
              if (schoolGate) overwrite(parent, weekday, hm(7, 45), hm(8, 10), schoolGate, "送孩子到校门口", false);
              overwrite(kid, weekday, hm(7, 20), hm(7, 45), gateOf(kid), "和家人一起出门上学", false);
              if (schoolGate) overwrite(kid, weekday, hm(7, 45), hm(7, 50), schoolGate, "到校门口", false);
            }
            if (isFreeAt(parent, weekday, hm(15, 40), hm(16, 20)) && schoolGate) {
              overwrite(parent, weekday, hm(15, 40), hm(16, 5), schoolGate, "接孩子放学", false);
            }
          }
        }
      }
    }
  }
}

// ---------------------------------------------------------------------------
// 社交关系网 + 联动时段
// ---------------------------------------------------------------------------

interface JointSlot { a: number; b: number; weekday: number; minute: number; kind: RelationKind }
const jointSlots: JointSlot[] = [];

function jointVisit(a: Draft, b: Draft, kind: RelationKind, options: Array<{
  weekday: number; from: number; to: number; types: Array<[string, number]>; activity: string; sceneId?: string;
}>): boolean {
  for (const opt of options) {
    if (!isFreeAt(a, opt.weekday, opt.from, opt.to) || !isFreeAt(b, opt.weekday, opt.from, opt.to)) continue;
    const sceneId = opt.sceneId ?? pickLeisure(a, opt.types);
    overwrite(a, opt.weekday, opt.from, opt.to, sceneId, opt.activity, false);
    overwrite(b, opt.weekday, opt.from, opt.to, sceneId, opt.activity, false);
    jointSlots.push({ a: a.idx, b: b.idx, weekday: opt.weekday, minute: Math.floor((opt.from + opt.to) / 2), kind });
    return true;
  }
  return false;
}

function pairUp(pool: Draft[], targetPairs: number, maxAgeDiff: number): Array<[Draft, Draft]> {
  const pairs: Array<[Draft, Draft]> = [];
  const candidates = shuffled(pool);
  const usedCount = new Map<number, number>();
  for (const a of candidates) {
    if (pairs.length >= targetPairs) break;
    if ((usedCount.get(a.idx) ?? 0) >= 2 || a.relations.length >= 10) continue;
    const partner = candidates.find((b) =>
      b.idx !== a.idx && b.districtId === a.districtId
      && Math.abs(b.age - a.age) <= maxAgeDiff
      && (usedCount.get(b.idx) ?? 0) < 2 && b.relations.length < 10
      && !hasRelation(a, b));
    if (!partner) continue;
    pairs.push([a, partner]);
    usedCount.set(a.idx, (usedCount.get(a.idx) ?? 0) + 1);
    usedCount.set(partner.idx, (usedCount.get(partner.idx) ?? 0) + 1);
  }
  return pairs;
}

function socialRelations(): void {
  // 闺蜜
  for (const [a, b] of pairUp(drafts.filter((d) => d.gender === "f" && d.age >= 16 && d.age <= 45), 520, 8)) {
    addRelation(a, b, "bestie");
    jointVisit(a, b, "bestie", [
      { weekday: 5, from: hm(14, 30), to: hm(17), types: [["mall", 1.5], ["cafe", 5], ["milk_tea", 5], ["commercial_street", 5]], activity: "和闺蜜逛街" },
      { weekday: 4, from: hm(19), to: hm(21, 30), types: [["restaurant", 8], ["commercial_street", 4]], activity: "和闺蜜吃火锅" },
    ]);
  }
  // 兄弟
  for (const [a, b] of pairUp(drafts.filter((d) => d.gender === "m" && d.age >= 16 && d.age <= 50), 480, 10)) {
    addRelation(a, b, "brother");
    jointVisit(a, b, "brother", [
      { weekday: 4, from: hm(19, 30), to: hm(22), types: [["restaurant", 7], ["billiards", 4], ["internet_cafe", 3], ["bar", 3]], activity: "和兄弟聚会" },
      { weekday: 5, from: hm(18, 30), to: hm(21), types: [["restaurant", 7], ["commercial_street", 4]], activity: "和兄弟吃烧烤" },
    ]);
  }
  // 朋友（混合）
  for (const [a, b] of pairUp(drafts.filter((d) => d.age >= 18 && d.age <= 55), 600, 12)) {
    addRelation(a, b, "friend");
    jointVisit(a, b, "friend", [
      { weekday: 5, from: hm(18, 30), to: hm(21), types: [["restaurant", 7], ["commercial_street", 5], ["milk_tea", 3]], activity: "和朋友聚会" },
      { weekday: 2, from: hm(19), to: hm(20, 30), types: [["milk_tea", 5], ["cafe", 4], ["park", 3]], activity: "和朋友小聚" },
    ]);
  }
  // 恋人（未婚：单身/合租户，无配偶关系）
  const unmarried = drafts.filter((d) =>
    d.age >= 18 && d.age <= 40
    && (d.householdKind === "single" || d.householdKind === "shared")
    && !d.relations.some((r) => r.kind === "spouse"));
  const loverPairs: Array<[Draft, Draft]> = [];
  const loverUsed = new Set<number>();
  for (const a of shuffled(unmarried.filter((d) => d.gender === "f"))) {
    if (loverPairs.length >= 340) break;
    if (loverUsed.has(a.idx) || a.relations.length >= 10) continue;
    const partner = unmarried.find((b) =>
      b.gender === "m" && b.districtId === a.districtId && Math.abs(b.age - a.age) <= 8
      && !loverUsed.has(b.idx) && b.relations.length < 10 && !hasRelation(a, b));
    if (!partner) continue;
    loverPairs.push([a, partner]);
    loverUsed.add(a.idx);
    loverUsed.add(partner.idx);
  }
  for (const [a, b] of loverPairs) {
    addRelation(a, b, "lover");
    jointVisit(a, b, "lover", [
      { weekday: 2, from: hm(19), to: hm(21), types: [["park", 6], ["cafe", 5], ["mall", 4], ["restaurant", 4]], activity: "和恋人约会" },
      { weekday: 5, from: hm(15), to: hm(17, 30), types: [["park", 6], ["mall", 5], ["cafe", 4]], activity: "和恋人约会" },
      { weekday: 4, from: hm(19, 30), to: hm(22), types: [["commercial_street", 6], ["restaurant", 5], ["bar", 2]], activity: "和恋人约会" },
    ]);
  }
  // 同事（同工作场景）
  const byWork = new Map<string, Draft[]>();
  for (const d of drafts) {
    if (!d.workSceneId || d.archetype === "student" || d.archetype === "child" || d.archetype === "retiree") continue;
    if (d.workLabel === "居家") continue;
    const list = byWork.get(d.workSceneId) ?? [];
    list.push(d);
    byWork.set(d.workSceneId, list);
  }
  for (const group of byWork.values()) {
    if (group.length < 2) continue;
    for (const a of group) {
      const colleagues = group.filter((b) => b.idx !== a.idx && !hasRelation(a, b));
      for (const b of shuffled(colleagues).slice(0, 2)) {
        if (a.relations.length >= 11 || b.relations.length >= 11) continue;
        addRelation(a, b, "colleague");
      }
    }
    // 每组抽几对午饭联动
    const pairs = shuffled(group).slice(0, Math.min(12, group.length));
    for (let i = 0; i + 1 < pairs.length; i += 2) {
      jointVisit(pairs[i]!, pairs[i + 1]!, "colleague", [
        { weekday: 1, from: hm(12, 5), to: hm(13, 10), types: [["restaurant", 7], ["milk_tea", 4], ["cafe", 3]], activity: "和同事午饭" },
        { weekday: 3, from: hm(12, 5), to: hm(13, 10), types: [["restaurant", 7], ["milk_tea", 4]], activity: "和同事午饭" },
      ]);
    }
  }
  // 同学（同校同 cohort）
  const byCohort = new Map<string, Draft[]>();
  for (const d of drafts) {
    if (!d.cohort) continue;
    const list = byCohort.get(d.cohort) ?? [];
    list.push(d);
    byCohort.set(d.cohort, list);
  }
  for (const group of byCohort.values()) {
    if (group.length < 2) continue;
    for (const a of group) {
      const mates = group.filter((b) => b.idx !== a.idx && !hasRelation(a, b));
      for (const b of shuffled(mates).slice(0, 2)) {
        if (a.relations.length >= 11 || b.relations.length >= 11) continue;
        addRelation(a, b, "classmate");
      }
    }
    const pairs = shuffled(group).slice(0, Math.min(8, group.length));
    for (let i = 0; i + 1 < pairs.length; i += 2) {
      jointVisit(pairs[i]!, pairs[i + 1]!, "classmate", [
        { weekday: 2, from: hm(19), to: hm(21), types: [["library", 8], ["cafe", 3]], activity: "和同学自习" },
        { weekday: 5, from: hm(15), to: hm(17), types: [["park", 5], ["commercial_street", 4], ["milk_tea", 3]], activity: "和同学活动" },
      ]);
    }
  }
  // 邻居（同栋不同户）
  const byBuilding = new Map<string, Draft[]>();
  for (const d of drafts) {
    if (!d.building) continue;
    const list = byBuilding.get(d.building.downstairsSceneId) ?? [];
    list.push(d);
    byBuilding.set(d.building.downstairsSceneId, list);
  }
  for (const [downstairs, group] of byBuilding.entries()) {
    for (const a of group) {
      if (a.age < 18 || a.relations.length >= 11) continue;
      const neighbors = group.filter((b) => b.idx !== a.idx && b.householdId !== a.householdId && b.age >= 18 && !hasRelation(a, b));
      const b = neighbors.length > 0 ? pick(neighbors) : null;
      if (b && b.relations.length < 11) addRelation(a, b, "neighbor");
    }
    const adults = shuffled(group.filter((d) => d.age >= 18)).slice(0, 6);
    for (let i = 0; i + 1 < adults.length; i += 2) {
      jointVisit(adults[i]!, adults[i + 1]!, "neighbor", [
        { weekday: 6, from: hm(16), to: hm(17, 30), types: [], activity: "和邻居在楼下聊天", sceneId: downstairs },
        { weekday: 2, from: hm(19, 30), to: hm(20, 30), types: [], activity: "和邻居在楼下聊天", sceneId: downstairs },
      ]);
    }
  }
  // 棋友（退休同片区）
  for (const [a, b] of pairUp(drafts.filter((d) => d.archetype === "retiree"), 170, 15)) {
    addRelation(a, b, "chess");
    const sameBuilding = a.building && b.building && a.building.downstairsSceneId === b.building.downstairsSceneId;
    jointVisit(a, b, "chess", [
      { weekday: 1, from: hm(14, 30), to: hm(16, 30), types: [["plaza", 6], ["park", 5], ["compound_shop", 4]], activity: "和棋友下棋", sceneId: sameBuilding ? a.building!.downstairsSceneId : undefined },
      { weekday: 5, from: hm(14, 30), to: hm(16, 30), types: [["plaza", 6], ["park", 5]], activity: "和棋友下棋" },
    ]);
  }
  // 球友
  for (const [a, b] of pairUp(drafts.filter((d) => d.age >= 16 && d.age <= 45), 230, 12)) {
    addRelation(a, b, "ball");
    jointVisit(a, b, "ball", [
      { weekday: 5, from: hm(16), to: hm(18), types: [["stadium", 8], ["park", 4]], activity: "和球友打球" },
      { weekday: 2, from: hm(19), to: hm(20, 30), types: [["stadium", 8], ["park", 3]], activity: "和球友打球" },
    ]);
  }
}

// ---------------------------------------------------------------------------
// 场景覆盖审计 + 补位（冷门地点周内轮换有人）
// ---------------------------------------------------------------------------

function sceneOccupiedSamples(): Map<string, number> {
  const occupied = new Map<string, Set<number>>();
  for (const d of drafts) {
    for (let weekday = 0; weekday < 7; weekday += 1) {
      for (const seg of d.days[weekday]!) {
        if (seg.priv && !d.homeExact) continue;
        if (seg.priv && seg.sceneId !== d.homeSceneId) continue;
        let set = occupied.get(seg.sceneId);
        if (!set) {
          set = new Set();
          occupied.set(seg.sceneId, set);
        }
        for (let m = Math.ceil(seg.from / 30) * 30; m < seg.to; m += 30) {
          set.add(weekday * 48 + m / 30);
        }
      }
    }
  }
  return new Map([...occupied.entries()].map(([id, set]) => [id, set.size]));
}

function coverageRepair(): { before: number; after: number; zeroScenes: string[] } {
  const MIN_SAMPLES = 7; // 周内 336 个半小时采样点中至少 7 个有人（约2%）
  const publicScenes = Object.values(SCENES).filter((s) => s.type !== "residence_interior");
  let coverage = sceneOccupiedSamples();
  const before = publicScenes.filter((s) => (coverage.get(s.id) ?? 0) >= MIN_SAMPLES).length;
  const visitWindows: Array<[number, number, number]> = [
    [5, hm(15), hm(16)], [6, hm(16), hm(17)], [2, hm(19), hm(20)], [1, hm(10), hm(11)],
    [3, hm(15), hm(16)], [5, hm(19, 30), hm(20, 30)], [0, hm(19), hm(20)],
  ];
  for (let round = 0; round < visitWindows.length; round += 1) {
    const lacking = publicScenes.filter((s) => (coverage.get(s.id) ?? 0) < MIN_SAMPLES);
    if (lacking.length === 0) break;
    const [weekday, from, to] = visitWindows[round % visitWindows.length]!;
    for (const scene of lacking) {
      const pool = drafts.filter((d) => {
        if (d.districtId !== scene.districtId || d.age < 16 || d.archetype === "night") return false;
        if (!isFreeAt(d, weekday, from, to)) return false;
        const seg = segmentAt(d, weekday, from + 30);
        // 不覆写家庭/社交联动时段
        return !!seg && !seg.activity.startsWith("和") && !seg.activity.includes("吃晚饭")
          && !seg.activity.includes("送孩子") && !seg.activity.includes("接孩子");
      });
      if (pool.length === 0) continue;
      overwrite(pick(pool), weekday, from, to, scene.id, "路过办事", false);
    }
    coverage = sceneOccupiedSamples();
  }
  const after = publicScenes.filter((s) => (coverage.get(s.id) ?? 0) >= MIN_SAMPLES).length;
  const zeroScenes = publicScenes.filter((s) => (coverage.get(s.id) ?? 0) === 0).map((s) => s.id);
  return { before, after, zeroScenes };
}

// ---------------------------------------------------------------------------
// 性格与背景组装（背景提到的家人/朋友均为真实 NPC，关系句由关系网生成）
// ---------------------------------------------------------------------------

const PERSONALITY_POOL: Record<string, string[]> = {
  office: ["做事条理分明，下班后喜欢安静待着", "性格随和，同事缘不错，午休常拼单奶茶", "有点工作狂，忙起来忘了吃饭", "表面稳重，私下爱追剧打游戏", "细致耐心，交代的事从不出错"],
  service: ["热情好客，熟客都认她这张笑脸", "手脚麻利，忙时也不慌", "嘴甜会聊，老顾客点名找她", "实在本分，干活不偷懒", "开朗爱笑，店里气氛靠她带动"],
  student: ["课余喜欢泡图书馆，成绩中上", "活泼好动，社团活动排满", "安静内向，喜欢独处", "和室友关系好，晚上常一起吃夜宵", "目标明确，正在为升学做准备"],
  retiree: ["退休后日子过得悠闲，爱下棋聊天", "热心肠，小区里谁家有事都搭把手", "作息规律，早睡早起爱锻炼", "喜欢侍弄花草，阳台一片绿", "爱热闹，广场舞和棋摊都有她的身影"],
  freelancer: ["时间自由，工作生活分不太开", "有点宅，灵感来了熬夜赶工", "喜欢在咖啡馆办公，效率更高", "随性自在，不喜欢被管束", "自律性强，日程排得明明白白"],
  night: ["昼夜颠倒，白天补觉晚上精神", "见惯深夜的城市，话不多", "夜班后靠一碗热面续命", "作息和常人相反，休息日才出门逛", "沉稳可靠，夜里有事都找她"],
  child: ["活泼好动，放学喜欢在楼下玩", "有点害羞，熟了话很多", "喜欢画画，书包里常备彩笔", "爱运动，操场上跑得最快", "乖巧懂事，作业不用催"],
};

const HABIT_POOL = [
  "休息时喜欢去附近逛逛，买点吃的犒劳自己",
  "周末常和朋友小聚，火锅烧烤轮着来",
  "喜欢傍晚散步，绕着小区走两圈",
  "爱喝奶茶，附近几家店的口味都门儿清",
  "没事就去公园坐坐，看人来人往",
  "周末喜欢睡懒觉，下午才出门活动",
  "喜欢逛超市囤货，冰箱总是满的",
  "晚上爱去夜市转转，小吃摊挨个尝",
];

function homeAreaOf(d: Draft): string {
  if (d.building) return `${d.building.compoundName}一带`;
  if (d.homeAddress.includes("宿舍")) return "临江大学宿舍区";
  return "大学城一带";
}

function relationSentence(d: Draft): string {
  const byKind = (kind: RelationKind) =>
    d.relations.filter((r) => r.kind === kind).map((r) => drafts[r.other]!);
  const parts: string[] = [];
  const spouse = byKind("spouse")[0];
  if (spouse) parts.push(`与${spouse.gender === "f" ? "妻子" : "丈夫"}${spouse.name}同住`);
  const parents = byKind("child");
  for (const p of parents) parts.push(`和${p.gender === "f" ? "母亲" : "父亲"}${p.name}住在一起`);
  const kids = byKind("parent");
  if (kids.length) parts.push(`孩子${kids.map((k) => k.name).join("、")}也在身边`);
  const roommates = byKind("roommate");
  if (roommates.length) parts.push(`和室友${roommates.map((r) => r.name).join("、")}合住`);
  const siblings = byKind("sibling");
  if (siblings.length && d.age < 18) parts.push(`家里还有${siblings.map((s) => s.name).join("、")}`);
  const bestie = byKind("bestie")[0];
  if (bestie) parts.push(`闺蜜${bestie.name}是逛街饭搭子`);
  const brother = byKind("brother")[0];
  if (brother) parts.push(`和兄弟${brother.name}常一起撸串`);
  const lover = byKind("lover")[0];
  if (lover) parts.push(`正和${lover.name}交往`);
  if (!parts.length) return "";
  return `${parts.join("，")}。`;
}

function assembleTexts(): void {
  for (const d of drafts) {
    if (d.core) {
      d.personality = d.core.personality;
      const rel = relationSentence(d);
      d.background = rel && !d.core.background.includes(rel.slice(0, 6))
        ? `${d.core.background}${rel}`
        : d.core.background;
      continue;
    }
    const pool = PERSONALITY_POOL[d.archetype] ?? PERSONALITY_POOL.office!;
    d.personality = pick(pool);
    const rel = relationSentence(d);
    const work = d.archetype === "retiree"
      ? "退休在家"
      : d.age < 18
        ? `在${d.workLabel}上学`
        : `在${d.workLabel}做${d.title}`;
    if (d.tier === "key") {
      d.background = `住在${homeAreaOf(d)}，${work}。${d.personality}。${pick(HABIT_POOL)}。${rel}`;
    } else if (d.age < 18) {
      d.background = `住在${homeAreaOf(d)}，${work}。放学喜欢在小区楼下和同学玩。${rel}`;
    } else {
      d.background = `住在${homeAreaOf(d)}，${work}。${pick(HABIT_POOL)}。${rel}`;
    }
  }
}

// ---------------------------------------------------------------------------
// 主流程与审计
// ---------------------------------------------------------------------------

function audit(tiers: ReturnType<typeof assignTiers>, coverage: ReturnType<typeof coverageRepair>): void {
  const count = <T,>(list: T[], key: (x: T) => string): Record<string, number> => {
    const out: Record<string, number> = {};
    for (const x of list) out[key(x)] = (out[key(x)] ?? 0) + 1;
    return out;
  };
  console.log("=== Wave45 名单审计 ===");
  console.log("总人数", drafts.length);
  console.log("片区", count(drafts, (d) => d.districtId));
  console.log("层级", count(drafts, (d) => d.tier));
  const eligibleF = drafts.filter((d) => isKeyEligible(d));
  const keyTotal = drafts.filter((d) => d.tier === "core" || d.tier === "key").length;
  console.log(`18-30女性 ${eligibleF.length}，重点 ${keyTotal}，占该段 ${(keyTotal / eligibleF.length * 100).toFixed(1)}%（核心重点${tiers.coreKey}/模板重点${tiers.key}/核心普通${tiers.coreCommon}）`);
  console.log("性别", count(drafts, (d) => d.gender));
  console.log("年龄段", count(drafts, (d) => d.age < 18 ? "0-17" : d.age <= 30 ? "18-30" : d.age <= 45 ? "31-45" : d.age <= 60 ? "46-60" : "61+"));
  console.log("容貌段(成年)", count(drafts.filter((d) => d.age >= 18), (d) => d.appearance >= 90 ? "90+" : d.appearance >= 80 ? "80-89" : d.appearance >= 70 ? "70-79" : d.appearance >= 55 ? "55-69" : "35-54"));
  console.log("原型", count(drafts, (d) => d.archetype));
  // 关系审计
  const relCount: Record<string, number> = {};
  let bidirBad = 0;
  let addrBad = 0;
  let ageBad = 0;
  for (const d of drafts) {
    for (const r of d.relations) {
      if (d.idx < r.other) relCount[r.kind] = (relCount[r.kind] ?? 0) + 1;
      const other = drafts[r.other]!;
      if (!other.relations.some((x) => x.other === d.idx && x.kind === INVERSE[r.kind])) bidirBad += 1;
      if (["spouse", "parent", "child", "sibling", "roommate"].includes(r.kind)
        && d.householdId === other.householdId && d.homeAddress !== other.homeAddress) addrBad += 1;
      if (r.kind === "spouse" && Math.abs(d.age - other.age) > 12) ageBad += 1;
      if (r.kind === "parent" && (d.age - other.age < 18 || d.age - other.age > 55)) ageBad += 1;
    }
  }
  console.log("关系对数", relCount);
  console.log(`双向不一致 ${bidirBad}，同住住址不一致 ${addrBad}，年龄关系异常 ${ageBad}`);
  // 联动同场景率
  let jointOk = 0;
  for (const s of jointSlots) {
    const a = segmentAt(drafts[s.a]!, s.weekday, s.minute);
    const b = segmentAt(drafts[s.b]!, s.weekday, s.minute);
    if (a && b && a.sceneId === b.sceneId) jointOk += 1;
  }
  console.log(`社交联动槽 ${jointSlots.length}，同场景 ${jointOk}（${jointSlots.length ? (jointOk / jointSlots.length * 100).toFixed(1) : 0}%）`);
  // 家人同场景采样：周三19:00 / 周六15:30 配偶与亲子
  for (const [label, weekday, minute] of [["周三19:00", 2, hm(19)], ["周六15:30", 5, hm(15, 30)]] as Array<[string, number, number]>) {
    let total = 0;
    let same = 0;
    for (const d of drafts) {
      for (const r of d.relations) {
        if (d.idx >= r.other) continue;
        if (r.kind !== "spouse" && r.kind !== "parent" && r.kind !== "child") continue;
        total += 1;
        const a = segmentAt(d, weekday, minute);
        const b = segmentAt(drafts[r.other]!, weekday, minute);
        if (a && b && a.sceneId === b.sceneId) same += 1;
      }
    }
    console.log(`家人同场景 ${label}: ${same}/${total}（${total ? (same / total * 100).toFixed(1) : 0}%）`);
  }
  // 轨迹平铺校验
  let tileBad = 0;
  for (const d of drafts) {
    for (let weekday = 0; weekday < 7; weekday += 1) {
      const segs = d.days[weekday]!;
      let cursor = 0;
      for (const seg of segs) {
        if (seg.from !== cursor || seg.to <= seg.from) tileBad += 1;
        cursor = seg.to;
      }
      if (cursor !== 1440) tileBad += 1;
    }
  }
  console.log("轨迹平铺异常", tileBad);
  const publicScenes = Object.values(SCENES).filter((s) => s.type !== "residence_interior").length;
  console.log(`场景覆盖(周内>=7采样点有人): 补位前 ${coverage.before}/${publicScenes}，补位后 ${coverage.after}/${publicScenes}，零人场景 ${coverage.zeroScenes.length}`, coverage.zeroScenes.slice(0, 20));
}

/** 18-30 女性人数归一到目标区间中值（重点525占约72%）：超额模板女性年龄上移，不足则邻近年龄下移 */
function normalizeEligible(target = 725): void {
  const eligible = drafts.filter((d) => !d.core && isKeyEligible(d));
  const coreEligible = drafts.filter((d) => d.core && isKeyEligible(d)).length;
  const excess = eligible.length + coreEligible - target;
  if (excess > 0) {
    const pool = shuffled(eligible).sort((a, b) =>
      Number(a.archetype === "student") - Number(b.archetype === "student"));
    for (const d of pool.slice(0, excess)) d.age = int(31, 36);
  } else if (excess < 0) {
    const pool = drafts.filter((d) => !d.core && d.gender === "f" && d.age >= 31 && d.age <= 34);
    for (const d of shuffled(pool).slice(0, -excess)) d.age = int(27, 30);
  }
}

function main(): void {
  fillPopulation();
  normalizeEligible();
  assignExactHouseholds();
  const tiers = assignTiers();
  assignWorkplaces();
  assignHangouts();
  for (const d of drafts) buildSchedule(d);
  familySync();
  socialRelations();
  const coverage = coverageRepair();
  assembleTexts();

  // 字典与元组输出
  const sceneIds = [...new Set(drafts.flatMap((d) => [
    d.homeSceneId, ...(d.workSceneId ? [d.workSceneId] : []), ...d.hangouts,
    ...d.days.flatMap((segs) => segs.map((s) => s.sceneId)),
  ]))].sort();
  const sceneIdx = new Map(sceneIds.map((id, i) => [id, i]));
  const activities = [...new Set(drafts.flatMap((d) => d.days.flatMap((segs) => segs.map((s) => s.activity))))].sort();
  const actIdx = new Map(activities.map((a, i) => [a, i]));
  const tierCode = { common: 0, key: 1, core: 2, coreCommon: 3 } as const;

  const rows = drafts.map((d) => {
    const blockMap = new Map<string, [number, number, number, number, number, number]>();
    for (let weekday = 0; weekday < 7; weekday += 1) {
      for (const seg of d.days[weekday]!) {
        // exact 住户在家私密块转可见（在已建房间场景可见）
        const priv = (seg.priv || (seg.sceneId === d.homeSceneId && SCENES[seg.sceneId]?.type === "residence_interior"))
          && !(d.homeExact && seg.sceneId === d.homeSceneId);
        const key = `${seg.from}|${seg.to}|${seg.sceneId}|${seg.activity}|${priv ? 1 : 0}`;
        const existing = blockMap.get(key);
        if (existing) existing[0] |= 1 << weekday;
        else blockMap.set(key, [1 << weekday, seg.from, seg.to, sceneIdx.get(seg.sceneId)!, actIdx.get(seg.activity)!, priv ? 1 : 0]);
      }
    }
    const blocks = [...blockMap.values()].sort((a, b) => a[1] - b[1] || a[2] - b[2] || a[0] - b[0]);
    return [
      d.id, d.name, d.gender === "m" ? 1 : 0, d.age, d.appearance,
      DISTRICTS.indexOf(d.districtId), tierCode[d.tier], ARCHETYPES.indexOf(d.archetype),
      d.title, sceneIdx.get(d.homeSceneId)!, d.homeAddress, d.homeExact ? 1 : 0,
      d.workSceneId ? sceneIdx.get(d.workSceneId)! : -1, d.workLabel,
      d.hangouts.map((h) => sceneIdx.get(h)!),
      d.personality, d.background, d.birthday,
      d.tier === "core" || d.tier === "key" ? d.giftPref : "",
      d.relations.map((r) => [r.other, RELATIONS.indexOf(r.kind)]),
      blocks,
    ];
  });

  const checksum = checksumOf(JSON.stringify(rows));
  const header = `/**
 * Wave 45 固定 NPC 名单（generated，勿手改）：6,000 人配置表。
 * 由 server/scripts/generate-npc-roster.ts 以确定性种子 ${SEED} 生成冻结，
 * 连跑两次 checksum 一致。口径：重点=18-30岁容貌>69女性共${KEY_TARGET}人
 * （核心手写240 + 模板285），普通5,475人（未成年全部普通装饰）。
 * 元组：[id,name,gender(0女1男),age,appearance,districtIdx,tier(0普通1模板重点
 * 2核心重点3核心普通),archetypeIdx,title,homeSceneIdx,homeAddress,homeExact,
 * workSceneIdx,workLabel,hangoutSceneIdxs,personality,background,birthday,
 * giftPref(仅重点),relations[[otherIdx,relationIdx]],blocks[[dayMask,from,to,
 * sceneIdx,activityIdx,flags(bit0=private)]]]
 */
`;
  // 按片区分片写出（每片 <2MB，避免 GitHub push 413）；索引汇总顺序=原 rows 顺序，
  // relations 的 otherIdx 全局下标不变，checksum 不变。
  const shardImports: string[] = [];
  const shardSpreads: string[] = [];
  let ri = 0;
  while (ri < rows.length) {
    const d = (rows[ri] as unknown[])[5] as number;
    let rj = ri;
    while (rj < rows.length && (rows[rj] as unknown[])[5] === d) rj++;
    const chunk = rows.slice(ri, rj);
    let k = 0;
    let part = 0;
    while (k < chunk.length) {
      let size = 2;
      let m = k;
      while (m < chunk.length) {
        const s = Buffer.byteLength(JSON.stringify(chunk[m])) + 1;
        if (size + s > 1_800_000 && m > k) break;
        size += s;
        m++;
      }
      const suffix = m < chunk.length || part > 0 ? `-${part + 1}` : "";
      const name = `npc-roster-${DISTRICTS[d]}${suffix}.generated.ts`;
      const varName = "ROSTER_SHARD_" + `${DISTRICTS[d]}${suffix}`.replace(/-/g, "_").toUpperCase();
      writeFileSync(
        join(here, "../src/content", name),
        `/** Wave45 roster 分片（generated，勿手改）：${name}，${m - k} 人。 */\nexport const ${varName}: unknown[] = ${JSON.stringify(chunk.slice(k, m))};\n`,
      );
      shardImports.push(`import { ${varName} } from "./${name}";`);
      shardSpreads.push(`...${varName}`);
      k = m;
      part++;
    }
    ri = rj;
  }
  const body = [
    ...shardImports,
    `export const ROSTER_SEED = ${JSON.stringify(SEED)};`,
    `export const ROSTER_CHECKSUM = ${JSON.stringify(checksum)};`,
    `export const ROSTER_DISTRICTS = ${JSON.stringify(DISTRICTS)} as const;`,
    `export const ROSTER_ARCHETYPES = ${JSON.stringify(ARCHETYPES)} as const;`,
    `export const ROSTER_RELATIONS = ${JSON.stringify(RELATIONS)} as const;`,
    `export const ROSTER_SCENE_IDS: readonly string[] = ${JSON.stringify(sceneIds)};`,
    `export const ROSTER_ACTIVITIES: readonly string[] = ${JSON.stringify(activities)};`,
    `export const NPC_ROSTER_RAW: unknown = [${shardSpreads.join(", ")}];`,
    "",
  ].join("\n");
  writeFileSync(outPath, header + body);
  console.log(`已写 ${outPath}，checksum=${checksum}，场景字典 ${sceneIds.length}，活动字典 ${activities.length}`);
  audit(tiers, coverage);
}

main();
