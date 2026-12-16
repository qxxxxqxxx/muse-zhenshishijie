/**
 * Wave 14 职业库查询层：技能/职业索引、职业 sceneTypes → 世界场景 type 映射、
 * 按场景+片区匹配职业、NPC 职业派生。数据本体在 professions.generated.ts（勿手改）。
 */
import { mix32, seededRandom } from "../engine/rng.ts";
import { PROFESSIONS, SKILLS, type ProfessionDef, type SkillDef } from "./professions.generated.ts";

export { PROFESSIONS, SKILLS, PROFESSIONS_CHECKSUM } from "./professions.generated.ts";
export type { ProfessionDef, SkillDef } from "./professions.generated.ts";

const SKILL_BY_ID = new Map(SKILLS.map((s) => [s.id, s]));
const PROF_BY_ID = new Map(PROFESSIONS.map((p) => [p.id, p]));

export function skillOf(skillId: string): SkillDef | null {
  return SKILL_BY_ID.get(skillId) ?? null;
}

export function professionOf(professionId: string): ProfessionDef | null {
  return PROF_BY_ID.get(professionId) ?? null;
}

export function professionsBySkill(skillId: string): ProfessionDef[] {
  return PROFESSIONS.filter((p) => p.skill === skillId);
}

/** 技能中文五维名 → stats.ts StatKey */
export const STAT_KEY_OF_LABEL: Record<string, string> = {
  力量: "strength",
  敏捷: "agility",
  体质: "constitution",
  魅力: "charm",
  智力: "intelligence",
};

/**
 * 职业库 sceneTypes（抽象工作场所）→ 世界场景 type（content/world.ts 实际类型）。
 * 职业匹配场景时，任一 sceneType 的映射包含场景 type 即算匹配。
 */
export const PROF_SCENE_TYPE_MAP: Record<string, string[]> = {
  street: ["commercial_street", "plaza", "alley"],
  market: ["supermarket", "commercial_street", "compound_shop"],
  restaurant: ["restaurant", "canteen", "cafe", "milk_tea"],
  cafe: ["cafe", "milk_tea"],
  bakery: ["cafe", "restaurant", "compound_shop"],
  drink_shop: ["milk_tea", "cafe"],
  shop: ["compound_shop", "convenience_store", "mall", "mall_floor", "supermarket"],
  convenience_store: ["convenience_store"],
  mall: ["mall", "mall_floor"],
  office: ["office", "office_lobby"],
  online: ["office", "office_lobby", "residence_interior"],
  home: ["residence_interior", "residential_building"],
  hospital: ["hospital", "hospital_ward", "hospital_emergency"],
  clinic: ["hospital", "pharmacy"],
  pharmacy: ["pharmacy"],
  school: ["primary_school", "middle_school", "high_school", "vocational_school", "classroom", "school_gate"],
  university: ["classroom", "library", "campus_gate", "university_gate"],
  kindergarten: ["primary_school"],
  training_center: ["vocational_school", "classroom", "office"],
  factory: ["factory"],
  warehouse: ["logistics", "factory"],
  construction_site: ["factory", "alley", "commercial_street"],
  workshop: ["factory", "compound_shop"],
  road: ["commercial_street", "plaza", "bus_stop", "parking_lot"],
  bus: ["bus_stop"],
  subway: ["bus_stop"],
  station: ["bus_stop", "plaza"],
  airport: ["plaza", "bus_stop"],
  port: ["logistics"],
  river: ["park"],
  farm: ["rural"],
  field: ["rural", "park"],
  hotel: ["hotel"],
  homestay: ["hotel", "residential_building"],
  bar: ["bar", "billiards"],
  salon: ["compound_shop", "commercial_street"],
  gym: ["stadium"],
  stadium: ["stadium"],
  park: ["park"],
  scenic: ["park", "plaza"],
  museum: ["library"],
  studio: ["office", "compound_shop"],
  venue: ["stadium", "plaza", "mall"],
  bank: ["bank"],
  court: ["gov"],
  government: ["gov"],
  law_firm: ["office"],
  agency: ["office", "commercial_street", "compound_shop", "property_center"],
  car_dealer: ["parking_lot", "commercial_street"],
  auto_shop: ["parking_lot", "factory", "compound_shop"],
  lab: ["hospital", "office", "library"],
  community: ["property_center", "residential_gate"],
  compound: ["property_center", "residential_gate", "residential_building"],
  nursing_home: ["hospital", "residential_building"],
  pet_shop: ["compound_shop", "commercial_street"],
  pet_clinic: ["pharmacy", "hospital"],
  funeral_home: ["gov", "hospital"],
  cemetery: ["park", "rural"],
  roof: ["residential_building"],
  teahouse: ["cafe", "restaurant"],
};

/** 世界场景 type → 能在此工作的职业 sceneTypes（反向索引，懒构建） */
let reverseMap: Map<string, Set<string>> | null = null;
function profTypesForWorldType(worldType: string): Set<string> {
  if (!reverseMap) {
    reverseMap = new Map();
    for (const [profType, worldTypes] of Object.entries(PROF_SCENE_TYPE_MAP)) {
      for (const wt of worldTypes) {
        if (!reverseMap.has(wt)) reverseMap.set(wt, new Set());
        reverseMap.get(wt)!.add(profType);
      }
    }
  }
  return reverseMap.get(worldType) ?? new Set();
}

/** 职业是否能在该世界场景 type 上岗 */
export function professionMatchesSceneType(prof: ProfessionDef, worldSceneType: string): boolean {
  const profTypes = profTypesForWorldType(worldSceneType);
  return prof.sceneTypes.some((t) => profTypes.has(t));
}

/**
 * 按场景 type + 片区匹配职业：场景匹配为硬条件，districtBias 命中排前，
 * 其余按 tier 升序、id 字典序（确定性；每日抽样由 engine/work.ts 种子洗牌）。
 */
export function professionsForScene(worldSceneType: string, districtId: string): ProfessionDef[] {
  return PROFESSIONS.filter((p) => professionMatchesSceneType(p, worldSceneType)).sort((a, b) => {
    const da = a.districtBias.includes(districtId) ? 0 : 1;
    const db = b.districtBias.includes(districtId) ? 0 : 1;
    if (da !== db) return da - db;
    if (a.tier !== b.tier) return a.tier - b.tier;
    return a.id < b.id ? -1 : 1;
  });
}

export interface NpcProfession {
  professionId: string;
  profession: string;
  skillId: string;
  skillName: string;
  skillLevel: number;
  skillTitle: string;
}

const STUDENT_OR_MINOR = /学生|小学生|初中生|高中生|中专生|研究生|儿童|幼儿/;

/**
 * NPC 职业派生（不落库）：成年非学生居民按片区 districtBias 抽职业，
 * tier 随年龄段，技能等级按 tier 反推（tier1→1–3 … tier5→8–10），
 * 称号取技能树 titles[level-1]。同 seed+npcId+district 恒定，
 * 与在哪个场景被看到无关（职业不随地点漂移）。
 * 未成年/学生返回 null（title 保持原样，固定名单不受影响）。
 */
export function npcProfessionOf(
  seed: string,
  npcId: string,
  districtId: string,
  age: number,
  title: string,
): NpcProfession | null {
  if (age < 18 || STUDENT_OR_MINOR.test(title)) return null;
  const tierRange: [number, number] =
    age < 26 ? [1, 2] : age < 41 ? [1, 3] : age < 56 ? [2, 4] : [1, 3];
  let pool = PROFESSIONS.filter(
    (p) => p.districtBias.includes(districtId) && p.tier >= tierRange[0] && p.tier <= tierRange[1],
  );
  if (pool.length === 0) pool = PROFESSIONS.filter((p) => p.tier <= 3);
  const prof = pool[mix32(seed, "npc-prof", npcId) % pool.length]!;
  const skill = skillOf(prof.skill)!;
  const lo = Math.max(1, prof.tier * 2 - 1);
  const hi = Math.min(10, prof.tier * 2 + 1);
  const level = lo + Math.floor(seededRandom(seed, "npc-prof-level", npcId) * (hi - lo + 1));
  return {
    professionId: prof.id,
    profession: prof.name,
    skillId: skill.id,
    skillName: skill.name,
    skillLevel: level,
    skillTitle: skill.titles[level - 1]!,
  };
}
