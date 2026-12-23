/**
 * 存档惰性迁移：Wave44 地点瘦身（worldVersion=2，旧 sceneId 别名 →
 * 瘦身后 sceneId）+ Wave49 固定名单（worldVersion=3，旧生成式 NPC
 * 关系清零，林晓雨/苏晚晴与派生房东/室友/员工保留）。
 * 读档时（loadSaveAndPlayer）执行一次，flags.worldVersion 标记，幂等。
 * 覆盖：players 站位/住处、flags 内嵌引用（lease/ownedHome 门牌场景、
 * employment/business 工作地点等任意深度的 sceneId 字符串）、
 * scene_states 合并去重、player_schedule、npc_memories、
 * npc_states.flags.followUps；进行中的剧情会话若现场场景被删则直接结束
 * （摘要保留）。住房/工作/金钱本身不丢：租约/房贷/账单字段不动，
 * doorName 门牌文本保留。
 */
import { SCENE_ALIASES, resolveSceneAlias } from "../content/places.ts";

export const WORLD_VERSION = 3;
const DISTRICT_IDS = new Set([
  "oldtown", "university", "downtown", "binjiang", "anping", "linjiangtown", "liuxi",
]);

/** 任意 JSON 深拷贝并把等于旧 sceneId 的字符串/键别名化 */
export function remapSceneIdsDeep<T>(value: T): T {
  if (typeof value === "string") {
    return (SCENE_ALIASES[value] ? resolveSceneAlias(value) : value) as T;
  }
  if (Array.isArray(value)) return value.map((v) => remapSceneIdsDeep(v)) as T;
  if (value && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      const key = SCENE_ALIASES[k] ? resolveSceneAlias(k) : k;
      out[key] = remapSceneIdsDeep(v);
    }
    return out as T;
  }
  return value;
}

/** Wave46 删除系统遗留 flags：战斗/通缉/拘留/拾取/偷窃旧字段读档时清理 */
export const LEGACY_SYSTEM_FLAG_KEYS = [
  "combat", "wanted", "policeVisit", "policeCombat", "record",
  "detainedUntilDay", "pickupTaken", "stolen",
] as const;

export function stripLegacySystemFlags(flags: Record<string, unknown>): Record<string, unknown> {
  const next = { ...flags };
  for (const k of LEGACY_SYSTEM_FLAG_KEYS) delete next[k];
  const equipment = next.equipment;
  if (equipment && typeof equipment === "object" && !Array.isArray(equipment)) {
    const eq = { ...(equipment as Record<string, unknown>) };
    delete eq.weapon;
    next.equipment = eq;
  }
  return next;
}

/** players.flags 迁移：深别名 + 旧片区通行证作废（新证按具体地点）+ 版本标记 */
export function migratePlayerFlags(flags: Record<string, unknown>): Record<string, unknown> {
  const next = stripLegacySystemFlags(remapSceneIdsDeep(flags));
  const passes = next.accessPasses;
  if (passes && typeof passes === "object" && !Array.isArray(passes)) {
    const kept: Record<string, number> = {};
    for (const [k, v] of Object.entries(passes as Record<string, unknown>)) {
      const placePart = k.split(":").slice(1).join(":");
      if (DISTRICT_IDS.has(placePart)) continue; // Wave 39 按片区发的旧证作废
      if (typeof v === "number") kept[k] = v;
    }
    next.accessPasses = kept;
  }
  next.worldVersion = WORLD_VERSION;
  return next;
}

export function needsWorldMigration(flags: Record<string, unknown>): boolean {
  return flags.worldVersion !== WORLD_VERSION;
}

/** Wave49：从存档出现过的 npcId 里挑出要清零的旧 NPC（去重、保序） */
export function npcIdsToClear(
  npcIds: Iterable<string>,
  keep: (npcId: string) => boolean,
): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  for (const id of npcIds) {
    if (!id || seen.has(id) || keep(id)) continue;
    seen.add(id);
    out.push(id);
  }
  return out;
}
