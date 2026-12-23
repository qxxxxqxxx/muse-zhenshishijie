/**
 * Wave 45 固定 NPC 名单运行时层：6,000 人配置表（npc-roster.generated.ts，
 * 由 server/scripts/generate-npc-roster.ts 确定性种子生成冻结）物化 + 预索引。
 * 在场 = 查轨迹表（按场景预索引，不全表扫）；行踪只对重点 NPC 已遇见时展示。
 */
import {
  NPC_ROSTER_RAW,
  ROSTER_ACTIVITIES,
  ROSTER_ARCHETYPES,
  ROSTER_CHECKSUM,
  ROSTER_DISTRICTS,
  ROSTER_RELATIONS,
  ROSTER_SCENE_IDS,
  ROSTER_SEED,
} from "./npc-roster.generated.ts";
import { SCENES } from "./world.ts";

export { ROSTER_CHECKSUM, ROSTER_SEED };

/** core=核心重点（手写且符合重点口径） key=模板重点 coreCommon=核心普通（手写但非重点口径） common=普通 */
export type NpcTier = "core" | "key" | "coreCommon" | "common";
export type Archetype = (typeof ROSTER_ARCHETYPES)[number];
export type RelationKind = (typeof ROSTER_RELATIONS)[number];

export interface ScheduleBlock {
  /** bit0=周一 … bit6=周日 */
  dayMask: number;
  from: number;
  to: number;
  sceneId: string;
  activity: string;
  /** 私密块（在家/宿舍休息）：只进轨迹表，不进在场索引（exact 住户除外，生成时已处理） */
  private: boolean;
}

export interface NpcRelation {
  npcId: string;
  name: string;
  kind: RelationKind;
}

export interface NpcDef {
  id: string;
  name: string;
  gender: "f" | "m";
  age: number;
  appearance: number;
  districtId: string;
  tier: NpcTier;
  archetype: Archetype;
  title: string;
  homeSceneId: string;
  /** 精确住址文本（小区X栋Y层Z室 / 宿舍楼N室） */
  homeAddress: string;
  /** 住址与已建房间门牌一致（在家时在该房间场景可见） */
  homeExact: boolean;
  workSceneId: string | null;
  workLabel: string;
  hangoutSceneIds: string[];
  personality: string;
  background: string;
  birthday: string;
  /** 重点角色指定偏好礼物类别；普通人不设（undefined） */
  giftPref?: string;
  /** 重点角色剧情框架接口（只留字段，内容后置）；普通人不设 */
  plotId?: string | null;
  plotStage?: number;
  relations: NpcRelation[];
  schedule: ScheduleBlock[];
}

// 元组格式见生成器注释：
// [id,name,gender,age,appearance,districtIdx,tier,archetypeIdx,title,homeSceneIdx,
//  homeAddress,homeExact,workSceneIdx,workLabel,hangoutSceneIdxs,personality,background,
//  birthday,giftPref,relations,blocks]
type RawNpc = [
  string, string, number, number, number, number, number, number, string, number,
  string, number, number, string, number[], string, string, string, string,
  Array<[number, number]>, Array<[number, number, number, number, number, number]>,
];

const TIERS: NpcTier[] = ["common", "key", "core", "coreCommon"];

function materialize(): NpcDef[] {
  const raw = NPC_ROSTER_RAW as unknown as RawNpc[];
  const defs: NpcDef[] = raw.map((r) => {
    const tier = TIERS[r[6]] ?? "common";
    const def: NpcDef = {
      id: r[0],
      name: r[1],
      gender: r[2] === 1 ? "m" : "f",
      age: r[3],
      appearance: r[4],
      districtId: ROSTER_DISTRICTS[r[5]] ?? "oldtown",
      tier,
      archetype: ROSTER_ARCHETYPES[r[7]] ?? "office",
      title: r[8],
      homeSceneId: ROSTER_SCENE_IDS[r[9]] ?? "",
      homeAddress: r[10],
      homeExact: r[11] === 1,
      workSceneId: r[12] >= 0 ? (ROSTER_SCENE_IDS[r[12]] ?? null) : null,
      workLabel: r[13],
      hangoutSceneIds: r[14].map((i) => ROSTER_SCENE_IDS[i] ?? "").filter(Boolean),
      personality: r[15],
      background: r[16],
      birthday: r[17],
      relations: [],
      schedule: r[20].map(([dayMask, from, to, sceneIdx, actIdx, flags]) => ({
        dayMask,
        from,
        to,
        sceneId: ROSTER_SCENE_IDS[sceneIdx] ?? "",
        activity: ROSTER_ACTIVITIES[actIdx] ?? "",
        private: (flags & 1) === 1,
      })),
    };
    if (tier === "core" || tier === "key") {
      def.giftPref = r[18];
      def.plotId = null;
      def.plotStage = 0;
    }
    return def;
  });
  raw.forEach((r, i) => {
    defs[i]!.relations = r[19].map(([otherIdx, kindIdx]) => ({
      npcId: defs[otherIdx]?.id ?? "",
      name: defs[otherIdx]?.name ?? "",
      kind: ROSTER_RELATIONS[kindIdx] ?? "friend",
    })).filter((rel) => rel.npcId);
  });
  return defs;
}

export const NPC_ROSTER: NpcDef[] = materialize();
export const NPC_BY_ID: ReadonlyMap<string, NpcDef> = new Map(NPC_ROSTER.map((n) => [n.id, n]));

export function npcDefOf(npcId: string): NpcDef | null {
  return NPC_BY_ID.get(npcId) ?? employeeDefOf(npcId);
}

/**
 * Wave49 老存档 NPC 迁移保留口径：固定名单（含林晓雨 npc_lin/苏晚晴 npc_su
 * 沿用旧 id）+ 名单外派生（房东/室友/创业员工，id 前缀判定）保留关系；
 * 其余旧生成式 NPC（抽签居民/旧岗位 id）关系清零。
 */
export function isRosterOrDerivedNpcId(npcId: string): boolean {
  return NPC_BY_ID.has(npcId) || /^npc_(landlord|roommate|emp)_/.test(npcId);
}

export function rosterOfDistrict(districtId: string): NpcDef[] {
  return NPC_ROSTER.filter((n) => n.districtId === districtId);
}

// ---------------------------------------------------------------------------
// 在场预索引：sceneId → 该场景全部非私密轨迹块（查询只扫本场景列表）
// ---------------------------------------------------------------------------

export interface PresenceEntry {
  npc: NpcDef;
  dayMask: number;
  from: number;
  to: number;
  activity: string;
}

let sceneIndex: Map<string, PresenceEntry[]> | null = null;

export function rosterSceneIndex(): Map<string, PresenceEntry[]> {
  if (sceneIndex) return sceneIndex;
  const index = new Map<string, PresenceEntry[]>();
  for (const npc of NPC_ROSTER) {
    for (const block of npc.schedule) {
      if (block.private) continue;
      let list = index.get(block.sceneId);
      if (!list) {
        list = [];
        index.set(block.sceneId, list);
      }
      list.push({ npc, dayMask: block.dayMask, from: block.from, to: block.to, activity: block.activity });
    }
  }
  sceneIndex = index;
  return index;
}

/** 某场景在某星期几（0=周一）某分钟的在场者（查表，无抽签） */
export function presentAt(sceneId: string, weekday: number, minute: number): PresenceEntry[] {
  const list = rosterSceneIndex().get(sceneId);
  if (!list) return [];
  const bit = 1 << weekday;
  const out: PresenceEntry[] = [];
  for (const entry of list) {
    if ((entry.dayMask & bit) !== 0 && minute >= entry.from && minute < entry.to) out.push(entry);
  }
  return out;
}

/** 某 NPC 在某星期几某分钟的轨迹块（含私密块，状态栏/审计用） */
export function blockAt(npc: NpcDef, weekday: number, minute: number): ScheduleBlock | null {
  const bit = 1 << weekday;
  for (const block of npc.schedule) {
    if ((block.dayMask & bit) !== 0 && minute >= block.from && minute < block.to) return block;
  }
  return null;
}

/** 某 NPC 某星期几的全部轨迹块（按时间序） */
export function dayBlocksOf(npc: NpcDef, weekday: number): ScheduleBlock[] {
  const bit = 1 << weekday;
  return npc.schedule
    .filter((b) => (b.dayMask & bit) !== 0)
    .sort((a, b) => a.from - b.from);
}


/**
 * Wave48 轨迹覆写合并：覆写块切分并替换重叠的基础块，结果平铺无重叠。
 * 剧情阶段 scheduleOverride 与基础周轨迹合并求值（在场/行踪/简报共用）。
 */
export function mergedDayBlocks(
  base: ScheduleBlock[],
  overrides: ScheduleBlock[] | undefined,
  weekday: number,
): ScheduleBlock[] {
  const bit = 1 << weekday;
  const baseDay = base
    .filter((b) => (b.dayMask & bit) !== 0)
    .sort((a, b) => a.from - b.from);
  const overDay = (overrides ?? [])
    .filter((b) => (b.dayMask & bit) !== 0 && b.to > b.from)
    .sort((a, b) => a.from - b.from);
  if (overDay.length === 0) return baseDay;
  const out: ScheduleBlock[] = [];
  for (const block of baseDay) {
    let segments: Array<[number, number]> = [[block.from, block.to]];
    for (const over of overDay) {
      const nextSegs: Array<[number, number]> = [];
      for (const [from, to] of segments) {
        if (over.to <= from || over.from >= to) {
          nextSegs.push([from, to]);
          continue;
        }
        if (over.from > from) nextSegs.push([from, over.from]);
        if (over.to < to) nextSegs.push([over.to, to]);
      }
      segments = nextSegs;
    }
    for (const [from, to] of segments) out.push({ ...block, from, to });
  }
  out.push(...overDay.map((b) => ({ ...b })));
  return out.sort((a, b) => a.from - b.from);
}

/** 合并轨迹下某时刻的块（含私密块）；无覆写时等价 blockAt */
export function mergedBlockAt(
  npc: NpcDef,
  overrides: ScheduleBlock[] | undefined,
  weekday: number,
  minute: number,
): ScheduleBlock | null {
  return mergedDayBlocks(npc.schedule, overrides, weekday)
    .find((b) => minute >= b.from && minute < b.to) ?? null;
}

export interface TrajectoryRow {
  fromLabel: string;
  toLabel: string;
  sceneId: string;
  sceneName: string;
  current: boolean;
}

const clockLabel = (minute: number): string =>
  `${String(Math.floor(minute / 60) % 24).padStart(2, "0")}:${String(minute % 60).padStart(2, "0")}`;

/**
 * 行踪展示（用户 2026-12-23 口径）：仅重点 NPC（18-30岁女性容貌70+，core/key）且已遇见时返回；
 * 只给时段 + 地点名（无活动细节），私密在家块只显示小区/宿舍一带名称，
 * 不暴露精确栋层间。普通人或未遇见返回 null（状态栏无行踪）。
 */
export function trajectoryViewOf(
  npc: NpcDef,
  met: boolean,
  weekday: number,
  minute: number,
  /** Wave48 当前剧情阶段轨迹覆写（合并后时段+地点名随之更新） */
  scheduleOverride?: ScheduleBlock[],
): TrajectoryRow[] | null {
  if (!met || (npc.tier !== "core" && npc.tier !== "key")) return null;
  const rows: TrajectoryRow[] = [];
  for (const block of mergedDayBlocks(npc.schedule, scheduleOverride, weekday)) {
    let sceneName: string;
    let sceneId = block.sceneId;
    const sceneType = SCENES[block.sceneId]?.type;
    if (block.private || sceneType === "residence_interior" || sceneType === "dormitory") {
      // 在家：只显示住处一带（地址去掉栋层间），不暴露精确门牌
      sceneName = npc.homeAddress.replace(/\d+栋.*$/, "").replace(/\d+室$/, "") || "住处附近";
      sceneId = npc.homeSceneId;
    } else {
      sceneName = SCENES[block.sceneId]?.name ?? block.sceneId;
    }
    const current = minute >= block.from && minute < block.to;
    const last = rows[rows.length - 1];
    if (last && last.sceneId === sceneId && last.sceneName === sceneName && !current && !last.current) {
      last.toLabel = clockLabel(block.to);
      continue;
    }
    rows.push({
      fromLabel: clockLabel(block.from),
      toLabel: clockLabel(block.to),
      sceneId,
      sceneName,
      current,
    });
  }
  return rows;
}

// ---------------------------------------------------------------------------
// 人气探针（纯函数，脚本与测试共用）
// ---------------------------------------------------------------------------

export type SceneCategory =
  | "hotCommercial" | "hotLeisure" | "hotNight" | "shopFood" | "normalOther" | "downstairs" | "workStudy" | "privateRoom";

export function sceneCategoryOf(type: string): SceneCategory {
  if (["commercial_street", "mall", "supermarket"].includes(type)) return "hotCommercial";
  if (["park", "plaza", "library", "stadium", "canteen"].includes(type)) return "hotLeisure";
  if (["bar", "internet_cafe", "billiards"].includes(type)) return "hotNight";
  if (type === "residential_building") return "downstairs";
  if (type === "residence_interior") return "privateRoom";
  if (["office", "office_lobby", "primary_school", "middle_school", "high_school", "vocational_school",
    "classroom", "factory_zone", "logistics_zone", "hospital_ward", "dormitory", "factory", "logistics"].includes(type)) {
    return "workStudy";
  }
  if (["restaurant", "convenience_store", "milk_tea", "cafe", "pharmacy", "compound_shop"].includes(type)) return "shopFood";
  return "normalOther";
}

export interface ProbeSlot {
  label: string;
  /** [weekday, minute][] 采样点 */
  samples: Array<[number, number]>;
}

export const PROBE_SLOTS: ProbeSlot[] = [
  { label: "工作日晚18-21", samples: [[2, 18 * 60 + 30], [2, 19 * 60 + 30], [2, 20 * 60 + 30]] },
  { label: "周六下午14-18", samples: [[5, 14 * 60 + 30], [5, 15 * 60 + 30], [5, 16 * 60 + 30], [5, 17 * 60 + 30]] },
  { label: "周五夜21-24", samples: [[4, 21 * 60 + 30], [4, 22 * 60 + 30], [4, 23 * 60 + 30]] },
  { label: "深夜0-6", samples: [[2, 30], [2, 90], [2, 150], [2, 210], [2, 270], [2, 330]] },
];

export interface ProbeResult {
  /** slotLabel → districtId → category → 平均每场景在场人数 */
  bySlotDistrictCategory: Record<string, Record<string, Partial<Record<SceneCategory, number>>>>;
  /** slotLabel → category → 全市平均 */
  bySlotCategory: Record<string, Partial<Record<SceneCategory, number>>>;
  /** 深夜全市平均在外人数（非私密块在场总数） */
  deepNightOut: number;
  /** 每场景周内有人采样占比（30 分钟采样 336 点） */
  sceneCoverage: Map<string, number>;
}

export function probePopulation(): ProbeResult {
  const scenes = Object.values(SCENES);
  const bySlotDistrictCategory: ProbeResult["bySlotDistrictCategory"] = {};
  const bySlotCategory: ProbeResult["bySlotCategory"] = {};
  let deepNightOut = 0;

  for (const slot of PROBE_SLOTS) {
    const districtAgg = new Map<string, Map<SceneCategory, { sum: number; scenes: number }>>();
    const cityAgg = new Map<SceneCategory, { sum: number; scenes: number }>();
    let outSum = 0;
    for (const scene of scenes) {
      const cat = sceneCategoryOf(scene.type);
      let total = 0;
      for (const [weekday, minute] of slot.samples) total += presentAt(scene.id, weekday, minute).length;
      const avg = total / slot.samples.length;
      if (cat !== "privateRoom") outSum += avg;
      const dMap = districtAgg.get(scene.districtId) ?? new Map();
      districtAgg.set(scene.districtId, dMap);
      const dAgg = dMap.get(cat) ?? { sum: 0, scenes: 0 };
      dAgg.sum += avg; dAgg.scenes += 1; dMap.set(cat, dAgg);
      const cAgg = cityAgg.get(cat) ?? { sum: 0, scenes: 0 };
      cAgg.sum += avg; cAgg.scenes += 1; cityAgg.set(cat, cAgg);
    }
    bySlotDistrictCategory[slot.label] = Object.fromEntries(
      [...districtAgg.entries()].map(([districtId, cats]) => [
        districtId,
        Object.fromEntries([...cats.entries()].map(([cat, agg]) => [cat, agg.sum / agg.scenes])),
      ]),
    );
    bySlotCategory[slot.label] = Object.fromEntries(
      [...cityAgg.entries()].map(([cat, agg]) => [cat, agg.sum / agg.scenes]),
    );
    if (slot.label === "深夜0-6") deepNightOut = outSum;
  }

  const sceneCoverage = new Map<string, number>();
  for (const scene of scenes) {
    let occupied = 0;
    for (let weekday = 0; weekday < 7; weekday += 1) {
      for (let minute = 0; minute < 1440; minute += 30) {
        if (presentAt(scene.id, weekday, minute).length > 0) occupied += 1;
      }
    }
    sceneCoverage.set(scene.id, occupied / 336);
  }

  return { bySlotDistrictCategory, bySlotCategory, deepNightOut, sceneCoverage };
}

// ---------------------------------------------------------------------------
// 员工派生池（用户 2026-12-23 拍板）：名单外派生 NPC 额外 500 名员工保留派生，
// 总人口 = 固定名单 6,000 + 员工 500。创业员工/房东/室友等派生角色从此池取人；
// 年龄趋近 18-30 生成，18-30 岁容貌>69 女性即重点（行踪/剧情框架同重点口径），
// 其余普通人。确定性种子派生（所有存档同一批员工），不进场景在场索引，
// 入职后由创业系统决定其工作场景；轨迹为入职前日常（家/常去/休闲）。
// ---------------------------------------------------------------------------

export const EMPLOYEE_POOL_SIZE = 500;
export const EMPLOYEE_POOL_SEED = "wave45-employee-pool-v1";

const EMP_SURNAMES = "王李张刘陈杨黄周吴徐孙胡朱高林何郭马罗梁宋郑谢韩唐冯于董萧程曹袁邓许傅沈曾彭吕苏卢蒋蔡贾丁魏薛叶阎余潘杜戴夏钟汪田任姜范方石姚谭廖邹熊金陆郝孔白崔康毛邱秦江史顾侯邵孟龙万段雷钱汤尹黎易常武莫贺赖龚文".split("");
const EMP_GIVEN_F = ["晓彤", "思雨", "雨桐", "欣怡", "可馨", "诗涵", "梦琪", "佳怡", "雅婷", "晓萱", "雪婷", "玉洁", "秀兰", "春梅", "秋月", "冬雪", "晨曦", "晚霞", "清风", "清月", "婉清", "婉婷", "子涵", "梓萱", "语桐", "若溪", "一诺", "嘉欣", "美玲", "春燕", "玉梅", "桂芳", "小满", "知夏", "清越", "书瑶", "明溪", "南乔", "佳慧", "晓彤"];
const EMP_GIVEN_M = ["志强", "浩然", "子轩", "明杰", "建国", "伟东", "晓峰", "文博", "宇轩", "天佑", "嘉豪", "俊杰", "立新", "国栋", "卫东", "春生", "家乐", "子墨", "一鸣", "思远", "建军", "德明", "振华", "小刚", "明辉", "伟民", "守成", "福生", "永康", "子涵", "浩宇", "宇航", "子豪", "子睿", "子墨", "子轩", "浩然", "宇轩", "子涵", "子豪"];
const EMP_TITLES = ["店员", "服务员", "收银员", "导购", "客服", "文员", "销售", "厨师助理", "保洁", "保安", "快递员", "外卖骑手", "理货员", "前台", "学徒"];
const EMP_DISTRICTS: Array<[string, number]> = [
  ["downtown", 30], ["binjiang", 28], ["oldtown", 10], ["university", 6],
  ["anping", 12], ["linjiangtown", 9], ["liuxi", 5],
];

function empRng(seedText: string): () => number {
  let h = 2166136261;
  for (let i = 0; i < seedText.length; i += 1) {
    h ^= seedText.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  let state = h >>> 0;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function buildEmployeePool(): NpcDef[] {
  const rng = empRng(EMPLOYEE_POOL_SEED);
  const usedNames = new Set(NPC_ROSTER.map((n) => n.name));
  const scenesByDistrict = new Map<string, typeof SCENES[string][]>();
  for (const scene of Object.values(SCENES)) {
    const list = scenesByDistrict.get(scene.districtId) ?? [];
    list.push(scene);
    scenesByDistrict.set(scene.districtId, list);
  }
  const pickScene = (districtId: string, types: string[]): string => {
    const pool = (scenesByDistrict.get(districtId) ?? []).filter((s) => types.includes(s.type));
    const fallback = scenesByDistrict.get(districtId) ?? [];
    const list = pool.length > 0 ? pool : fallback;
    return list[Math.floor(rng() * list.length)]!.id;
  };
  const pool: NpcDef[] = [];
  for (let i = 0; i < EMPLOYEE_POOL_SIZE; i += 1) {
    const id = `npc_emp_${String(i + 1).padStart(4, "0")}`;
    const gender: "f" | "m" = rng() < 0.55 ? "f" : "m";
    // 年龄趋近 18-30：18-24 约40%、25-30 约35%、31-40 约18%、41-55 约7%
    const ageRoll = rng();
    const age = ageRoll < 0.4 ? 18 + Math.floor(rng() * 7)
      : ageRoll < 0.75 ? 25 + Math.floor(rng() * 6)
        : ageRoll < 0.93 ? 31 + Math.floor(rng() * 10)
          : 41 + Math.floor(rng() * 15);
    let name = "";
    for (let attempt = 0; attempt < 50 && !name; attempt += 1) {
      const surname = EMP_SURNAMES[Math.floor(rng() * EMP_SURNAMES.length)]!;
      const givenPool = gender === "f" ? EMP_GIVEN_F : EMP_GIVEN_M;
      const candidate = surname + givenPool[Math.floor(rng() * givenPool.length)]!;
      if (!usedNames.has(candidate)) name = candidate;
    }
    if (!name) name = `员工${i + 1}`;
    usedNames.add(name);
    // 容貌：18-30 女性分布使重点概率较高（>69 约六成），其余普通人 <70
    let appearance: number;
    if (gender === "f" && age >= 18 && age <= 30) {
      const roll = rng();
      appearance = roll < 0.38 ? 55 + Math.floor(rng() * 15)
        : roll < 0.72 ? 70 + Math.floor(rng() * 10)
          : roll < 0.93 ? 80 + Math.floor(rng() * 10)
            : 90 + Math.floor(rng() * 6);
    } else {
      appearance = 40 + Math.floor(rng() * 30);
    }
    const isKey = gender === "f" && age >= 18 && age <= 30 && appearance > 69;
    let districtId = "downtown";
    {
      let roll = rng() * 100;
      for (const [district, weight] of EMP_DISTRICTS) {
        roll -= weight;
        if (roll <= 0) { districtId = district; break; }
      }
    }
    const title = EMP_TITLES[Math.floor(rng() * EMP_TITLES.length)]!;
    const homeSceneId = pickScene(districtId, ["residential_building", "dormitory"]);
    const hangouts = [
      pickScene(districtId, ["commercial_street", "mall", "park", "plaza"]),
      pickScene(districtId, ["restaurant", "milk_tea", "cafe", "convenience_store"]),
      pickScene(districtId, ["supermarket", "library", "stadium", "park"]),
    ];
    const workSceneId = pickScene(districtId, ["commercial_street", "mall", "restaurant", "convenience_store", "office"]);
    const wake = 420 + Math.floor(rng() * 60);
    const eveningScene = hangouts[Math.floor(rng() * hangouts.length)]!;
    const schedule: ScheduleBlock[] = [
      { dayMask: 0b1111111, from: 0, to: wake, sceneId: homeSceneId, activity: "在家睡觉", private: true },
      { dayMask: 0b0011111, from: wake, to: 540, sceneId: homeSceneId, activity: "在家休息", private: true },
      { dayMask: 0b0011111, from: 540, to: 720, sceneId: workSceneId, activity: "在上班", private: false },
      { dayMask: 0b0011111, from: 720, to: 780, sceneId: hangouts[1]!, activity: "午休吃饭", private: false },
      { dayMask: 0b0011111, from: 780, to: 1080, sceneId: workSceneId, activity: "在上班", private: false },
      { dayMask: 0b0011111, from: 1080, to: 1260, sceneId: eveningScene, activity: "下班后逛逛", private: false },
      { dayMask: 0b0011111, from: 1260, to: 1440, sceneId: homeSceneId, activity: "在家休息", private: true },
      { dayMask: 0b1100000, from: wake, to: 840, sceneId: homeSceneId, activity: "在家休息", private: true },
      { dayMask: 0b1100000, from: 840, to: 1080, sceneId: hangouts[0]!, activity: "周末出门逛逛", private: false },
      { dayMask: 0b1100000, from: 1080, to: 1260, sceneId: hangouts[1]!, activity: "和朋友聚会", private: false },
      { dayMask: 0b1100000, from: 1260, to: 1440, sceneId: homeSceneId, activity: "在家休息", private: true },
    ];
    const def: NpcDef = {
      id,
      name,
      gender,
      age,
      appearance,
      districtId,
      tier: isKey ? "key" : "common",
      archetype: "service",
      title,
      homeSceneId,
      homeAddress: `${SCENES[homeSceneId]?.name ?? "住处"}一带`,
      homeExact: false,
      workSceneId,
      workLabel: SCENES[workSceneId]?.name ?? "待入职",
      hangoutSceneIds: hangouts,
      personality: "踏实肯干，正在找一份稳定的工作",
      background: `住在${SCENES[homeSceneId]?.name ?? "附近"}一带，想找一份${title}的工作。休息时喜欢去附近逛逛。`,
      birthday: `${String(1 + Math.floor(rng() * 12)).padStart(2, "0")}-${String(1 + Math.floor(rng() * 28)).padStart(2, "0")}`,
      relations: [],
      schedule,
    };
    if (isKey) {
      def.giftPref = ["flower", "book", "snack", "perfume", "toy", "tea"][Math.floor(rng() * 6)]!;
      def.plotId = null;
      def.plotStage = 0;
    }
    pool.push(def);
  }
  return pool;
}

let employeePool: NpcDef[] | null = null;

/** 员工派生池（500 人，懒构建；创业员工/房东/室友等派生角色从此取人） */
export function employeePoolOf(): NpcDef[] {
  if (!employeePool) employeePool = buildEmployeePool();
  return employeePool;
}

export function employeeDefOf(npcId: string): NpcDef | null {
  if (!npcId.startsWith("npc_emp_")) return null;
  return employeePoolOf().find((n) => n.id === npcId) ?? null;
}
