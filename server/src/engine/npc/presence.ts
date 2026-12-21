/**
 * 场景在场系统（§6.1 容量与随机人数 / §6.2 轨迹模拟）：
 *   可见人数 = min(应到人数, 场景容量)；固定名单（店员/门卫/宿管/班级/住户）必在场且不参与抽样；
 *   剩余名额从「此刻日程指向本场景」的片区居民候选里，按 hash(seed, day, 时段块, npcId) 排序取前 N。
 * 性能：全城 5 万居民按片区懒生成「轻档案索引」（LRU）；查询只遍历当前场景的候选倒排列表；
 * 结果按（seed, 场景, 分钟）缓存；同一分钟重复查看一致，换天/换时段自然浮动。
 */
import { mix32, seededRandom, clamp, Rng } from "../rng.ts";
import { dayIndex, minuteOfDay, isWeekend } from "../time.ts";
import { SCENES } from "../../content/world.ts";
import { generateResidentLightBase, avatarIdOf, spriteIdOf, bgIdOf, eraNameOf, type ResidentLightBase } from "./profile.ts";
import {
  SCENE_TYPE_CAPACITY,
  SCENE_CAPACITY_OVERRIDES,
  SCENE_STAFF,
  SCENE_RESIDENTS,
  CLASS_ROSTERS,
  DISTRICT_QUOTA,
  DISTRICT_PLACE_SCENE,
  DISTRICT_SCENE_POOLS,
  SPECIAL_RESIDENT_IDS,
  type ScenePoolEntry,
  type WorkCategory,
  type CapacityRule,
  type FixedSlotDef,
} from "../../content/presence.ts";
import { SCHEDULE_TEMPLATES, segmentIndexAt } from "../../content/schedules.ts";
import type { PlaceTag, ScheduleKind } from "./schedule-types.ts";

// ---------------------------------------------------------------------------
// 轻档案索引
// ---------------------------------------------------------------------------

export interface ResidentLight {
  id: string;
  name: string;
  gender: "f" | "m";
  age: number;
  title: string;
  trait: string;
  appearanceScore: number;
  kind: ScheduleKind;
  authored: boolean;
  homeSceneId: string | null;
  workSceneId: string | null;
  hangoutSceneIds: string[];
  /** Wave 6 新片区：日程抽象场所对应的具体场景（每人确定性分配） */
  placeSceneIds?: Partial<Record<PlaceTag, string>>;
}

export interface DistrictIndex {
  key: string;
  seed: string;
  districtId: string;
  residents: Map<string, ResidentLight>;
  /** 场景候选倒排：可能出现在该场景的居民（按住处/工作/常去地登记） */
  byScene: Map<string, ResidentLight[]>;
  builtInMs: number;
}

const INDEX_CACHE = new Map<string, DistrictIndex>();
// Wave 8: LRU 4→7，单存档七片区索引全常驻，避免跨区往返反复冷构建（约 5 万轻档案）。
const MAX_INDEX_CACHE = 7;

const HANGOUT_POOL: Record<string, Array<{ sceneId: string; weight: number }>> = {
  oldtown: [
    { sceneId: "scene_oldtown_street", weight: 5 },
    { sceneId: "scene_xingfuli_gate", weight: 3 },
    { sceneId: "scene_oldtown_alley", weight: 1.2 },
    { sceneId: "scene_xingfuli_b3_entrance", weight: 0.6 },
    { sceneId: "scene_xingfuli_trash_point", weight: 0.25 },
  ],
  university: [
    { sceneId: "scene_univ_road", weight: 4 },
    { sceneId: "scene_univ_convenience", weight: 3.5 },
    { sceneId: "scene_univ_canteen", weight: 2.5 },
    { sceneId: "scene_univ_gate", weight: 2 },
    { sceneId: "scene_univ_dorm_3", weight: 0.8 },
  ],
};

function pickHangouts(seed: string, npcId: string, districtId: string): string[] {
  if (npcId === "npc_lin") return ["scene_oldtown_street", "scene_xingfuli_gate"];
  if (npcId === "npc_su") return ["scene_univ_road", "scene_univ_convenience", "scene_univ_canteen"];
  const pool = HANGOUT_POOL[districtId] ?? [];
  if (pool.length === 0) return [];
  const count = 2 + Math.floor(seededRandom(seed, npcId, "hangout-count") * 3); // 2..4
  const chosen: string[] = [];
  const remaining = pool.slice();
  for (let i = 0; i < count && remaining.length > 0; i += 1) {
    const total = remaining.reduce((sum, p) => sum + p.weight, 0);
    let roll = seededRandom(seed, npcId, "hangout", i) * total;
    let idx = remaining.length - 1;
    for (let j = 0; j < remaining.length; j += 1) {
      roll -= remaining[j]!.weight;
      if (roll <= 0) {
        idx = j;
        break;
      }
    }
    const picked = remaining[idx]!;
    chosen.push(picked.sceneId);
    remaining.splice(idx, 1);
  }
  return chosen;
}

// Wave 6 候选池：累积权重预计算，单居民用一个 Rng 顺序取数，避免逐次字符串哈希。
interface CumulativePool {
  entries: ScenePoolEntry[];
  cumulative: number[];
  total: number;
}
function cumulativePool(entries: ScenePoolEntry[]): CumulativePool {
  const cumulative: number[] = [];
  let total = 0;
  for (const entry of entries) {
    total += entry.weight;
    cumulative.push(total);
  }
  return { entries, cumulative, total };
}
const POOL_INDEX = new Map<string, {
  hangout: CumulativePool;
  home: CumulativePool;
  work: Record<WorkCategory, CumulativePool>;
  place: Partial<Record<PlaceTag, CumulativePool>>;
}>();
for (const [districtId, pools] of Object.entries(DISTRICT_SCENE_POOLS)) {
  POOL_INDEX.set(districtId, {
    hangout: cumulativePool(pools.hangout),
    home: cumulativePool(pools.home),
    work: Object.fromEntries(
      Object.entries(pools.work).map(([category, entries]) => [category, cumulativePool(entries)]),
    ) as Record<WorkCategory, CumulativePool>,
    place: Object.fromEntries(
      Object.entries(pools.place).map(([place, entries]) => [place, cumulativePool(entries ?? [])]),
    ) as Partial<Record<PlaceTag, CumulativePool>>,
  });
}
function pickPool(rng: Rng, pool: CumulativePool | undefined, exclude?: Set<string>): string | null {
  if (!pool || pool.total <= 0) return null;
  for (let attempt = 0; attempt < 8; attempt += 1) {
    const roll = rng.next() * pool.total;
    let lo = 0;
    let hi = pool.cumulative.length - 1;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (pool.cumulative[mid]! <= roll) lo = mid + 1;
      else hi = mid;
    }
    const sceneId = pool.entries[lo]!.sceneId;
    if (!exclude?.has(sceneId)) return sceneId;
  }
  return pool.entries.find((entry) => !exclude?.has(entry.sceneId))?.sceneId ?? null;
}
function pickExpandedHangouts(
  seed: string,
  npcId: string,
  districtId: string,
  legacy: string[],
  sharedRng?: Rng,
): string[] {
  const pool = POOL_INDEX.get(districtId)?.hangout;
  if (!pool) return legacy;
  const rng = sharedRng ?? new Rng(mix32(seed, npcId, "wave6-hangouts"));
  const chosen = [...legacy];
  const exclude = new Set(chosen);
  const extra = districtId === "oldtown" || districtId === "university"
    ? 2 + Math.floor(rng.next() * 2)
    : 3 + Math.floor(rng.next() * 3);
  for (let i = 0; i < extra; i += 1) {
    const sceneId = pickPool(rng, pool, exclude);
    if (!sceneId) break;
    chosen.push(sceneId);
    exclude.add(sceneId);
  }
  return chosen;
}

// Wave 8: 新片区 title→(kind,workCategory) 分类缓存，标题种类有限，避免每居民重复 includes 链。
const TITLE_CLASS_CACHE = new Map<string, { kind: ScheduleKind; workCategory: WorkCategory | null }>();
function classifyDistrictTitle(t: string): { kind: ScheduleKind; workCategory: WorkCategory | null } {
  const hit = TITLE_CLASS_CACHE.get(t);
  if (hit) return hit;
  const workCategory: WorkCategory | null =
    t.includes("医生") || t.includes("护士") ? "medical"
    : t.includes("教师") || t.includes("老师") ? "education"
    : t.includes("公务员") ? "public"
    : t.includes("银行") || t.includes("工程师") || t.includes("设计师") || t.includes("上班族") || t.includes("公司职员") ? "office"
    : t.includes("工厂") ? "industrial"
    : t.includes("物流") ? "logistics"
    : t.includes("农户") || t.includes("合作社") ? "agriculture"
    : t.includes("店主") ? "retail"
    : t.includes("店员") || t.includes("服务员") || t.includes("摊主") || t.includes("收银") ? "service"
    : t.includes("职工") ? "industrial"
    : null;
  let kind: ScheduleKind = "generic";
  if (t.includes("小学生") || t.includes("初中生") || t.includes("高中生") || t.includes("中专生")) kind = "school_student";
  else if (t.includes("大学生") || t.includes("研究生")) kind = "school_student";
  else if (t.includes("骑手")) kind = "rider";
  else if (t.includes("退休")) kind = "retiree";
  else if (t.includes("主妇")) kind = "homemaker";
  else if (t.includes("自由职业")) kind = "freelancer";
  else if (workCategory === "industrial" || workCategory === "logistics" || workCategory === "agriculture") kind = "day_worker";
  else if (workCategory === "service" || workCategory === "retail") kind = "service";
  else if (workCategory) kind = "office_worker";
  const result = { kind, workCategory };
  TITLE_CLASS_CACHE.set(t, result);
  return result;
}

function deriveKindAndPlaces(
  profile: ResidentLightBase,
  districtId: string,
  seed: string,
  sharedRng?: Rng,
): {
  kind: ScheduleKind;
  workSceneId: string | null;
  homeSceneId: string | null;
  placeSceneIds?: Partial<Record<PlaceTag, string>>;
} {
  const id = profile.id;
  const t = profile.title;
  if (id === "npc_lin") return { kind: "lin", workSceneId: null, homeSceneId: "scene_xingfuli_b3_502" };

  if (districtId === "university") {
    const isStudent =
      t.includes("大学生") ||
      t.includes("研究生") ||
      t.includes("高中生") ||
      t.includes("中专生") ||
      t.includes("初中生") ||
      t.includes("小学生") ||
      id.startsWith("npc_uni_class2401_") ||
      id.startsWith("npc_uni_dorm412_") ||
      id.startsWith("npc_role_dorm3_student_");
    const homeSceneId = id.startsWith("npc_uni_dorm412_") || id.startsWith("npc_role_dorm3_student_") ? "scene_univ_dorm_3" : null;
    if (isStudent) return { kind: "univ_student", workSceneId: null, homeSceneId };
    if (t.includes("食堂")) return { kind: "campus_service", workSceneId: "scene_univ_canteen", homeSceneId: null };
    if (t.includes("便利店") || t.includes("奶茶") || t.includes("店员")) {
      return { kind: "campus_service", workSceneId: "scene_univ_convenience", homeSceneId: null };
    }
    if (t.includes("店主")) return { kind: "campus_service", workSceneId: "scene_univ_convenience", homeSceneId: null };
    if (t.includes("教师") || t.includes("老师") || t.includes("讲师") || t.includes("助教")) {
      return { kind: "campus_teacher", workSceneId: "scene_univ_tutor_center", homeSceneId: null };
    }
    if (t.includes("宿管")) return { kind: "campus_security", workSceneId: "scene_univ_dorm_3", homeSceneId: null };
    if (t.includes("保安") || t.includes("门卫")) {
      return { kind: "campus_security", workSceneId: "scene_univ_gate", homeSceneId: null };
    }
    if (t.includes("骑手")) return { kind: "rider", workSceneId: null, homeSceneId: null };
    if (t.includes("退休")) return { kind: "retiree", workSceneId: null, homeSceneId: null };
    if (t.includes("自由职业")) return { kind: "freelancer", workSceneId: null, homeSceneId: null };
    return { kind: "commuter", workSceneId: null, homeSceneId: null };
  }

  // Wave 6 新片区：按身份分配具体工作/住处/日程落点，居民分布到全片区场景。
  if (districtId !== "oldtown") {
    const pools = POOL_INDEX.get(districtId);
    const rng = sharedRng ?? new Rng(mix32(seed, id, "wave6-places"));
    const placeSceneIds: Partial<Record<PlaceTag, string>> = {};
    for (const place of ["street", "gate", "alley", "trash", "building", "canteen", "convenience", "road", "dorm", "class"] as PlaceTag[]) {
      const sceneId = pickPool(rng, pools?.place[place]);
      if (sceneId) placeSceneIds[place] = sceneId;
    }
    const homeSceneId = pickPool(rng, pools?.home);
    const { kind, workCategory } = classifyDistrictTitle(t);
    const workSceneId = workCategory ? pickPool(rng, pools?.work[workCategory]) : null;
    return { kind, workSceneId, homeSceneId, placeSceneIds };
  }

  // 老城
  if (t.includes("大学生") || t.includes("研究生")) {
    return { kind: "college_live_home", workSceneId: null, homeSceneId: null };
  }
  if (t.includes("小学生") || t.includes("初中生") || t.includes("高中生") || t.includes("中专生")) {
    return { kind: "k12_student", workSceneId: null, homeSceneId: null };
  }
  if (
    t.includes("店员") ||
    t.includes("店主") ||
    t.includes("摊主") ||
    t.includes("服务员") ||
    t.includes("收银")
  ) {
    return { kind: "service", workSceneId: "scene_oldtown_street", homeSceneId: null };
  }
  if (t.includes("骑手")) return { kind: "rider", workSceneId: null, homeSceneId: null };
  if (t.includes("退休")) return { kind: "retiree", workSceneId: null, homeSceneId: null };
  if (t.includes("主妇")) return { kind: "homemaker", workSceneId: null, homeSceneId: null };
  if (t.includes("自由职业")) return { kind: "freelancer", workSceneId: null, homeSceneId: null };
  if (t.includes("工厂") || t.includes("职工")) return { kind: "worker", workSceneId: null, homeSceneId: null };
  if (t.includes("上班族") || t.includes("公司职员") || t.includes("教师") || t.includes("老师")) {
    return { kind: "commuter", workSceneId: null, homeSceneId: null };
  }
  return { kind: "generic", workSceneId: null, homeSceneId: null };
}

function toLight(profile: ResidentLightBase, districtId: string, seed: string): ResidentLight {
  const sharedRng = districtId === "oldtown" || districtId === "university"
    ? undefined
    : new Rng(mix32(seed, profile.id, "wave6-places"));
  const { kind, workSceneId, homeSceneId, placeSceneIds } = deriveKindAndPlaces(
    profile,
    districtId,
    seed,
    sharedRng,
  );
  return {
    id: profile.id,
    name: profile.name,
    gender: profile.gender,
    age: profile.age,
    title: profile.title,
    trait: profile.trait,
    appearanceScore: profile.appearanceScore,
    kind,
    authored: profile.authored,
    homeSceneId,
    workSceneId,
    hangoutSceneIds: pickExpandedHangouts(
      seed,
      profile.id,
      districtId,
      pickHangouts(seed, profile.id, districtId),
      sharedRng,
    ),
    ...(placeSceneIds ? { placeSceneIds } : {}),
  };
}

/** 获取（或懒生成）某片区居民轻档案索引；同 seed 同片区结果可复现 */
export function getDistrictIndex(seed: string, districtId: string): DistrictIndex {
  const key = `${seed}|${districtId}`;
  const hit = INDEX_CACHE.get(key);
  if (hit) {
    INDEX_CACHE.delete(key);
    INDEX_CACHE.set(key, hit);
    return hit;
  }

  const started = Date.now();
  const residents = new Map<string, ResidentLight>();
  const quota = DISTRICT_QUOTA[districtId] ?? 0;
  for (let i = 0; i < quota; i += 1) {
    const npcId = `npc_${districtId}_${String(i + 1).padStart(4, "0")}`;
    const profile = generateResidentLightBase(seed, npcId, districtId);
    residents.set(npcId, toLight(profile, districtId, seed));
  }
  for (const npcId of SPECIAL_RESIDENT_IDS[districtId] ?? []) {
    if (residents.has(npcId)) continue;
    const profile = generateResidentLightBase(seed, npcId, districtId);
    residents.set(npcId, toLight(profile, districtId, seed));
  }

  const byScene = new Map<string, ResidentLight[]>();
  const placeKeys: PlaceTag[] = ["street", "gate", "alley", "trash", "building", "canteen", "convenience", "road", "dorm", "class"];
  const sceneBuf: string[] = [];
  for (const light of residents.values()) {
    sceneBuf.length = 0;
    const collect = (sceneId: string | null | undefined) => {
      if (sceneId && SCENES[sceneId] && !sceneBuf.includes(sceneId)) sceneBuf.push(sceneId);
    };
    collect(light.homeSceneId);
    collect(light.workSceneId);
    for (const sceneId of light.hangoutSceneIds) collect(sceneId);
    if (light.placeSceneIds) {
      for (const place of placeKeys) collect(light.placeSceneIds[place]);
    }
    for (const sceneId of sceneBuf) {
      let list = byScene.get(sceneId);
      if (!list) {
        list = [];
        byScene.set(sceneId, list);
      }
      list.push(light);
    }
  }

  const index: DistrictIndex = {
    key,
    seed,
    districtId,
    residents,
    byScene,
    builtInMs: Date.now() - started,
  };
  INDEX_CACHE.set(key, index);
  schedulePrewarm(seed, districtId);
  while (INDEX_CACHE.size > MAX_INDEX_CACHE) {
    const oldest = INDEX_CACHE.keys().next().value;
    if (oldest === undefined) break;
    INDEX_CACHE.delete(oldest);
  }
  return index;
}

/**
 * Wave 8 预热：某存档首次构建任一片区后，后台逐片区预构建其余片区索引，
 * 每片区一个 macrotask，不阻塞当前请求；同 seed 只排一次。冷构建在本机节流下
 * 仍可能 >100ms，预热把等待从玩家切区时挪到进档后的空闲时间。
 */
const PREWARM_SCHEDULED = new Set<string>();
let prewarming = false;
function schedulePrewarm(seed: string, builtDistrictId: string): void {
  if (prewarming || PREWARM_SCHEDULED.has(seed)) return;
  if (typeof setTimeout !== "function") return;
  PREWARM_SCHEDULED.add(seed);
  const pending = Object.keys(DISTRICT_QUOTA).filter(
    (d) => d !== builtDistrictId && !INDEX_CACHE.has(`${seed}|${d}`),
  );
  const step = () => {
    const next = pending.shift();
    if (!next) return;
    prewarming = true;
    try {
      getDistrictIndex(seed, next);
    } catch {
      // 预热失败不影响正常懒构建路径
    } finally {
      prewarming = false;
    }
    if (pending.length > 0) {
      const timer = setTimeout(step, 0) as unknown as { unref?: () => void };
      timer.unref?.();
    }
  };
  if (pending.length > 0) {
    const timer = setTimeout(step, 0) as unknown as { unref?: () => void };
    timer.unref?.();
  }
}

/** 测试/诊断用：某 seed 已缓存的片区索引数 */
export function cachedDistrictCount(seed: string): number {
  let n = 0;
  for (const key of INDEX_CACHE.keys()) if (key.startsWith(`${seed}|`)) n += 1;
  return n;
}

// ---------------------------------------------------------------------------
// 容量
// ---------------------------------------------------------------------------

export function inTimeWindow(from: number, to: number, minute: number): boolean {
  if (from === to) return true; // 全天
  if (from < to) return minute >= from && minute < to;
  return minute >= from || minute < to; // 跨午夜
}

export function capacityRuleOf(sceneId: string): CapacityRule | null {
  const scene = SCENES[sceneId];
  if (!scene) return null;
  const base = SCENE_TYPE_CAPACITY[scene.type];
  if (!base) return null;
  const ov = SCENE_CAPACITY_OVERRIDES[sceneId];
  return {
    base: ov?.base ?? base.base,
    min: ov?.min ?? base.min,
    hardCap: ov?.hardCap ?? base.hardCap,
    popularity: ov?.popularity ?? base.popularity,
    weekdayFactor: ov?.weekdayFactor ?? base.weekdayFactor,
    weekendFactor: ov?.weekendFactor ?? base.weekendFactor,
    windows: ov?.windows ?? base.windows,
    fixedOnly: ov?.fixedOnly ?? base.fixedOnly ?? false,
  };
}

function timeFactor(rule: CapacityRule, minuteOfDayValue: number): number {
  for (const w of rule.windows) {
    if (inTimeWindow(w.from, w.to, minuteOfDayValue)) return w.factor;
  }
  return 1;
}

/** 给定场景在某一分钟的随机容量（不含固定名单；固定名单场景返回 0） */
export function computeSceneCapacity(seed: string, sceneId: string, absMinute: number): number {
  const rule = capacityRuleOf(sceneId);
  if (!rule || rule.fixedOnly) return 0;
  const day = dayIndex(absMinute);
  const mod = minuteOfDay(absMinute);
  const block = Math.floor(mod / 30);
  const jitter = 0.8 + seededRandom(seed, sceneId, "cap", day, block) * 0.4;
  const dayFactor = isWeekend(absMinute) ? rule.weekendFactor : rule.weekdayFactor;
  const raw = rule.base * rule.popularity * timeFactor(rule, mod) * dayFactor * jitter;
  return clamp(Math.round(raw), rule.min, rule.hardCap);
}

// ---------------------------------------------------------------------------
// 固定名单
// ---------------------------------------------------------------------------

interface FixedEntry {
  npcId: string;
  role: string;
}

function slotActive(slot: FixedSlotDef, mod: number, weekend: boolean): boolean {
  if (slot.days === "weekday" && weekend) return false;
  if (slot.days === "weekend" && !weekend) return false;
  return inTimeWindow(slot.from, slot.to, mod);
}

function rosterActive(days: "daily" | "weekday" | "weekend", from: number, to: number, mod: number, weekend: boolean): boolean {
  if (days === "weekday" && weekend) return false;
  if (days === "weekend" && !weekend) return false;
  return inTimeWindow(from, to, mod);
}

function collectFixed(sceneId: string, mod: number, weekend: boolean): FixedEntry[] {
  const out: FixedEntry[] = [];
  const seen = new Set<string>();
  const push = (npcId: string, role: string): void => {
    if (seen.has(npcId)) return;
    seen.add(npcId);
    out.push({ npcId, role });
  };

  for (const slot of SCENE_STAFF[sceneId] ?? []) {
    if (slotActive(slot, mod, weekend)) push(slot.npcId, slot.role);
  }
  for (const roster of CLASS_ROSTERS[sceneId] ?? []) {
    const active = roster.windows.some((w) => rosterActive(w.days, w.from, w.to, mod, weekend));
    if (!active) continue;
    for (const teacherId of roster.teacherIds) push(teacherId, "任课教师");
    for (const studentId of roster.studentIds) push(studentId, "本班学生");
  }
  for (const slot of SCENE_RESIDENTS[sceneId] ?? []) {
    if (slotActive(slot, mod, weekend)) push(slot.npcId, slot.role);
  }
  return out;
}

// ---------------------------------------------------------------------------
// 日程定位（单个居民此刻在哪）
// ---------------------------------------------------------------------------

export function scheduledSceneOf(
  light: ResidentLight,
  day: number,
  mod: number,
  weekend: boolean,
  seed: string,
  districtId: string,
): string | null {
  const template = SCHEDULE_TEMPLATES[light.kind] ?? SCHEDULE_TEMPLATES.generic;
  const segments = weekend ? template.weekend : template.weekday;
  const idx = segmentIndexAt(segments, mod);
  if (idx < 0) return null;
  const seg = segments[idx]!;
  let total = 0;
  for (const choice of seg.choices) total += choice[1];
  if (total <= 0) return null;

  let roll = seededRandom(seed, light.id, "sched", day, idx) * total;
  let place: PlaceTag = seg.choices[seg.choices.length - 1]?.[0] ?? "none";
  for (const choice of seg.choices) {
    roll -= choice[1];
    if (roll <= 0) {
      place = choice[0];
      break;
    }
  }

  if (place === "none") return null;
  if (place === "home") return light.homeSceneId;
  if (place === "work") return light.workSceneId;
  if (place === "hangout") {
    if (light.hangoutSceneIds.length === 0) return null;
    const hRoll = seededRandom(seed, light.id, "hang", day, idx);
    return light.hangoutSceneIds[Math.floor(hRoll * light.hangoutSceneIds.length)] ?? null;
  }
  return light.placeSceneIds?.[place] ?? DISTRICT_PLACE_SCENE[districtId]?.[place] ?? null;
}

// ---------------------------------------------------------------------------
// 在场查询
// ---------------------------------------------------------------------------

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
  /** 店员 / 任课教师 / 本班学生 / 住户 / 住宿生 / 访客 等 */
  role: string;
  /** 是否固定名单（必在场） */
  pinned: boolean;
}

export interface ScenePresenceResult {
  sceneId: string;
  districtId: string;
  minute: number;
  /** 展示用容量（固定名单场景=固定人数；否则 max(随机容量, 固定人数)） */
  capacity: number;
  /** 容量规则算出的随机容量（固定名单场景为 0） */
  ruleCapacity: number;
  fixedCount: number;
  presentCandidates: number;
  overflow: number;
  people: PresencePerson[];
}

function avatarIdFor(seed: string, light: ResidentLight): string {
  return avatarIdOf(seed, light.id, light.gender, light.age, light.appearanceScore);
}

function makePerson(seed: string, light: ResidentLight, role: string, pinned: boolean): PresencePerson {
  const glow = glowOf(light.gender, light.age, light.appearanceScore);
  return {
    npcId: light.id,
    name: light.name,
    title: light.title,
    age: light.age,
    gender: light.gender,
    appearanceScore: light.appearanceScore,
    focus: glow !== null,
    glow,
    authored: light.authored,
    tagline: `${light.trait}·${light.title}`,
    avatarId: avatarIdFor(seed, light),
    spriteId: spriteIdOf(seed, light.id, light.gender, light.age, light.appearanceScore),
    bgId: bgIdOf(seed, light.id),
    role,
    pinned,
  };
}

const PRESENCE_CACHE = new Map<string, ScenePresenceResult>();
const MAX_PRESENCE_CACHE = 150;

/** 清空片区索引与在场缓存（测试 / 换存档时用） */
export function clearPopulationCaches(): void {
  INDEX_CACHE.clear();
  PRESENCE_CACHE.clear();
}

/**
 * 查询某场景在某一分钟的可见在场者（固定名单 + 按容量抽取的访客）。
 * 结果只依赖 (seed, sceneId, absMinute)，同一分钟重复查询返回同一批人。
 */
export function getScenePresence(seed: string, sceneId: string, absMinute: number): ScenePresenceResult {
  const empty: ScenePresenceResult = {
    sceneId,
    districtId: "",
    minute: absMinute,
    capacity: 0,
    ruleCapacity: 0,
    fixedCount: 0,
    presentCandidates: 0,
    overflow: 0,
    people: [],
  };
  const scene = SCENES[sceneId];
  if (!scene) return empty;

  const cacheKey = `${seed}|${sceneId}|${absMinute}`;
  const cached = PRESENCE_CACHE.get(cacheKey);
  if (cached) {
    PRESENCE_CACHE.delete(cacheKey);
    PRESENCE_CACHE.set(cacheKey, cached);
    return cached;
  }

  const day = dayIndex(absMinute);
  const mod = minuteOfDay(absMinute);
  const weekend = isWeekend(absMinute);
  const districtId = scene.districtId;
  const index = getDistrictIndex(seed, districtId);
  const rule = capacityRuleOf(sceneId);

  // 1) 固定名单（当班店员/门卫/宿管/保洁/住户/寝室/本班师生）
  const fixed = collectFixed(sceneId, mod, weekend);
  const fixedIds = new Set(fixed.map((f) => f.npcId));

  // 2) 随机容量与访客名额
  const ruleCapacity = rule && !rule.fixedOnly ? computeSceneCapacity(seed, sceneId, absMinute) : 0;
  const visitorSlots = rule?.fixedOnly ? 0 : Math.max(0, ruleCapacity - fixed.length);

  // 3) 候选：此刻日程指向本场景的片区居民（不含已在固定名单的人）
  const candidates = index.byScene.get(sceneId) ?? [];
  const present: ResidentLight[] = [];
  for (const light of candidates) {
    if (fixedIds.has(light.id)) continue;
    if (scheduledSceneOf(light, day, mod, weekend, seed, districtId) === sceneId) present.push(light);
  }

  // 4) 按 hash(seed, 场景, 日, 30 分钟块, npcId) 排序取前 N（溢出者视为去了别处）
  let chosen: ResidentLight[] = [];
  if (visitorSlots > 0 && present.length > 0) {
    const block = Math.floor(mod / 30);
    const ranked = present.map((light) => ({
      light,
      rank: mix32(seed, "pick", sceneId, day, block, light.id),
    }));
    ranked.sort((a, b) => a.rank - b.rank || (a.light.id < b.light.id ? -1 : 1));
    chosen = ranked.slice(0, Math.min(visitorSlots, ranked.length)).map((x) => x.light);
  }

  // 5) 组装结果：固定名单在前（按配置顺序），访客在后（按抽签排序）
  const people: PresencePerson[] = [];
  for (const entry of fixed) {
    let light = index.residents.get(entry.npcId);
    if (!light) {
      const profile = generateResidentLightBase(seed, entry.npcId, districtId);
      light = toLight(profile, districtId, seed);
    }
    people.push(makePerson(seed, light, entry.role, true));
  }
  for (const light of chosen) {
    people.push(makePerson(seed, light, "访客", false));
  }

  // 同场景重名去重（Wave 20 年代名）：非手写者与先到者重名时按 attempt 重抽，至多 8 次。
  const seenNames = new Set<string>();
  for (const person of people) {
    if (seenNames.has(person.name) && !person.authored) {
      for (let attempt = 1; attempt <= 8; attempt++) {
        const redrawn = eraNameOf(seed, person.npcId, person.gender, person.age, attempt);
        if (!seenNames.has(redrawn)) {
          person.name = redrawn;
          break;
        }
      }
    }
    seenNames.add(person.name);
  }

  const result: ScenePresenceResult = {
    sceneId,
    districtId,
    minute: absMinute,
    capacity: rule?.fixedOnly ? fixed.length : Math.max(ruleCapacity, fixed.length),
    ruleCapacity,
    fixedCount: fixed.length,
    presentCandidates: present.length,
    overflow: Math.max(0, present.length - chosen.length),
    people,
  };

  PRESENCE_CACHE.set(cacheKey, result);
  while (PRESENCE_CACHE.size > MAX_PRESENCE_CACHE) {
    const oldest = PRESENCE_CACHE.keys().next().value;
    if (oldest === undefined) break;
    PRESENCE_CACHE.delete(oldest);
  }
  return result;
}
