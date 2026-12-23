/**
 * Wave45 场景在场：固定名单 6,000 人（npc-roster 配置表）+ 真实周轨迹查表。
 * 在场 = 该场景预索引里此刻轨迹块指向本场景的人，无容量抽签、无 5 万配额投放；
 * 所有存档同一批人（seed 只影响头像槽位，不影响身份与在场）。
 * 性能：rosterSceneIndex 按场景预索引，查询只扫本场景轨迹块列表。
 */
import { minuteOfDay, weekdayOf } from "../time.ts";
import { SCENES } from "../../content/world.ts";
import { presentAt, type NpcDef, type PresenceEntry } from "../../content/npc-roster.ts";
import { avatarIdOf, spriteIdOf, bgIdOf } from "./profile.ts";

export type GlowTier = "green" | "blue" | "gold";

/**
 * 头像彩光（原「星标」）：仅 18–30 岁女性、容貌 ≥70 才有；超过 30 岁不再标记。
 * 70–79 绿光，80–89 蓝光，90+ 金光。
 */
export function glowOf(gender: "f" | "m", age: number, appearanceScore: number): GlowTier | null {
  if (gender !== "f") return null;
  if (age < 18 || age > 30) return null;
  if (appearanceScore >= 90) return "gold";
  if (appearanceScore >= 80) return "blue";
  if (appearanceScore >= 70) return "green";
  return null;
}

export interface PresencePerson {
  npcId: string;
  name: string;
  title: string;
  age: number;
  gender: "f" | "m";
  appearanceScore: number;
  /** 旧字段：等价于 glow !== null */
  focus: boolean;
  /** 头像环绕彩光档位：green(70) / blue(80) / gold(90)；无则 null */
  glow: GlowTier | null;
  authored: boolean;
  tagline: string;
  avatarId: string;
  /** galgame 立绘 id（Wave 20，透明 PNG，与头像同槽位） */
  spriteId: string;
  /** 人物卡背景图 id（Wave 20，90 种按种子随机） */
  bgId: string;
  /** 店员 / 教师 / 学生 / 住户 / 访客 等（按当前轨迹块与工作/住处关系推导） */
  role: string;
  /** 是否当班/住户等固定在场者（工作场景当班、exact 住户在家、学生在校） */
  pinned: boolean;
}

export interface ScenePresenceResult {
  sceneId: string;
  districtId: string;
  minute: number;
  /** Wave45 起容量概念废除：capacity = 实际在场人数 */
  capacity: number;
  /** 容量规则已废除，恒 0（字段保留兼容旧调用方） */
  ruleCapacity: number;
  fixedCount: number;
  presentCandidates: number;
  overflow: number;
  people: PresencePerson[];
}

const STAFF_SCENE_TYPES = new Set([
  "convenience_store", "restaurant", "milk_tea", "cafe", "pharmacy", "compound_shop",
  "supermarket", "mall", "hotel", "bar", "internet_cafe", "billiards", "bank", "gov",
  "library", "hospital", "hospital_ward", "residential_gate", "school_gate", "campus_gate",
  "factory", "logistics", "factory_zone", "logistics_zone", "office_lobby", "canteen",
]);
const SCHOOL_SCENE_TYPES = new Set([
  "primary_school", "middle_school", "high_school", "vocational_school", "classroom",
]);

function roleOf(entry: PresenceEntry, sceneId: string): { role: string; pinned: boolean } {
  const { npc, activity } = entry;
  const sceneType = SCENES[sceneId]?.type ?? "";
  if (npc.workSceneId === sceneId && /上班|当班|上课|夜班/.test(activity)) {
    if (SCHOOL_SCENE_TYPES.has(sceneType)) {
      return npc.age < 18 || npc.archetype === "student"
        ? { role: "学生", pinned: true }
        : { role: "教师", pinned: true };
    }
    if (STAFF_SCENE_TYPES.has(sceneType)) return { role: npc.title, pinned: true };
    return { role: "员工", pinned: true };
  }
  if (npc.homeSceneId === sceneId && npc.homeExact) return { role: "住户", pinned: true };
  if (sceneType === "residential_building") return { role: "住户", pinned: false };
  if (sceneType === "dormitory") return { role: "住宿生", pinned: false };
  return { role: "访客", pinned: false };
}

/** Wave48 剧情轨迹覆写把人带到某场景时，actions 用此构造在场行（与查表在场同形） */
export function makePresencePerson(seed: string, npc: NpcDef, sceneId: string, activity: string): PresencePerson {
  return makePerson(seed, { npc, dayMask: 0, from: 0, to: 1440, activity }, sceneId);
}

function makePerson(seed: string, entry: PresenceEntry, sceneId: string): PresencePerson {
  const npc: NpcDef = entry.npc;
  const glow = glowOf(npc.gender, npc.age, npc.appearance);
  const { role, pinned } = roleOf(entry, sceneId);
  const trait = npc.personality.split(/[，。]/)[0] ?? npc.title;
  return {
    npcId: npc.id,
    name: npc.name,
    title: npc.title,
    age: npc.age,
    gender: npc.gender,
    appearanceScore: npc.appearance,
    focus: glow !== null,
    glow,
    authored: npc.tier === "core" || npc.tier === "coreCommon",
    tagline: `${trait}·${npc.title}`,
    avatarId: avatarIdOf(seed, npc.id, npc.gender, npc.age, npc.appearance),
    spriteId: spriteIdOf(seed, npc.id, npc.gender, npc.age, npc.appearance),
    bgId: bgIdOf(seed, npc.id),
    role,
    pinned,
  };
}


/**
 * 查询某场景在某一分钟的在场者：查固定名单周轨迹表（预索引），
 * 结果与存档 seed 无关（同一批人、同一轨迹），seed 仅决定头像槽位。
 */
export function getScenePresence(seed: string, sceneId: string, absMinute: number): ScenePresenceResult {
  const scene = SCENES[sceneId];
  if (!scene) {
    return {
      sceneId, districtId: "", minute: absMinute, capacity: 0, ruleCapacity: 0,
      fixedCount: 0, presentCandidates: 0, overflow: 0, people: [],
    };
  }
  const entries = presentAt(sceneId, weekdayOf(absMinute), minuteOfDay(absMinute));
  const people = entries.map((entry) => makePerson(seed, entry, sceneId));
  // 排序：当班/住户在前，其次重点层级（彩光），再按容貌与 id 稳定排序
  const tierRank = (p: PresencePerson): number => (p.glow === "gold" ? 0 : p.glow === "blue" ? 1 : p.glow === "green" ? 2 : 3);
  people.sort((a, b) =>
    Number(b.pinned) - Number(a.pinned)
    || tierRank(a) - tierRank(b)
    || b.appearanceScore - a.appearanceScore
    || (a.npcId < b.npcId ? -1 : 1));
  const fixedCount = people.filter((p) => p.pinned).length;
  return {
    sceneId,
    districtId: scene.districtId,
    minute: absMinute,
    capacity: people.length,
    ruleCapacity: 0,
    fixedCount,
    presentCandidates: people.length,
    overflow: 0,
    people,
  };
}
