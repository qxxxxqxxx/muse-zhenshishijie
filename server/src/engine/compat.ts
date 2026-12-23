/**
 * 存档兼容基线（Wave 8）：旧版存档行形状 → 现行读取路径的纯函数补掷/回填。
 * 后续每 Wave 新增玩家/存档字段时在此登记默认值，兼容测试复用本模块断言老档不崩。
 */
import { PLAYER_HOME_SCENE_ID, PLAYER_HOUSING_ID } from "../content/balance.ts";
import { SCENES } from "../content/world.ts";
import { resolveSceneAlias } from "../content/places.ts";
import { normalizeStatsState, seedPlayerStats, type PlayerStatsState } from "./stats.ts";

export interface LegacyPlayerShape {
  homeSceneId?: string | null;
  housingId?: string | null;
  money?: number | null;
  energy?: number | null;
  satiety?: number | null;
  mood?: number | null;
  health?: number | null;
  reputation?: number | null;
  currentSceneId?: string | null;
  gameMinute?: number | null;
  flags?: string | null;
  knowledge?: number | null;
  charm?: number | null;
  physique?: number | null;
  agility?: number | null;
}

export interface NormalizedPlayerShape {
  homeSceneId: string;
  housingId: string;
  money: number;
  energy: number;
  satiety: number;
  mood: number;
  health: number;
  reputation: number;
  currentSceneId: string;
  gameMinute: number;
  flags: Record<string, unknown>;
  /** Wave 12 五维：flags.stats 合法则沿用，老档按旧列+种子补掷 */
  stats: PlayerStatsState;
  /** Wave 12 穿戴：flags.equipment（槽位→inventory 行 id），坏数据回空 */
  equipment: Record<string, number>;
}

function num(value: number | null | undefined, fallback: number): number {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

/** 旧档玩家行归一化：缺字段/空住处/坏 flags JSON 全部回填默认值，不抛错。seed 用于五维补掷。 */
export function normalizeLegacyPlayer(player: LegacyPlayerShape, seed = ""): NormalizedPlayerShape {
  let flags: Record<string, unknown> = {};
  if (typeof player.flags === "string" && player.flags) {
    try {
      const parsed = JSON.parse(player.flags) as unknown;
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        flags = parsed as Record<string, unknown>;
      }
    } catch {
      flags = {};
    }
  }
  const homeAlias = player.homeSceneId ? resolveSceneAlias(player.homeSceneId) : null;
  const homeSceneId = homeAlias && SCENES[homeAlias] ? homeAlias : PLAYER_HOME_SCENE_ID;
  const currentAlias = player.currentSceneId ? resolveSceneAlias(player.currentSceneId) : null;
  const currentSceneId =
    currentAlias && SCENES[currentAlias] ? currentAlias : "scene_oldtown_street";
  return {
    homeSceneId,
    housingId: player.housingId ?? PLAYER_HOUSING_ID,
    money: num(player.money, 1200),
    energy: num(player.energy, 80),
    satiety: num(player.satiety, 70),
    mood: num(player.mood, 60),
    health: num(player.health, 100),
    reputation: num(player.reputation, 0),
    currentSceneId,
    gameMinute: num(player.gameMinute, 480),
    flags,
    stats:
      normalizeStatsState(flags.stats) ??
      seedPlayerStats(seed, {
        knowledge: player.knowledge,
        charm: player.charm,
        physique: player.physique,
        agility: player.agility,
      }),
    equipment: normalizeEquipmentFlags(flags.equipment),
  };
}

/** flags.equipment 任意形状 → {槽位: inventory 行 id}，只保留合法槽位与正整数。 */
export function normalizeEquipmentFlags(raw: unknown): Record<string, number> {
  const out: Record<string, number> = {};
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return out;
  for (const slot of ["head", "torso", "legs", "feet", "accessory"]) {
    const v = (raw as Record<string, unknown>)[slot];
    if (typeof v === "number" && Number.isInteger(v) && v > 0) out[slot] = v;
  }
  return out;
}

export interface LegacySaveShape {
  adultMode?: number | boolean | null;
  seed?: string | null;
}

/** 旧档 saves 行归一化：adult_mode 缺失默认开（与现行建档一致），seed 缺失给空串由上层处理。 */
export function normalizeLegacySave(save: LegacySaveShape): { adultMode: boolean; seed: string } {
  return {
    adultMode: save.adultMode === undefined || save.adultMode === null ? true : Boolean(save.adultMode),
    seed: typeof save.seed === "string" ? save.seed : "",
  };
}
