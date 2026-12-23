// 临江日常 · 服务端 actions（Muse 空间形态：React 页面 ↔ actions ↔ SQLite/Drizzle）
//
// 分工（结构保证）：
// - 规则引擎（server/src/engine/story）负责判定、掷骰、数值、位置、记忆事实；
// - AI 只做两件事：① 结算后把本回合写成 Galgame 分页文字（narration / purpose=story_turn）；
//   ② 可选写一句 ≤60 字的记忆短句（必须通过事实校验）。AI 不能改任何数值或状态。
// - AI 接入只用固定三接口：enqueue（内部入队）/ getPendingAiRequests（Muse 轮询认领）/ submitAiResult（Muse 写回）。
//   120 秒超时或校验不通过 → 页面继续显示模板页，离线可玩。
// - 剧情每一步都站在真实地图锚点（content/world.ts）上；exitStory 时玩家落回最近的真实场景。

import { defineAction, z, type ActionsModule, type Ctx } from "@hatch/space-sdk";
import { and, asc, desc, eq, inArray } from "drizzle-orm";
import * as schema from "./schema.ts";
import { Rng, mix32, seededRandom } from "./engine/rng.ts";
import { dayIndex, formatDate, formatDayTime, isWeekend, minuteOfDay, weekdayOf } from "./engine/time.ts";
import { ANCHORS, SCENES } from "./content/world.ts";
import { ITEMS, WORK_ITEMS } from "./content/items.ts";
import {
  SKILLS,
  STAT_KEY_OF_LABEL,
  npcProfessionOf,
  professionMatchesSceneType,
  professionOf,
  professionsBySkill,
  professionsForScene,
  skillOf,
  type ProfessionDef,
} from "./content/professions.ts";
import { PHONE_ASSET_MANIFEST } from "./content/phoneAssetManifest.ts";
import { APPICON_ASSET_MANIFEST } from "./content/appiconManifest.ts";
import {
  AGENCY_FEE,
  SCALE_NAMES,
  addSkillExp,
  agencyJobsForDay,
  bossJobsForDay,
  businessDaySettlement,
  businessDailyFixedCost,
  businessProjectOf,
  expandCostOf,
  expSpanOf,
  feedPostsForDay,
  interviewChance,
  interviewRoll,
  isWorkDay,
  normalizeBusiness,
  normalizeEmployment,
  normalizeSkills,
  sceneJobsForDay,
  shiftPerformance,
  shiftWage,
  skillLevelOf,
  skillTitleOf,
  type BusinessState,
  type EmploymentState,
  type SkillsState,
} from "./engine/work.ts";
import { BILL_LABELS, PLAYER_HOME_SCENE_ID, STARTING_MONEY, WAIT_OPTIONS } from "./content/balance.ts";
import { normalizeEquipmentFlags, normalizeLegacyPlayer } from "./engine/compat.ts";
import {
  STAT_KEYS,
  STAT_LABELS,
  addStatExp,
  derivedOf,
  expForNext,
  normalizeStatsState,
  seedPlayerStats,
  type PlayerStatsState,
  type StatKey,
} from "./engine/stats.ts";
import {
  EQUIP_SLOTS,
  SLOT_LABELS,
  equipmentOf,
  type EquipmentDef,
  type EquipSlot,
} from "./content/equipment.ts";
import {
  canRepairAt,
  effectiveStats,
  equipmentStockAt,
  exerciseAt,
  repairCost,
  shopKindsAtScene,
  summarizeEquipment,
  type EquippedInstance,
} from "./engine/equipment.ts";
import { foodOf, foodsAtScene } from "./content/food.ts";
import { ACCESS_RULES, PASS_SCOPE_LABELS, checkAccess, passKey, placeIdOfScene, type PassScope } from "./content/access.ts";
import { LEGACY_SYSTEM_FLAG_KEYS, WORLD_VERSION, migratePlayerFlags, needsWorldMigration, npcIdsToClear, remapSceneIdsDeep, stripLegacySystemFlags } from "./engine/migrate.ts";
import {
  injuryAfterDay,
  isHospitalSceneType,
  normalizeInjury,
  type InjuryState,
} from "./engine/health.ts";
import {
  assertSceneFunction,
  sceneFunctionGate,
  sceneFunctionKinds,
  sceneFunctionsOf,
  type SceneFunctionKind,
} from "./engine/scene-actions.ts";
import {
  applySleepRecovery,
  applyTimeDecay,
  billScheduleForDay,
  clampStat,
  crossedDays,
  loanDueForDay,
  needFlags,
  settleOverdueFlags,
  sleepPlan,
} from "./engine/life.ts";
import { avatarIdOf, spriteIdOf, bgIdOf, generateNpcProfile, type NpcProfile } from "./engine/npc/profile.ts";
import {
  agencyListings,
  allListings,
  cheapestUpfront,
  depositSettlement,
  feedListings,
  guideSteps,
  homelessSleepOptions,
  homelessSleepOutcome,
  leaseUpfront,
  listingById,
  normalizeLease,
  rentOverdueStage,
  roommateConflictForDay,
  type LeaseState,
  type RentalListing,
} from "./engine/rent.ts";
import { getScenePresence, glowOf, makePresencePerson } from "./engine/npc/presence.ts";
import { isRosterOrDerivedNpcId, mergedBlockAt, npcDefOf, trajectoryViewOf } from "./content/npc-roster.ts";
import { plotDefFor, TEST_PLOT_NPC_ID } from "./content/plots.ts";
import {
  confirmPlotChoice as confirmPlotChoiceRule,
  currentOverrideOf,
  evaluatePlotTrigger,
  initialPlotState,
  normalizePlotState,
  plotBriefOf,
  plotViewOf,
  vehicleTierOf,
  type PlotAdvanceResult,
  type PlotDef,
  type PlotEvalContext,
  type PlotState,
  type PlotTriggerOn,
} from "./engine/plot.ts";
import {
  FURNITURE_ITEMS,
  GIFTS,
  MORTGAGE_ANNUAL_RATE,
  STAGE_LABELS,
  daysUntilBirthday,
  evaluateGoals,
  festivalOfDay,
  festivalWageFactor,
  furnitureBonuses,
  furnitureOf,
  giftAffection,
  giftOf,
  houseById,
  houseSellQuote,
  housesForSale,
  milestoneEvent,
  mortgageMonthly,
  nextFestival,
  normalizeFurniture,
  normalizeOwnedHome,
  relationStageOf,
  stageRank,
  type GoalInput,
  type HouseListing,
  type OwnedHomeState,
  type RelationStage,
} from "./engine/life-deep.ts";
import { districtLabel, walkMinutes } from "./engine/movement.ts";
import { buildExportSummary } from "./engine/settings.ts";
import {
  WORLD_NODE_ID, breadcrumbOf, layoutOf, nodeOfScene, placeChildren, placeNode, resolveSceneAlias,
} from "./content/places.ts";
import { SEED_ASSETS } from "./content/seedAssets.ts";
import { MAP_ASSET_MANIFEST, mapAssetFallbackKeysForNode, mapAssetKeyForNode, mapAssetKeysForNode, mapCategoryOf } from "./content/mapAssets.ts";
import { MAP_ASSET_PROMPTS } from "./content/mapPrompts.ts";
import { AVATAR_ASSET_MANIFEST } from "./content/avatarManifest.ts";
import { SPRITE_ASSET_MANIFEST } from "./content/spriteManifest.ts";
import { BG_ASSET_MANIFEST } from "./content/bgManifest.ts";
import { HERO_ASSET_MANIFEST, HERO_LOOKS } from "./content/heroManifest.ts";
import { HIGHSCORE_ASSET_MANIFEST } from "./content/highscoreManifest.ts";
import { ORDINARY_ASSET_MANIFEST } from "./content/ordinaryManifest.ts";
import { defaultHeroFlags, heroLookOf, isHeroBgId, isHeroSpriteId } from "./engine/hero.ts";
import { AVATAR_ASSET_PROMPTS } from "./content/avatarPrompts.ts";
import { buildSceneImagePrompt } from "./content/imagePrompts.ts";
import {
  sceneBgAssetId,
  sceneImageIdempotencyKey,
  validateImageResult,
} from "./engine/assets.ts";
import {
  downPaymentFor,
  monthlyPaymentFor,
  nextLoanDueDay,
  transportPlans,
  type TransportMode,
  type TransportPlan,
} from "./engine/transport.ts";
import {
  CAR_INSURANCE_MONTHLY,
  LOAN_ANNUAL_RATE,
  LOAN_EXAMPLE_MONTHS,
  LOAN_KIND,
  LOAN_MONTHS_OPTIONS,
  VEHICLE_BILL_CYCLE_DAYS,
  VEHICLE_MODELS,
  vehicleModelOf,
} from "./content/vehicles.ts";
import { parseIntent } from "./engine/story/parser.ts";
import { exitStory as exitStoryState, previewAction, resolveAction } from "./engine/story/engine.ts";
import {
  anchorName,
  buildStoryState,
  resolveStartAnchor,
  sceneName,
  type PlayerSeed,
} from "./engine/story/world.ts";
import {
  buildFreeTurnPayload,
  buildStoryTurnPayload,
  STORY_TURN_TIMEOUT_SEC,
  storyTierLabel,
  validateNarrationResult,
  validateStoryTurnResult,
} from "./engine/story/aiTurn.ts";
import {
  buildOfflineFreePages,
  memoryKindOfSocial,
  sanitizeSocial,
  SOFT_KIND_LABEL,
  validateFreeTurnResult,
} from "./engine/story/freeform.ts";
import { formatMemoriesForPrompt, validateMemorySentence } from "./engine/story/memory.ts";
import {
  CHAT_PLAYER_TEXT_MAX,
  CHAT_REPLY_MAX_CHARS,
  CHAT_REPLY_TIMEOUT_SEC,
  chatMemoryText,
  templateChatReply,
  validateChatReplyResult,
} from "./engine/chat.ts";
import {
  BANK_ANNUAL_RATE,
  LIBRARY_BOOKS,
  LIBRARY_FINE_PER_DAY,
  LIBRARY_LOAN_DAYS,
  LIBRARY_MAX_ACTIVE,
  activeLoans,
  bankDeposit,
  bankWithdraw,
  borrowBookRule,
  normalizeBankState,
  normalizeLibraryState,
  overdueFine,
  returnBookRule,
  settleBankInterest,
} from "./engine/bank-library.ts";
import {
  buildChatBrief,
  buildTavernBrief,
  characterCardOf,
  fallbackCardOf,
  plotStageBriefOf,
  trajectoryContextOf,
} from "./engine/story/brief.ts";
import type {
  MemoryRecord,
  NpcRuntime,
  SessionState,
  StoryIntent,
  StoryState,
  TurnResolution,
} from "./engine/story/types.ts";

const nowMs = () => Date.now();

function parseJson<T>(text: string | null | undefined, fallback: T): T {
  if (!text) return fallback;
  try {
    return JSON.parse(text) as T;
  } catch {
    return fallback;
  }
}

function randomId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
}

function tierLabel(tier: string | null | undefined): string {
  return tier ? storyTierLabel(tier) : "直接成功";
}

interface ProposalView {
  text: string;
  verb: string;
  summary: string;
  chance: number;
  chanceLabel: string;
  modifiers: Array<{ label: string; delta: number }>;
}

function proposalOf(
  text: string,
  intent: StoryIntent,
  preview: {
    summary?: string;
    chance?: number;
    chanceLabel?: string;
    modifiers?: Array<{ label: string; delta: number }>;
  },
): ProposalView {
  return {
    text,
    verb: intent.verb,
    summary: preview.summary ?? "",
    chance: preview.chance ?? 100,
    chanceLabel: preview.chanceLabel ?? "直接成功",
    modifiers: preview.modifiers ?? [],
  };
}

const proposalShape = z.object({
  text: z.string(),
  verb: z.string(),
  summary: z.string(),
  chance: z.number(),
  chanceLabel: z.string(),
  modifiers: z.array(z.object({ label: z.string(), delta: z.number() })),
});

// ---------------------------------------------------------------------------
// 行 → 领域对象 & 同步辅助
// ---------------------------------------------------------------------------

async function syncNpcState(
  ctx: Ctx,
  saveId: number,
  npcId: string,
  patch: { met?: boolean; flags?: Record<string, unknown>; talkDay?: number },
): Promise<void> {
  const db = ctx.db<typeof schema>();
  const [row] = await db
    .select()
    .from(schema.npcStates)
    .where(and(eq(schema.npcStates.saveId, saveId), eq(schema.npcStates.npcId, npcId)))
    .limit(1);
  if (!row) {
    await db.insert(schema.npcStates).values({
      saveId,
      npcId,
      met: patch.met ? 1 : 0,
      flags: JSON.stringify(patch.flags ?? {}),
      lastTalkDay: patch.talkDay ?? null,
    });
    return;
  }
  const oldFlags = parseJson<Record<string, unknown>>(row.flags, {});
  await db
    .update(schema.npcStates)
    .set({
      met: patch.met ? 1 : row.met,
      flags: JSON.stringify({ ...oldFlags, ...(patch.flags ?? {}) }),
      lastTalkDay: patch.talkDay ?? row.lastTalkDay,
      updatedAt: nowMs(),
    })
    .where(eq(schema.npcStates.id, row.id));
}

/** 把剧情态里的玩家数值 / 位置 / 伤势写回 players 表；剧情推进的时间同样走需求衰减与跨天结算 */
async function syncPlayerFromState(ctx: Ctx, saveId: number, state: StoryState): Promise<void> {
  const db = ctx.db<typeof schema>();
  const [player] = await db.select().from(schema.players).where(eq(schema.players.saveId, saveId)).limit(1);
  if (!player) return;
  const anchor = state.anchors[state.player.loc];
  const flags = parseJson<Record<string, unknown>>(player.flags, {});
  flags.injuries = state.player.injuries;
  if (state.flags.fainted === true) flags.fainted = true;
  const elapsed = Math.max(0, state.minute - player.gameMinute);
  const decayed = applyTimeDecay({ satiety: player.satiety, energy: player.energy }, elapsed);
  await db
    .update(schema.players)
    .set({
      money: state.player.money,
      health: Math.max(0, Math.round(state.player.stats.health)),
      physique: Math.round(state.player.stats.physique),
      agility: Math.round(state.player.stats.agility),
      nerve: Math.round(state.player.stats.nerve),
      charm: Math.round(state.player.stats.charm),
      knowledge: Math.round(state.player.stats.intellect),
      satiety: decayed.satiety,
      energy: decayed.energy,
      gameMinute: state.minute,
      currentSceneId: anchor ? anchor.sceneId : player.currentSceneId,
      flags: JSON.stringify(flags),
    })
    .where(eq(schema.players.id, player.id));
  if (elapsed > 0) {
    await rolloverIfNeeded(ctx, saveId, player, player.gameMinute, state.minute);
  }
}

function npcConditionFlags(state: StoryState, npcId: string): Record<string, unknown> {
  const npc = state.npcs[npcId];
  if (!npc) return {};
  return {
    story: {
      loc: npc.loc,
      anchorName: state.anchors[npc.loc]?.name ?? npc.loc,
      conscious: npc.condition.conscious,
    },
  };
}

function summarizeState(state: StoryState) {
  const anchor = state.anchors[state.player.loc];
  return {
    player: {
      name: state.player.name,
      money: state.player.money,
      loc: state.player.loc,
      anchorName: anchor?.name ?? "",
      health: state.player.stats.health,
      injuries: state.player.injuries,
    },
    npcs: Object.values(state.npcs).map((n) => ({
      id: n.id,
      name: n.name,
      title: n.title,
      loc: n.loc,
      locName: state.anchors[n.loc]?.name ?? "",
      condition: { conscious: n.condition.conscious },
    })),
    anchors: Object.values(state.anchors).map((a) => ({
      id: a.id,
      name: a.name,
      sceneId: a.sceneId,
      areaId: a.areaId ?? a.sceneId,
      indoor: a.indoor,
    })),
  };
}

async function loadOwnedSession(
  ctx: Ctx,
  sessionId: string,
): Promise<{ session: typeof schema.storySessions.$inferSelect; state: SessionState }> {
  const db = ctx.db<typeof schema>();
  const [session] = await db
    .select()
    .from(schema.storySessions)
    .where(eq(schema.storySessions.id, sessionId))
    .limit(1);
  if (!session) throw new Error("找不到这段剧情。");
  const state = parseJson<SessionState>(session.stateJson, null as unknown as SessionState);
  if (!state || !state.anchors) throw new Error("剧情现场数据损坏。");
  return { session, state };
}

type SaveRow = typeof schema.saves.$inferSelect;
type PlayerRow = typeof schema.players.$inferSelect;
type BillRow = typeof schema.bills.$inferSelect;

async function loadSaveAndPlayer(ctx: Ctx, saveId: number) {
  const db = ctx.db<typeof schema>();
  const [save] = await db.select().from(schema.saves).where(eq(schema.saves.id, saveId)).limit(1);
  if (!save) throw new Error("存档不存在。");
  const [player] = await db.select().from(schema.players).where(eq(schema.players.saveId, saveId)).limit(1);
  if (!player) throw new Error("存档里没有主角数据。");
  return { save, player: await migrateWorld(ctx, player) };
}

/**
 * 惰性迁移（worldVersion<3 时读档执行一次，幂等）：
 * Wave44 地点瘦身：站位/住处/flags 内嵌引用走别名表；scene_states 合并
 * 去重；日程/记忆/进行中剧情会话现场被删则结束。住房与工作不丢。
 * Wave49 固定名单：旧生成式 NPC 关系清零（npc_states/messages/
 * npc_memories/story_sessions+turns/player_schedule/待处理 ai_requests），
 * 林晓雨/苏晚晴（名单内沿用旧 id）与派生房东/室友/员工保留。
 * 已是 v2 的存档重跑地点部分为幂等操作，只多做 NPC 清零。
 */
async function migrateWorld(ctx: Ctx, player: PlayerRow): Promise<PlayerRow> {
  const flags = parseJson<Record<string, unknown>>(player.flags, {});
  if (!needsWorldMigration(flags)) {
    // Wave46：战斗/通缉等删除系统的遗留 flags 读档清理（幂等）
    const hasLegacy = LEGACY_SYSTEM_FLAG_KEYS.some((k) => k in flags)
      || (flags.equipment && typeof flags.equipment === "object"
        && "weapon" in (flags.equipment as Record<string, unknown>));
    if (!hasLegacy) return player;
    const cleaned = stripLegacySystemFlags(flags);
    const db = ctx.db<typeof schema>();
    await db.update(schema.players).set({ flags: JSON.stringify(cleaned) }).where(eq(schema.players.id, player.id));
    return { ...player, flags: JSON.stringify(cleaned) };
  }
  const db = ctx.db<typeof schema>();
  const saveId = player.saveId;
  const currentSceneId = SCENES[resolveSceneAlias(player.currentSceneId)]
    ? resolveSceneAlias(player.currentSceneId)
    : "scene_oldtown_street";
  const homeSceneId = player.homeSceneId && SCENES[resolveSceneAlias(player.homeSceneId)]
    ? resolveSceneAlias(player.homeSceneId)
    : null; // 别名也救不回的死 id 置空，ensureHome 再回填，不留不可达住处
  const nextFlags = migratePlayerFlags(flags);
  await db.update(schema.players)
    .set({ currentSceneId, homeSceneId, flags: JSON.stringify(nextFlags) })
    .where(eq(schema.players.id, player.id));
  // scene_states：别名合并去重（visited 取或、lastEnteredAt 取最大）
  const sceneRows = await db.select().from(schema.sceneStates)
    .where(eq(schema.sceneStates.saveId, saveId));
  const merged = new Map<string, { visited: number; unlocked: number; lastEnteredAt: number | null }>();
  for (const row of sceneRows) {
    const sceneId = resolveSceneAlias(row.sceneId);
    if (!SCENES[sceneId]) continue;
    const prev = merged.get(sceneId);
    merged.set(sceneId, {
      visited: Math.max(prev?.visited ?? 0, row.visited),
      unlocked: Math.max(prev?.unlocked ?? 0, row.unlocked),
      lastEnteredAt: Math.max(prev?.lastEnteredAt ?? 0, row.lastEnteredAt ?? 0) || null,
    });
  }
  if (sceneRows.length > 0) {
    await db.delete(schema.sceneStates).where(eq(schema.sceneStates.saveId, saveId));
    for (const [sceneId, v] of merged) {
      await db.insert(schema.sceneStates).values({ saveId, sceneId, ...v });
    }
  }
  // player_schedule / npc_memories：sceneId 别名化
  const scheduleRows = await db.select().from(schema.playerSchedule)
    .where(eq(schema.playerSchedule.saveId, saveId));
  for (const row of scheduleRows) {
    if (row.sceneId && resolveSceneAlias(row.sceneId) !== row.sceneId) {
      await db.update(schema.playerSchedule)
        .set({ sceneId: resolveSceneAlias(row.sceneId) })
        .where(eq(schema.playerSchedule.id, row.id));
    }
  }
  const memoryRows = await db.select().from(schema.npcMemories)
    .where(eq(schema.npcMemories.saveId, saveId));
  for (const row of memoryRows) {
    if (resolveSceneAlias(row.sceneId) !== row.sceneId) {
      await db.update(schema.npcMemories)
        .set({ sceneId: resolveSceneAlias(row.sceneId) })
        .where(eq(schema.npcMemories.id, row.id));
    }
  }
  const npcRows = await db.select().from(schema.npcStates)
    .where(eq(schema.npcStates.saveId, saveId));
  for (const row of npcRows) {
    const rowFlags = parseJson<Record<string, unknown>>(row.flags, {});
    const remapped = remapSceneIdsDeep(rowFlags);
    if (JSON.stringify(remapped) !== JSON.stringify(rowFlags)) {
      await db.update(schema.npcStates)
        .set({ flags: JSON.stringify(remapped) })
        .where(eq(schema.npcStates.id, row.id));
    }
  }
  // 进行中的剧情会话：现场场景被瘦身删除 → 结束会话（摘要保留）；其余别名化
  const sessions = await db.select().from(schema.storySessions)
    .where(and(eq(schema.storySessions.saveId, saveId), eq(schema.storySessions.status, "open")));
  for (const session of sessions) {
    if (resolveSceneAlias(session.sceneId) !== session.sceneId) {
      await db.update(schema.storySessions)
        .set({ status: "closed", endedMinute: player.gameMinute, updatedAt: nowMs() })
        .where(eq(schema.storySessions.id, session.id));
    }
  }

  // Wave49 NPC 关系清零：收集各表出现过的旧 npcId，非名单/非派生者全删
  const [msgRows, sessionRowsAll, schedNpcRows] = await Promise.all([
    db.select({ npcId: schema.messages.npcId }).from(schema.messages)
      .where(eq(schema.messages.saveId, saveId)),
    db.select({ id: schema.storySessions.id, npcId: schema.storySessions.npcId })
      .from(schema.storySessions).where(eq(schema.storySessions.saveId, saveId)),
    db.select({ npcId: schema.playerSchedule.npcId }).from(schema.playerSchedule)
      .where(eq(schema.playerSchedule.saveId, saveId)),
  ]);
  const clearIds = npcIdsToClear(
    [
      ...npcRows.map((r) => r.npcId),
      ...memoryRows.map((r) => r.npcId),
      ...msgRows.map((r) => r.npcId),
      ...sessionRowsAll.map((r) => r.npcId),
      ...schedNpcRows.map((r) => r.npcId ?? ""),
    ],
    isRosterOrDerivedNpcId,
  );
  if (clearIds.length > 0) {
    const clearSet = new Set(clearIds);
    const deadSessionIds = sessionRowsAll.filter((r) => clearSet.has(r.npcId)).map((r) => r.id);
    if (deadSessionIds.length > 0) {
      await db.delete(schema.storyTurns).where(inArray(schema.storyTurns.sessionId, deadSessionIds));
      await db.delete(schema.storySessions).where(inArray(schema.storySessions.id, deadSessionIds));
    }
    await db.delete(schema.npcStates)
      .where(and(eq(schema.npcStates.saveId, saveId), inArray(schema.npcStates.npcId, clearIds)));
    await db.delete(schema.messages)
      .where(and(eq(schema.messages.saveId, saveId), inArray(schema.messages.npcId, clearIds)));
    await db.delete(schema.npcMemories)
      .where(and(eq(schema.npcMemories.saveId, saveId), inArray(schema.npcMemories.npcId, clearIds)));
    await db.delete(schema.playerSchedule)
      .where(and(eq(schema.playerSchedule.saveId, saveId), inArray(schema.playerSchedule.npcId, clearIds)));
    // 待处理 AI 请求 payload 里带旧 npcId 的一并作废，避免回填到已删关系
    const pendingAi = await db.select({ id: schema.aiRequests.id, payload: schema.aiRequests.payload })
      .from(schema.aiRequests)
      .where(and(
        eq(schema.aiRequests.saveId, saveId),
        inArray(schema.aiRequests.status, ["pending", "claimed"]),
      ));
    const deadAiIds = pendingAi
      .filter((r) => clearIds.some((id) => r.payload.includes(id)))
      .map((r) => r.id);
    if (deadAiIds.length > 0) {
      await db.delete(schema.aiRequests).where(inArray(schema.aiRequests.id, deadAiIds));
    }
  }
  await db.insert(schema.eventLog).values({
    saveId, gameMinute: player.gameMinute, type: "world_migration",
    text: "城市已整理更新：你所在位置、住处与工作地点已自动迁移；旧住户大多搬走，固定名单的新邻居们已入住。",
    dataJson: JSON.stringify({ worldVersion: WORLD_VERSION }),
  });
  ctx.invalidateQueries();
  return { ...player, currentSceneId, homeSceneId, flags: JSON.stringify(nextFlags) };
}


/** 旧存档 home_scene_id 为空时回填玩家住处（Wave 1） */
async function ensureHome(ctx: Ctx, player: PlayerRow): Promise<PlayerRow> {
  if (player.homeSceneId && SCENES[player.homeSceneId]) return player;
  // Wave 15：新档初始无房（flags.housingState=homeless）不回填；老档无标记才回填合租小屋
  const hflags = parseJson<Record<string, unknown>>(player.flags, {});
  if (hflags.housingState === "homeless") return player;
  const db = ctx.db<typeof schema>();
  const housingId = normalizeLegacyPlayer(player).housingId;
  await db
    .update(schema.players)
    .set({ homeSceneId: PLAYER_HOME_SCENE_ID, housingId })
    .where(eq(schema.players.id, player.id));
  return { ...player, homeSceneId: PLAYER_HOME_SCENE_ID, housingId };
}

/** Wave 15：住房账单口径（租约/无房/老档） */
function housingBillOptsOf(player?: PlayerRow): { housing: "legacy" | "homeless" | "lease"; utilitiesAmount?: number } {
  if (!player) return { housing: "legacy" };
  const flags = parseJson<Record<string, unknown>>(player.flags, {});
  const lease = normalizeLease(flags.lease);
  if (lease) return { housing: "lease", utilitiesAmount: lease.utilitiesMonthly };
  const owned = normalizeOwnedHome(flags.ownedHome);
  if (owned) return { housing: "lease", utilitiesAmount: owned.utilitiesMonthly };
  if (flags.housingState === "homeless" && !player.homeSceneId) return { housing: "homeless" };
  return { housing: "legacy" };
}

function billLabel(kind: string): string {
  return BILL_LABELS[kind] ?? kind;
}

function billView(row: BillRow) {
  return {
    id: row.id,
    kind: row.kind,
    amount: row.amount,
    dueGameDay: row.dueGameDay,
    dueText: `${formatDate(row.dueGameDay, true)}到期`,
    status: row.status,
    autoPay: row.autoPay !== 0,
  };
}

async function billsSummaryOf(ctx: Ctx, save: SaveRow, currentDay: number, player?: PlayerRow) {
  const db = ctx.db<typeof schema>();
  const rows = await db.select().from(schema.bills).where(eq(schema.bills.saveId, save.id));
  const unpaid = rows.filter((r) => r.status !== "paid");
  if (unpaid.length > 0) {
    const nextDueDay = Math.min(...unpaid.map((r) => r.dueGameDay));
    return {
      unpaidCount: unpaid.length,
      nextDueDay,
      nextDueAmount: unpaid.filter((r) => r.dueGameDay === nextDueDay).reduce((s, r) => s + r.amount, 0),
    };
  }
  const nextDueDay = (Math.floor(currentDay / 30) + 1) * 30;
  return {
    unpaidCount: 0,
    nextDueDay,
    nextDueAmount: billScheduleForDay(save.seed, 0, nextDueDay, housingBillOptsOf(player)).reduce((s, b) => s + b.amount, 0),
  };
}

async function notify(ctx: Ctx, saveId: number, kind: string, text: string, target: string | null = null) {
  const db = ctx.db<typeof schema>();
  await db.insert(schema.notifications).values({ saveId, kind, target, text });
}

export interface RolloverResult {
  bills: Array<{ kind: string; amount: number; paid: boolean }>;
  notifications: string[];
  reputationDelta: number;
}

/**
 * 跨天统一入口（Wave 1）：每跨过一个 0 点，对每个新 day 依次
 * 生成账期账单并自动扣/逾期 → 逾期声誉罚 → 清 talkCountToday → 写通知。
 * 调用方须先把 players 的新分钟/数值落库，这里读最新行结算钱与声誉。
 */
async function rolloverIfNeeded(
  ctx: Ctx,
  saveId: number,
  playerBefore: PlayerRow,
  minuteBefore: number,
  minuteAfter: number,
): Promise<RolloverResult> {
  const days = crossedDays(minuteBefore, minuteAfter);
  const out: RolloverResult = { bills: [], notifications: [], reputationDelta: 0 };
  if (days.length === 0) return out;
  const db = ctx.db<typeof schema>();
  const { save, player } = await loadSaveAndPlayer(ctx, saveId);
  let money = player.money;
  let reputation = player.reputation;
  // Wave 14 工作状态（flags.employment/business/bossInvite）：跨天逐日结算后统一回写
  const workFlags0 = parseJson<Record<string, unknown>>(player.flags, {});
  let employment = normalizeEmployment(workFlags0.employment);
  let business = normalizeBusiness(workFlags0.business);
  const workSkills = normalizeSkills(workFlags0.skills);
  let bossInvite =
    workFlags0.bossInvite && typeof workFlags0.bossInvite === "object"
      ? (workFlags0.bossInvite as { professionId?: string; day?: number })
      : null;
  let workDirty = false;
  // Wave 15 租约状态（flags.lease/housingState/roommateConflict），跨天结算后统一回写
  let lease = normalizeLease(workFlags0.lease);
  let housingState = typeof workFlags0.housingState === "string" ? workFlags0.housingState : null;
  let roommateConflict =
    workFlags0.roommateConflict && typeof workFlags0.roommateConflict === "object"
      ? (workFlags0.roommateConflict as { kind: string; label: string; day: number; resolved: boolean })
      : null;
  let rentDirty = false;
  let evicted = false;
  // Wave 17 生活深化跨天：节日祝福/生日提醒/关系里程碑
  let relStages: Record<string, string> =
    workFlags0.relStages && typeof workFlags0.relStages === "object"
      ? { ...(workFlags0.relStages as Record<string, string>) }
      : {};
  let festivalNotedDay = typeof workFlags0.festivalNotedDay === "number" ? workFlags0.festivalNotedDay : -1;
  let lifeDirty = false;
  // Wave50 银行存款：跨天利息日结（简单利率，flags.bank，逐日结算后统一回写）
  let bankState = normalizeBankState(workFlags0.bank);
  let bankDirty = false;

  for (const day of days) {
    const billRows = await db.select().from(schema.bills).where(eq(schema.bills.saveId, saveId));

    // 逾期罚：此前已逾期（dueGameDay < day）的每张账单当天声誉 -2
    const penalty = settleOverdueFlags(billRows, day);
    if (penalty.reputationDelta !== 0) {
      reputation += penalty.reputationDelta;
      out.reputationDelta += penalty.reputationDelta;
      const text = `有 ${penalty.overdueCount} 张账单逾期未缴，声誉 ${penalty.reputationDelta}`;
      await notify(ctx, saveId, "bill", text, "wallet");
      await db.insert(schema.eventLog).values({
        saveId,
        gameMinute: day * 1440,
        type: "bill_overdue",
        text,
        dataJson: JSON.stringify({ day, overdueCount: penalty.overdueCount, reputationDelta: penalty.reputationDelta }),
      });
      out.notifications.push(text);
    }

    // 生成一张账单并尝试自动扣：生成即到期，余额够自动扣，否则逾期（Wave 1 口径）
    const generateBill = async (kind: string, amount: number, existingId?: number) => {
      let billId = existingId;
      if (billId === undefined) {
        const [inserted] = await db
          .insert(schema.bills)
          .values({ saveId, kind, amount, dueGameDay: day, status: "pending", autoPay: 1 })
          .returning();
        billId = inserted?.id;
      }
      if (billId === undefined) return;
      const label = billLabel(kind);
      if (money >= amount) {
        money -= amount;
        await db.update(schema.bills).set({ status: "paid", paidAt: nowMs() }).where(eq(schema.bills.id, billId));
        await db.insert(schema.eventLog).values({
          saveId,
          gameMinute: day * 1440,
          type: "bill_paid",
          text: `自动缴纳${label} ¥${amount}`,
          dataJson: JSON.stringify({ kind, amount, day, delta: -amount }),
        });
        out.bills.push({ kind, amount, paid: true });
        out.notifications.push(`已自动缴纳${label} ¥${amount}`);
        await notify(ctx, saveId, "bill", `已自动缴纳${label} ¥${amount}`, "wallet");
      } else {
        await db.update(schema.bills).set({ status: "overdue" }).where(eq(schema.bills.id, billId));
        const text = `${label} ¥${amount} 余额不足自动缴纳失败，已逾期，请到钱包补缴`;
        await notify(ctx, saveId, "bill", text, "wallet");
        await db.insert(schema.eventLog).values({
          saveId,
          gameMinute: day * 1440,
          type: "bill_overdue",
          text,
          dataJson: JSON.stringify({ kind, amount, day }),
        });
        out.bills.push({ kind, amount, paid: false });
        out.notifications.push(text);
      }
    };

    // Wave50 银行利息日结：刚过去的一天（day-1）按简单利率计息入账+流水
    if (bankState.balance > 0 || bankState.interestCarry > 0) {
      const settled = settleBankInterest(bankState, day - 1);
      if (settled.interestPaid > 0) {
        const text = `【银行】活期利息日结入账 ¥${settled.interestPaid}，存款余额 ¥${settled.state.balance}。`;
        await notify(ctx, saveId, "bank", text, "wallet");
        await db.insert(schema.eventLog).values({
          saveId, gameMinute: day * 1440, type: "bank_interest", text,
          dataJson: JSON.stringify({ day: day - 1, interest: settled.interestPaid, balance: settled.state.balance }),
        });
        out.notifications.push(text);
      }
      bankState = settled.state;
      bankDirty = true;
    }

    // 账期账单：老档房租水电话费 / 无房只话费 / 租约水电话费（房租按租约 nextRentDay 另生成）
    const ownedHome = normalizeOwnedHome(workFlags0.ownedHome);
    const billOpts = lease
      ? { housing: "lease" as const, utilitiesAmount: lease.utilitiesMonthly }
      : ownedHome
        ? { housing: "lease" as const, utilitiesAmount: ownedHome.utilitiesMonthly }
      : housingState === "homeless" && !player.homeSceneId
        ? { housing: "homeless" as const }
        : { housing: "legacy" as const };
    for (const draft of billScheduleForDay(save.seed, 0, day, billOpts)) {
      const existing = billRows.find((r) => r.kind === draft.kind && r.dueGameDay === day);
      if (existing && existing.status === "paid") continue;
      if (existing && existing.status === "overdue") continue;
      await generateBill(draft.kind, draft.amount, existing?.id);
    }

    // Wave 15 租约房租：到 nextRentDay 生成房租账单并推进 30 天（合租为个人份额）
    if (lease) {
      while (day >= lease.nextRentDay) {
        const dueDay: number = lease.nextRentDay;
        const existingRent = billRows.find((r) => r.kind === "rent" && r.dueGameDay === dueDay);
        if (!existingRent) await generateBill("rent", lease.monthlyRent);
        lease = { ...lease, nextRentDay: dueDay + 30, paidMonths: lease.paidMonths + 1 };
        rentDirty = true;
      }
      // 逾期房租：警告（≥3天，房东催租通知+微聊）→ 驱逐（≥7天换锁回无房）
      const freshBills = await db.select().from(schema.bills).where(eq(schema.bills.saveId, saveId));
      const overdueRent = freshBills
        .filter((r) => r.kind === "rent" && r.status !== "paid")
        .sort((a, b) => a.dueGameDay - b.dueGameDay)[0];
      if (overdueRent) {
        const stage = rentOverdueStage(day - overdueRent.dueGameDay);
        if (stage === 1 && lease.warnedDay !== overdueRent.dueGameDay) {
          lease = { ...lease, warnedDay: overdueRent.dueGameDay };
          rentDirty = true;
          const text = `房东${lease.landlordName}催租：${lease.doorName}房租 ¥${overdueRent.amount} 已逾期 ${day - overdueRent.dueGameDay} 天，再拖到 7 天就要换锁了，快去钱包补缴。`;
          await notify(ctx, saveId, "rent", text, "wallet");
          await db.insert(schema.messages).values({
            saveId, npcId: lease.landlordNpcId, channel: "chat", role: "npc",
            text: `房租 ¥${overdueRent.amount} 逾期了，抓紧补上，再拖我只能换锁了。`,
            effectsJson: JSON.stringify({ minute: day * 1440 }),
          });
          out.notifications.push(text);
        } else if (stage === 2) {
          const text = `房租逾期 7 天，房东${lease.landlordName}换了${lease.doorName}的锁，你被赶出来了，押金 ¥${lease.deposit} 抵扣欠租不退，物品寄存在物业。`;
          lease = null;
          housingState = "homeless";
          evicted = true;
          rentDirty = true;
          await notify(ctx, saveId, "rent", text, "status");
          await db.insert(schema.eventLog).values({
            saveId, gameMinute: day * 1440, type: "rent_evicted", text,
            dataJson: JSON.stringify({ day }),
          });
          out.notifications.push(text);
        }
      }
      // 合租冲突（每日种子判定，未解决不叠加）
      if (lease?.shared && lease.roommate && (!roommateConflict || roommateConflict.resolved)) {
        const conflict = roommateConflictForDay(save.seed, day);
        if (conflict) {
          roommateConflict = conflict;
          rentDirty = true;
          const text = `合租冲突：${conflict.label}。去状态页住房卡处理（赔礼/沟通/不管）。`;
          await notify(ctx, saveId, "rent", text, "status");
          out.notifications.push(text);
        }
      }
    }

    // 贷款月供（Wave 2）：购车 day 起每 30 天一个还款日，生成 kind='loan' 账单，
    // remaining 随生成递减（债务转到账单上），≤0 置 paid。多笔贷款同日到期时
    // 按已生成张数幂等（bills 无 loan_id，靠张数对齐）。
    const loanRows = await db
      .select()
      .from(schema.loans)
      .where(eq(schema.loans.saveId, saveId))
      .orderBy(asc(schema.loans.id));
    const dueLoans = loanRows.filter((loan) => loanDueForDay(loan, day));
    const existingLoanBills = billRows.filter((r) => r.kind === "loan" && r.dueGameDay === day).length;
    for (const loan of dueLoans.slice(existingLoanBills)) {
      const amount = Math.min(loan.monthlyPayment, loan.remaining);
      const remaining = Math.max(0, loan.remaining - amount);
      await db
        .update(schema.loans)
        .set({ remaining, status: remaining <= 0 ? "paid" : loan.status })
        .where(eq(schema.loans.id, loan.id));
      await generateBill("loan", amount);
    }

    // 车险（Wave 2）：每辆汽车购车日起每 30 天 ¥120，insured_until 存下一到期 dayIndex，
    // 生成后推进 30 天（推进本身即幂等标记）。
    const vehicleRows = await db.select().from(schema.vehicles).where(eq(schema.vehicles.saveId, saveId));
    for (const vehicle of vehicleRows) {
      if (vehicle.kind !== "car" || vehicle.insuredUntil === null) continue;
      if (day < vehicle.insuredUntil) continue;
      await db
        .update(schema.vehicles)
        .set({ insuredUntil: vehicle.insuredUntil + VEHICLE_BILL_CYCLE_DAYS })
        .where(eq(schema.vehicles.id, vehicle.id));
      await generateBill("insurance", CAR_INSURANCE_MONTHLY);
    }

    // Wave 14：结算刚过去的一天（prevDay）的全职缺勤与创业日结
    const prevDay = day - 1;
    if (employment && prevDay > employment.hiredDay && isWorkDay(prevDay)) {
      if (employment.lastWorkDay === prevDay) {
        if (employment.absentStreak !== 0) {
          employment = { ...employment, absentStreak: 0 };
          workDirty = true;
        }
      } else {
        const prof = professionOf(employment.professionId);
        employment = { ...employment, absentStreak: employment.absentStreak + 1 };
        workDirty = true;
        if (employment.absentStreak >= 3) {
          const text = `连续缺勤 3 天，你被${SCENES[employment.sceneId]?.name ?? "公司"}开除了（${prof?.name ?? "全职工作"}）。`;
          employment = null;
          await notify(ctx, saveId, "work", text, "work");
          await db.insert(schema.eventLog).values({
            saveId, gameMinute: day * 1440, type: "work_fired", text,
            dataJson: JSON.stringify({ day }),
          });
          out.notifications.push(text);
        } else {
          const text = `昨天没去上班（${prof?.name ?? "全职"}），缺勤 ${employment.absentStreak} 天，连续 3 天将被开除。`;
          await notify(ctx, saveId, "work", text, "work");
          out.notifications.push(text);
        }
      }
    }
    if (business && prevDay > business.startedDay) {
      const prof = professionOf(business.professionId)!;
      const r0 = businessDaySettlement(save.seed, prevDay, prof, business, skillLevelOf(workSkills, prof.skill));
      const festBonus = Math.round(r0.revenue * (festivalWageFactor(prevDay) - 1) * 0.5);
      const r = festBonus > 0 ? { ...r0, revenue: r0.revenue + festBonus, profit: r0.profit + festBonus } : r0;
      money += r.profit;
      business = {
        ...business,
        reputation: r.reputation,
        lastRevenue: r.revenue,
        lastProfit: r.profit,
        lossStreak: r.loss ? business.lossStreak + 1 : 0,
        totalProfit: business.totalProfit + r.profit,
      };
      workDirty = true;
      const text = r.loss
        ? `【创业日结】${prof.name}生意昨天营收 ¥${r.revenue}，成本 ¥${r.costs}，亏损 ¥${-r.profit}（连续亏损 ${business.lossStreak} 天）。`
        : `【创业日结】${prof.name}生意昨天营收 ¥${r.revenue}，成本 ¥${r.costs}，净赚 ¥${r.profit}。`;
      await notify(ctx, saveId, "business", text, "business");
      await db.insert(schema.eventLog).values({
        saveId, gameMinute: day * 1440, type: "business_day", text,
        dataJson: JSON.stringify({ day: prevDay, revenue: r.revenue, costs: r.costs, profit: r.profit, delta: r.profit }),
      });
      out.notifications.push(text);
      if (business.lossStreak >= 7 || (money < 0 && r.loss)) {
        const closeText = business.lossStreak >= 7
          ? `连续亏损 7 天，${prof.name}生意撑不下去了，已倒闭清算，员工遣散。`
          : `现金已为负且继续亏损，${prof.name}生意倒闭清算，员工遣散。`;
        business = null;
        await notify(ctx, saveId, "business", closeText, "business");
        await db.insert(schema.eventLog).values({
          saveId, gameMinute: day * 1440, type: "business_closed", text: closeText,
          dataJson: JSON.stringify({ day: prevDay, reason: "bankrupt" }),
        });
        out.notifications.push(closeText);
      }
    }
    // Boss 面试邀约：邀约次日提醒（Boss/小红书每日刷新靠种子，无需落库）
    if (bossInvite && typeof bossInvite.day === "number") {
      if (bossInvite.day === prevDay && bossInvite.professionId) {
        const prof = professionOf(bossInvite.professionId);
        const text = `【Boss直聘】${prof?.name ?? "岗位"}的面试邀约今天有效，去 Boss 直聘投递可享面试加成。`;
        await notify(ctx, saveId, "work", text, "boss");
        out.notifications.push(text);
      } else if (bossInvite.day < prevDay) {
        bossInvite = null;
        workDirty = true;
      }
    }

    // Wave 17：节日氛围通知 + 联系人祝福微聊（每节日首日一次）
    const festival = festivalOfDay(day);
    if (festival && festivalNotedDay !== day && (!festivalOfDay(day - 1) || festivalOfDay(day - 1)!.id !== festival.id)) {
      festivalNotedDay = day;
      lifeDirty = true;
      const text = `【${festival.name}】${festival.ambience}兼职/摆摊客流加成 ×${festival.wageFactor}。`;
      await notify(ctx, saveId, "festival", text, "status");
      out.notifications.push(text);
      const contacts = await db.select().from(schema.npcStates)
        .where(and(eq(schema.npcStates.saveId, saveId), eq(schema.npcStates.met, 1)));
      const blessers = contacts
        .filter((r) => parseJson<Record<string, unknown>>(r.flags, {}).contact_added === true)
        .sort((a, b) => b.affection - a.affection)
        .slice(0, 3);
      for (const [idx, row] of blessers.entries()) {
        await db.insert(schema.messages).values({
          saveId, npcId: row.npcId, channel: "chat", role: "npc",
          text: festival.blessings[(mix32(save.seed, "festival-bless", row.npcId, day) + idx) % festival.blessings.length]!,
          effectsJson: JSON.stringify({ minute: day * 1440 }),
        });
      }
    }
    // Wave 17：生日提醒（今天/明天生日的好友）+ 关系里程碑晋升结算
    {
      const rows = await db.select().from(schema.npcStates)
        .where(and(eq(schema.npcStates.saveId, saveId), eq(schema.npcStates.met, 1)));
      for (const row of rows) {
        const profile = generateNpcProfile(save.seed, row.npcId, guessDistrictId(row.npcId, parseJson<Record<string, unknown>>(row.flags, {})));
        const stage = relationStageOf(row.affection, profile.age);
        const prevStage = (relStages[row.npcId] as RelationStage | undefined) ?? "stranger";
        if (stageRank(stage) > stageRank(prevStage)) {
          relStages[row.npcId] = stage;
          lifeDirty = true;
          const event = milestoneEvent(save.seed, row.npcId, profile.name, stage);
          if (event) {
            await db.update(schema.npcStates)
              .set({
                affection: row.affection + event.affectionBonus,
                trust: row.trust + event.trustBonus,
                updatedAt: nowMs(),
              })
              .where(eq(schema.npcStates.id, row.id));
            const text = `【关系·${STAGE_LABELS[stage]}】${event.text}`;
            await notify(ctx, saveId, "relationship", text, "roster");
            await db.insert(schema.eventLog).values({
              saveId, gameMinute: day * 1440, type: "relationship_milestone", text,
              dataJson: JSON.stringify({ npcId: row.npcId, stage }),
            });
            out.notifications.push(text);
          }
        } else if (relStages[row.npcId] !== stage) {
          relStages[row.npcId] = stage;
          lifeDirty = true;
        }
        const until = daysUntilBirthday(save.seed, row.npcId, day);
        if ((until === 0 || until === 1) && row.affection >= 20) {
          const text = until === 0
            ? `今天是${profile.name}的生日，送份礼物好感翻倍还有生日加成。`
            : `明天是${profile.name}的生日，记得准备礼物。`;
          await notify(ctx, saveId, "relationship", text, "roster");
          out.notifications.push(text);
        }
      }
    }
  }

  // 伤势自然恢复 + Wave 14 工作状态：回读最新行合并回写
  {
    const [freshRow] = await db.select().from(schema.players).where(eq(schema.players.id, player.id)).limit(1);
    const flags = parseJson<Record<string, unknown>>(freshRow?.flags ?? player.flags, {});
    let flagsDirty = workDirty;
    if (workDirty) {
      if (employment) flags.employment = employment;
      else delete flags.employment;
      if (business) flags.business = business;
      else delete flags.business;
      if (bossInvite) flags.bossInvite = bossInvite;
      else delete flags.bossInvite;
    }
    if (lifeDirty) {
      flags.relStages = relStages;
      flags.festivalNotedDay = festivalNotedDay;
      flagsDirty = true;
    }
    if (rentDirty) {
      if (lease) flags.lease = lease;
      else delete flags.lease;
      if (housingState) flags.housingState = housingState;
      if (roommateConflict) flags.roommateConflict = roommateConflict;
      flagsDirty = true;
    }
    if (bankDirty) {
      // 回读的 flags.bank 可能已被同回合存取款更新：以余额较大者为准防覆盖
      // （rollover 发生在时间推进落库后，存取款不推进时间，正常无冲突）
      flags.bank = bankState;
      flagsDirty = true;
    }
    const injury = normalizeInjury(flags.injury);
    if (injury && injuryAfterDay(injury, dayIndex(minuteAfter)) === null) {
      delete flags.injury;
      if (Array.isArray(flags.injuries)) {
        flags.injuries = (flags.injuries as string[]).filter((x) => x !== injury.label);
      }
      flagsDirty = true;
      const text = `伤势痊愈了（${injury.label}自然恢复）。`;
      await notify(ctx, saveId, "health", text, "status");
      out.notifications.push(text);
    }
    const patch: Partial<PlayerRow> = {};
    if (evicted) {
      patch.homeSceneId = null;
      patch.housingId = null;
    }
    if (flagsDirty) patch.flags = JSON.stringify(flags);
    if (money !== player.money) patch.money = money;
    if (reputation !== player.reputation) patch.reputation = reputation;
    if (Object.keys(patch).length > 0) {
      await db.update(schema.players).set(patch).where(eq(schema.players.id, player.id));
    }
  }

  // Wave48 剧情框架：跨天触发点求值（dayStart，只评估已有剧情状态者）
  out.notifications.push(
    ...(await checkAllPlotTriggers(ctx, saveId, "dayStart", player.currentSceneId, minuteAfter)),
  );

  // 新的一天：清当日对话计数
  await db
    .update(schema.npcStates)
    .set({ talkCountToday: 0, updatedAt: nowMs() })
    .where(eq(schema.npcStates.saveId, saveId));
  void playerBefore;
  return out;
}

/**
 * 时间推进落库统一口：调用方算好新数值 patch，这里写 players + 跨天结算 + 回读最新行。
 */
async function commitTimeAdvance(
  ctx: Ctx,
  saveId: number,
  playerBefore: PlayerRow,
  minuteAfter: number,
  patch: Partial<PlayerRow>,
): Promise<{ player: PlayerRow; rollover: RolloverResult }> {
  const db = ctx.db<typeof schema>();
  await db
    .update(schema.players)
    .set({ ...patch, gameMinute: minuteAfter })
    .where(eq(schema.players.id, playerBefore.id));
  const rollover = await rolloverIfNeeded(ctx, saveId, playerBefore, playerBefore.gameMinute, minuteAfter);
  const [fresh] = await db.select().from(schema.players).where(eq(schema.players.id, playerBefore.id)).limit(1);
  return { player: fresh ?? { ...playerBefore, ...patch, gameMinute: minuteAfter }, rollover };
}

type VehicleRow = typeof schema.vehicles.$inferSelect;
type LoanRow = typeof schema.loans.$inferSelect;

function loanView(row: LoanRow, currentDay: number) {
  return {
    id: row.id,
    kind: row.kind,
    remaining: row.remaining,
    monthlyPayment: row.monthlyPayment,
    dueDay: row.dueDay,
    nextDueDay: nextLoanDueDay(row.dueDay, currentDay),
    status: row.status,
  };
}

function vehicleView(row: VehicleRow, loans: LoanRow[]) {
  const loan = row.loanId !== null ? loans.find((l) => l.id === row.loanId) : undefined;
  return {
    id: row.id,
    kind: row.kind,
    name: row.name,
    batteryOrFuel: row.batteryOrFuel,
    condition: row.condition,
    purchasePrice: row.purchasePrice,
    ...(loan ? { loanRemaining: loan.remaining } : {}),
  };
}

/** 某类车辆里电量/油量最高的一辆（出行默认用它）；没有则 null */
function bestVehicleOfKind(rows: VehicleRow[], kind: string): VehicleRow | null {
  const owned = rows.filter((r) => r.kind === kind);
  if (owned.length === 0) return null;
  return owned.reduce((best, r) => (r.batteryOrFuel > best.batteryOrFuel ? r : best));
}

async function loadVehiclesAndLoans(ctx: Ctx, saveId: number) {
  const db = ctx.db<typeof schema>();
  const vehicleRows = await db.select().from(schema.vehicles).where(eq(schema.vehicles.saveId, saveId));
  const loanRows = await db.select().from(schema.loans).where(eq(schema.loans.saveId, saveId));
  return { vehicleRows, loanRows };
}


/** Wave 39 门禁：出行三入口统一校验（配置表 access.ts），拦截不扣时间不扣钱 */
function assertAccess(player: PlayerRow, target: { id: string; name: string; type: string; districtId: string }) {
  const flags = parseJson<Record<string, unknown>>(player.flags, {});
  const passes = parseJson<Record<string, number>>(JSON.stringify(flags.accessPasses ?? {}), {});
  const denied = checkAccess(target, {
    age: player.age,
    minuteOfDay: minuteOfDay(player.gameMinute),
    isWeekend: isWeekend(player.gameMinute),
    day: dayIndex(player.gameMinute),
    passes,
    homeSceneId: player.homeSceneId,
    currentSceneId: player.currentSceneId,
    workSceneId: normalizeEmployment(flags.employment)?.sceneId
      ?? normalizeBusiness(flags.business)?.sceneId ?? null,
  });
  if (denied) throw new Error(denied);
}

/**
 * 出行落库统一口（travelTo 步行版与 travelWith 共用）：
 * 扣现金/电量油量 → 推进时间（衰减 + 跨天 rollover）→ 更新位置/到访 → event_log。
 * 调用方须先校验 plan.available。
 */
async function performTravel(
  ctx: Ctx,
  saveId: number,
  player: PlayerRow,
  targetSceneId: string,
  plan: TransportPlan,
  vehicle: VehicleRow | null,
) {
  const db = ctx.db<typeof schema>();
  const target = SCENES[targetSceneId];
  if (!target) throw new Error("没有这个地方。");
  const fromName = SCENES[player.currentSceneId]?.name ?? player.currentSceneId;
  const minutes = plan.minutes;
  const newMinute = player.gameMinute + minutes;
  const decayed = applyTimeDecay({ satiety: player.satiety, energy: player.energy }, minutes);

  let vehicleAfter: VehicleRow | null = vehicle;
  if (vehicle && (plan.batteryUse || plan.fuelUse)) {
    const used = plan.batteryUse ?? plan.fuelUse ?? 0;
    const batteryOrFuel = Math.max(0, vehicle.batteryOrFuel - used);
    await db
      .update(schema.vehicles)
      .set({ batteryOrFuel })
      .where(eq(schema.vehicles.id, vehicle.id));
    vehicleAfter = { ...vehicle, batteryOrFuel };
  }

  const { player: fresh, rollover } = await commitTimeAdvance(ctx, saveId, player, newMinute, {
    currentSceneId: target.id,
    satiety: decayed.satiety,
    energy: decayed.energy,
    money: player.money - plan.cost,
  });
  for (const sceneId of [player.currentSceneId, target.id]) {
    const [sceneRow] = await db
      .select({ id: schema.sceneStates.id })
      .from(schema.sceneStates)
      .where(and(eq(schema.sceneStates.saveId, saveId), eq(schema.sceneStates.sceneId, sceneId)))
      .limit(1);
    if (sceneRow) {
      await db
        .update(schema.sceneStates)
        .set({ visited: 1, lastEnteredAt: nowMs() })
        .where(eq(schema.sceneStates.id, sceneRow.id));
    } else {
      await db.insert(schema.sceneStates).values({ saveId, sceneId, visited: 1, lastEnteredAt: nowMs() });
    }
  }
  await db.insert(schema.eventLog).values({
    saveId,
    gameMinute: newMinute,
    type: "travel",
    text: `${plan.label} ${minutes} 分钟：${fromName} → ${target.name}${plan.cost > 0 ? `，花费 ¥${plan.cost}` : ""}`,
    dataJson: JSON.stringify({
      mode: plan.mode,
      from: player.currentSceneId,
      to: target.id,
      minutes,
      cost: plan.cost,
      ...(plan.cost > 0 ? { delta: -plan.cost } : {}),
    }),
  });
  // Wave48 剧情框架：进入地点触发点求值（enter）
  rollover.notifications.push(
    ...(await checkAllPlotTriggers(ctx, saveId, "enter", target.id, fresh.gameMinute)),
  );
  ctx.invalidateQueries();
  return { target, fresh, rollover, vehicleAfter };
}

/** 名册补档案时猜片区（npc_states 不存片区；作者/固定角色档案自带 districtId） */
function guessDistrictId(npcId: string, flags: Record<string, unknown>): string {
  const rosterDef = npcDefOf(npcId);
  if (rosterDef) return rosterDef.districtId;
  if (typeof flags.districtId === "string" && flags.districtId) return flags.districtId;
  if (/^(npc_univ|npc_uni_|npc_su$|npc_role_(conv|canteen|gate|dorm|tutor|teacher))/.test(npcId)) return "university";
  return "oldtown";
}

// ---------------------------------------------------------------------------
// Wave 4 资产：assets 表 + ctx.blobs（SDK 已核查：put/getUrl 均存在且为 async）；
// blobs 运行时不可用时降级为 data URI 存 preview_key，接口形状不变。
// ---------------------------------------------------------------------------

type AssetRow = typeof schema.assets.$inferSelect;

async function assetRowOf(ctx: Ctx, assetId: string): Promise<AssetRow | null> {
  const db = ctx.db<typeof schema>();
  const [row] = await db.select().from(schema.assets).where(eq(schema.assets.assetId, assetId)).limit(1);
  return row ?? null;
}

/** 已就绪资产的访问 URL：降级 data URI 直接返回；否则走 ctx.blobs.getUrl，失败回退 preview_key */
async function assetUrlOf(ctx: Ctx, row: AssetRow): Promise<string | null> {
  if (row.previewKey && row.previewKey.startsWith("data:")) return row.previewKey;
  if (row.blobKey) {
    try {
      return await ctx.blobs.getUrl(row.blobKey);
    } catch {
      return row.previewKey ?? null;
    }
  }
  return row.previewKey ?? null;
}

/**
 * 把一张图落进资产库：优先 ctx.blobs.put（blobKey=assetId，缩略图 assetId:thumb），
 * 失败降级 data URI 存 preview_key。upsert assets，version 在旧值上 +1（种子资产首落为 1）。
 */
async function storeImageAsset(
  ctx: Ctx,
  input: {
    assetId: string;
    source: string;
    mime: string;
    previewBase64: string;
    thumbBase64?: string | null;
    width: number;
    height: number;
    prompt?: string | null;
    requestId?: string | null;
    bumpVersion: boolean;
  },
): Promise<AssetRow> {
  const db = ctx.db<typeof schema>();
  const existing = await assetRowOf(ctx, input.assetId);
  let blobKey: string | null = null;
  let previewKey: string | null = null;
  let thumbKey: string | null = null;
  try {
    await ctx.blobs.put(input.assetId, Buffer.from(input.previewBase64, "base64"), {
      contentType: input.mime,
    });
    blobKey = input.assetId;
    previewKey = input.assetId;
    if (input.thumbBase64) {
      const tk = `${input.assetId}:thumb`;
      await ctx.blobs.put(tk, Buffer.from(input.thumbBase64, "base64"), { contentType: input.mime });
      thumbKey = tk;
    }
  } catch {
    blobKey = null;
    previewKey = `data:${input.mime};base64,${input.previewBase64}`;
    thumbKey = input.thumbBase64 ? `data:${input.mime};base64,${input.thumbBase64}` : null;
  }
  const version = existing ? (input.bumpVersion ? existing.version + 1 : existing.version) : 1;
  const values = {
    assetId: input.assetId,
    source: input.source,
    blobKey,
    previewKey,
    thumbKey,
    width: input.width,
    height: input.height,
    status: "ready",
    prompt: input.prompt ?? existing?.prompt ?? null,
    version,
    requestId: input.requestId ?? existing?.requestId ?? null,
    updatedAt: nowMs(),
  };
  await db
    .insert(schema.assets)
    .values(values)
    .onConflictDoUpdate({ target: schema.assets.assetId, set: values });
  const row = await assetRowOf(ctx, input.assetId);
  return row ?? (values as AssetRow);
}

// ---------------------------------------------------------------------------
// Wave 5 微聊：messages 表（channel='chat'）+ ai_requests purpose=chat_reply。
// 联系方式 flag 键名以现有为准：npc_states.flags.contact_added。
// 游戏分钟记在 effects_json.minute（messages 表无分钟列）。
// ---------------------------------------------------------------------------

type MessageRow = typeof schema.messages.$inferSelect;

function chatMinuteOf(row: MessageRow): number {
  const eff = parseJson<Record<string, unknown>>(row.effectsJson, {});
  return typeof eff.minute === "number" ? eff.minute : 0;
}

function chatMessageView(row: MessageRow) {
  const minute = chatMinuteOf(row);
  return {
    id: row.id,
    role: (row.role === "player" ? "player" : "npc") as "player" | "npc",
    text: row.text,
    minute,
    timeText: formatDayTime(minute),
  };
}

async function chatRowsOf(ctx: Ctx, saveId: number, npcId: string): Promise<MessageRow[]> {
  const db = ctx.db<typeof schema>();
  return db
    .select()
    .from(schema.messages)
    .where(
      and(
        eq(schema.messages.saveId, saveId),
        eq(schema.messages.npcId, npcId),
        eq(schema.messages.channel, "chat"),
      ),
    )
    .orderBy(asc(schema.messages.id));
}

/** 找某条玩家消息对应的 NPC 回复行（effects_json.replyTo 关联） */
function chatReplyRowOf(rows: MessageRow[], messageId: number): MessageRow | null {
  for (const row of rows) {
    if (row.role !== "npc") continue;
    const eff = parseJson<Record<string, unknown>>(row.effectsJson, {});
    if (eff.replyTo === messageId) return row;
  }
  return null;
}

async function insertChatReply(
  ctx: Ctx,
  input: { saveId: number; npcId: string; replyTo: number; text: string; minute: number; source: "ai" | "template"; requestId?: number; sceneId?: string },
): Promise<MessageRow> {
  const db = ctx.db<typeof schema>();
  const rows = await chatRowsOf(ctx, input.saveId, input.npcId);
  const existing = chatReplyRowOf(rows, input.replyTo);
  if (existing) return existing;
  const [row] = await db
    .insert(schema.messages)
    .values({
      saveId: input.saveId,
      npcId: input.npcId,
      channel: "chat",
      role: "npc",
      text: input.text,
      round: rows.length + 1,
      effectsJson: JSON.stringify({
        minute: input.minute,
        replyTo: input.replyTo,
        source: input.source,
        ...(input.requestId !== undefined ? { requestId: input.requestId } : {}),
      }),
    })
    .returning();
  if (!row) throw new Error("写入微聊回复失败。");
  // Wave50 微聊记记忆、不记好感：回合完成写一条 npc_memories（kind=chat，
  // importance=1 让面对面记忆在简报分层优先、微聊补位）；好感/信任数值不动，
  // ops 提议已在 validateChatReplyResult 丢弃。重复回复走 existing 不重复记。
  const playerMsg = rows.find((r) => r.id === input.replyTo && r.role === "player");
  await db.insert(schema.npcMemories).values({
    saveId: input.saveId,
    npcId: input.npcId,
    kind: "chat",
    text: chatMemoryText(playerMsg?.text ?? "", input.text),
    factsJson: JSON.stringify({
      op: "chat",
      source: input.source,
      chatMessageId: input.replyTo,
      replyMessageId: row.id,
    }),
    awareness: "full",
    importance: 1,
    day: dayIndex(input.minute),
    minute: input.minute,
    sceneId: input.sceneId ?? "",
    sourceTurnId: null,
  });
  return row;
}

/** AI 超时/失败时生成模板回复落库（确定性，同消息同句） */
async function insertTemplateChatReply(
  ctx: Ctx,
  save: SaveRow,
  player: PlayerRow,
  npcId: string,
  messageId: number,
  playerText: string,
): Promise<MessageRow> {
  const db = ctx.db<typeof schema>();
  const [stateRow] = await db
    .select()
    .from(schema.npcStates)
    .where(and(eq(schema.npcStates.saveId, save.id), eq(schema.npcStates.npcId, npcId)))
    .limit(1);
  const flags = parseJson<Record<string, unknown>>(stateRow?.flags, {});
  const profile = generateNpcProfile(save.seed, npcId, guessDistrictId(npcId, flags));
  const text = templateChatReply({
    name: profile.name,
    title: profile.title,
    age: profile.age,
    gender: profile.gender,
    tags: profile.tags,
    affection: stateRow?.affection ?? 0,
    playerText,
    seedKey: `${save.id}:${npcId}:${messageId}`,
  });
  return insertChatReply(ctx, {
    saveId: save.id,
    npcId,
    replyTo: messageId,
    text,
    minute: player.gameMinute,
    source: "template",
    sceneId: player.currentSceneId,
  });
}

// 响应通用形状
const anchorBriefShape = z.object({
  id: z.string(),
  name: z.string(),
  sceneId: z.string(),
  areaId: z.string(),
  indoor: z.boolean(),
});
const conditionShape = z.object({ conscious: z.boolean() });
const storyStateShape = z.object({
  player: z.object({
    name: z.string(),
    money: z.number(),
    loc: z.string(),
    anchorName: z.string(),
    health: z.number(),
    injuries: z.array(z.string()),
  }),
  npcs: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      title: z.string(),
      loc: z.string(),
      locName: z.string(),
      condition: conditionShape,
    }),
  ),
  anchors: z.array(anchorBriefShape),
});

const storySessionShape = z.object({
  sessionId: z.string(),
  npc: z.object({
    id: z.string(),
    name: z.string(),
    title: z.string(),
    age: z.number(),
    gender: z.string(),
    tags: z.array(z.string()),
    appearanceScore: z.number(),
    glow: z.enum(["green", "blue", "gold"]).nullable(),
    avatarId: z.string(),
    // Wave 20 只增：galgame 立绘 id（透明 PNG，与头像同槽位）
    spriteId: z.string(),
    bgId: z.string(),
  }),
  location: z.object({
    sceneId: z.string(),
    sceneName: z.string(),
    anchorId: z.string(),
    anchorName: z.string(),
    districtId: z.string(),
  }),
  timeText: z.string(),
  minute: z.number(),
  state: storyStateShape,
});

// ---------------------------------------------------------------------------
// Wave 12 五维与装备辅助：flags.stats / flags.equipment 懒补掷与穿戴汇总
// ---------------------------------------------------------------------------

type InventoryRow = typeof schema.inventory.$inferSelect;

interface EquipInstanceView {
  inventoryId: number;
  itemId: string;
  name: string;
  slot: EquipSlot;
  slotLabel: string;
  tier: number;
  price: number;
  durability: number;
  durabilityMax: number;
  bonusText: string;
  setId: string;
  equipped: boolean;
  repairCost: number;
  desc: string;
}

function bonusTextOf(def: EquipmentDef): string {
  const parts: string[] = [];
  for (const key of STAT_KEYS) {
    const v = def.bonus[key];
    if (v) parts.push(`${STAT_LABELS[key]} ${v > 0 ? "+" : ""}${v}`);
  }
  return parts.join(" · ") || "无加成";
}

function equipInstanceView(row: InventoryRow, equippedIds: Set<number>, sceneType: string): EquipInstanceView | null {
  const def = equipmentOf(row.itemId);
  if (!def) return null;
  const meta = parseJson<Record<string, unknown>>(row.metaJson, {});
  const durability =
    typeof meta.durability === "number" ? Math.max(0, Math.min(def.durabilityMax, Math.round(meta.durability))) : def.durabilityMax;
  return {
    inventoryId: row.id,
    itemId: def.id,
    name: def.name,
    slot: def.slot,
    slotLabel: SLOT_LABELS[def.slot],
    tier: def.tier,
    price: def.price,
    durability,
    durabilityMax: def.durabilityMax,
    bonusText: bonusTextOf(def),
    setId: def.setId ?? "",
    equipped: equippedIds.has(row.id),
    repairCost: canRepairAt(sceneType) ? repairCost(def, durability) : 0,
    desc: def.desc,
  };
}

const equipInstanceShape = z.object({
  inventoryId: z.number(),
  itemId: z.string(),
  name: z.string(),
  slot: z.string(),
  slotLabel: z.string(),
  tier: z.number(),
  price: z.number(),
  durability: z.number(),
  durabilityMax: z.number(),
  bonusText: z.string(),
  setId: z.string(),
  equipped: z.boolean(),
  repairCost: z.number(),
  desc: z.string(),
});

const fiveStatsShape = z.object({
  strength: z.number(),
  agility: z.number(),
  constitution: z.number(),
  charm: z.number(),
  intelligence: z.number(),
});

const derivedShape = z.object({
  maxHp: z.number(),
  carryKg: z.number(),
  socialBonus: z.number(),
  moveFactor: z.number(),
});

/** 五维懒补掷：flags.stats 缺失/坏数据时按旧列+种子补掷并落库。 */
async function ensureStats(ctx: Ctx, save: SaveRow, player: PlayerRow): Promise<{ stats: PlayerStatsState; player: PlayerRow }> {
  const flags = parseJson<Record<string, unknown>>(player.flags, {});
  const existing = normalizeStatsState(flags.stats);
  if (existing) return { stats: existing, player };
  const stats = seedPlayerStats(save.seed, player);
  flags.stats = stats;
  const db = ctx.db<typeof schema>();
  await db.update(schema.players).set({ flags: JSON.stringify(flags) }).where(eq(schema.players.id, player.id));
  return { stats, player: { ...player, flags: JSON.stringify(flags) } };
}


// ---------------------------------------------------------------------------
// Wave48 剧情框架接线：取数组装求值上下文 / 触发点求值 / 落库奖励通知。
// 推进只能走这里的规则求值；AI 简报只注入当前阶段 brief（plotBriefOf）。
// 正式重点剧情内容后置（PLOT_DEFS 空、525 人 plotId null），测试剧情开关默认关。
// ---------------------------------------------------------------------------

type NpcStateRow = typeof schema.npcStates.$inferSelect;

function plotTestEnabledOf(player: PlayerRow): boolean {
  return parseJson<Record<string, unknown>>(player.flags, {}).plotTestEnabled === true;
}

interface PlotRuntime {
  def: PlotDef;
  npcDef: NonNullable<ReturnType<typeof npcDefOf>>;
  state: PlotState;
  row: NpcStateRow;
}

/**
 * 读某 NPC 的剧情运行时（无剧情挂载/未成年/普通人/未遇见返回 null）。
 * 已遇见但状态未落库时初始化阶段 0 并落库（阶段 0 轨迹覆写随即生效）。
 */
async function loadPlotRuntime(
  ctx: Ctx,
  player: PlayerRow,
  npcId: string,
): Promise<PlotRuntime | null> {
  const npcDef = npcDefOf(npcId);
  const def = plotDefFor(npcDef, plotTestEnabledOf(player));
  if (!def || !npcDef) return null;
  const db = ctx.db<typeof schema>();
  const [row] = await db
    .select()
    .from(schema.npcStates)
    .where(and(eq(schema.npcStates.saveId, player.saveId), eq(schema.npcStates.npcId, npcId)))
    .limit(1);
  if (!row || row.met !== 1) return null;
  const flags = parseJson<Record<string, unknown>>(row.flags, {});
  const existing = normalizePlotState(flags.plot, def);
  if (existing) return { def, npcDef, state: existing, row };
  const state = initialPlotState(def, dayIndex(player.gameMinute));
  flags.plot = state;
  await db
    .update(schema.npcStates)
    .set({ flags: JSON.stringify(flags), updatedAt: nowMs() })
    .where(eq(schema.npcStates.id, row.id));
  return { def, npcDef, state, row: { ...row, flags: JSON.stringify(flags) } };
}

async function buildPlotEvalContext(
  ctx: Ctx,
  save: SaveRow,
  player: PlayerRow,
  runtime: PlotRuntime,
): Promise<PlotEvalContext> {
  const db = ctx.db<typeof schema>();
  const { stats } = await ensureStats(ctx, save, player);
  const invRows = await db.select().from(schema.inventory).where(eq(schema.inventory.saveId, player.saveId));
  const inventory: Record<string, number> = {};
  for (const r of invRows) inventory[r.itemId] = (inventory[r.itemId] ?? 0) + r.qty;
  const vehicleRows = await db.select().from(schema.vehicles).where(eq(schema.vehicles.saveId, player.saveId));
  const pflags = parseJson<Record<string, unknown>>(player.flags, {});
  const plotFlags = pflags.plotFlags && typeof pflags.plotFlags === "object"
    ? (pflags.plotFlags as Record<string, boolean>)
    : {};
  const npcFlags = parseJson<Record<string, unknown>>(runtime.row.flags, {});
  return {
    npcAge: runtime.npcDef.age,
    playerAge: player.age,
    adultMode: save.adultMode === 1,
    affection: runtime.row.affection,
    trust: runtime.row.trust,
    familiarity: runtime.row.familiarity,
    contactAdded: npcFlags.contact_added === true,
    stats,
    money: player.money,
    inventory,
    rentCompoundId: normalizeLease(pflags.lease)?.compoundId || null,
    ownCompoundId: normalizeOwnedHome(pflags.ownedHome)?.compoundId || null,
    vehicleTier: vehicleTierOf(vehicleRows.map((v) => v.kind)),
    metCount: runtime.state.metCount,
    flags: plotFlags,
  };
}

/** 推进/挂抉择落库：状态写回 flags.plot，奖励落账，通知 + event_log。返回提示文案 */
async function persistPlotAdvance(
  ctx: Ctx,
  player: PlayerRow,
  runtime: PlotRuntime,
  result: PlotAdvanceResult,
  optionFlag?: string,
): Promise<string | null> {
  if (!result.changed) return null;
  const db = ctx.db<typeof schema>();
  const saveId = player.saveId;
  const npcFlags = parseJson<Record<string, unknown>>(runtime.row.flags, {});
  npcFlags.plot = result.state;
  let affection = runtime.row.affection;
  let trust = runtime.row.trust;
  const rewards = result.advancedTo?.rewards;
  if (rewards?.affection) affection = Math.max(0, Math.min(100, affection + rewards.affection));
  if (rewards?.trust) trust = Math.max(0, Math.min(100, trust + rewards.trust));
  await db
    .update(schema.npcStates)
    .set({ affection, trust, flags: JSON.stringify(npcFlags), updatedAt: nowMs() })
    .where(eq(schema.npcStates.id, runtime.row.id));
  const flagKeys = [rewards?.flag, optionFlag].filter((k): k is string => !!k);
  if (flagKeys.length > 0 || rewards?.money) {
    const [freshPlayer] = await db.select().from(schema.players).where(eq(schema.players.id, player.id)).limit(1);
    if (freshPlayer) {
      const pflags = parseJson<Record<string, unknown>>(freshPlayer.flags, {});
      const plotFlags = pflags.plotFlags && typeof pflags.plotFlags === "object"
        ? { ...(pflags.plotFlags as Record<string, boolean>) }
        : {};
      for (const key of flagKeys) plotFlags[key] = true;
      pflags.plotFlags = plotFlags;
      await db
        .update(schema.players)
        .set({
          flags: JSON.stringify(pflags),
          ...(rewards?.money ? { money: freshPlayer.money + rewards.money } : {}),
        })
        .where(eq(schema.players.id, player.id));
    }
  }
  if (rewards?.itemId) {
    const [invRow] = await db
      .select()
      .from(schema.inventory)
      .where(and(eq(schema.inventory.saveId, saveId), eq(schema.inventory.itemId, rewards.itemId)))
      .limit(1);
    if (invRow) {
      await db.update(schema.inventory).set({ qty: invRow.qty + 1 }).where(eq(schema.inventory.id, invRow.id));
    } else {
      await db.insert(schema.inventory).values({ saveId, itemId: rewards.itemId, qty: 1 });
    }
  }
  let notice: string | null = null;
  if (result.advancedTo) {
    notice = `与${runtime.npcDef.name}的关系有了新进展：${result.advancedTo.title}。${result.advancedTo.clue}`;
  } else if (result.pendingChoice) {
    notice = `与${runtime.npcDef.name}之间有个抉择等你确认，去人物页看看。`;
  }
  if (notice) {
    await notify(ctx, saveId, "plot", notice, "roster");
    await db.insert(schema.eventLog).values({
      saveId,
      gameMinute: player.gameMinute,
      type: "plot_advance",
      text: notice,
      dataJson: JSON.stringify({
        npcId: runtime.npcDef.id,
        plotId: runtime.def.id,
        stageId: (result.advancedTo ?? result.pendingChoice)?.id ?? null,
        pending: !!result.pendingChoice,
      }),
    });
  }
  ctx.invalidateQueries();
  return notice;
}

export interface PlotCheckOutcome {
  runtime: PlotRuntime | null;
  notice: string | null;
}

/**
 * 单个 NPC 触发点求值（meet/talk/gift）：可选先计见面次数，再查下一阶段。
 * 无剧情挂载时零落库直接返回（正式 525 人 plotId null 恒走此路）。
 */
async function checkPlotTrigger(
  ctx: Ctx,
  saveId: number,
  npcId: string,
  on: PlotTriggerOn,
  opts: { countMeet?: boolean } = {},
): Promise<PlotCheckOutcome> {
  const { save, player } = await loadSaveAndPlayer(ctx, saveId);
  const runtime = await loadPlotRuntime(ctx, player, npcId);
  if (!runtime) return { runtime: null, notice: null };
  if (opts.countMeet) {
    runtime.state = { ...runtime.state, metCount: runtime.state.metCount + 1 };
    const db = ctx.db<typeof schema>();
    const npcFlags = parseJson<Record<string, unknown>>(runtime.row.flags, {});
    npcFlags.plot = runtime.state;
    await db
      .update(schema.npcStates)
      .set({ flags: JSON.stringify(npcFlags), updatedAt: nowMs() })
      .where(eq(schema.npcStates.id, runtime.row.id));
    runtime.row = { ...runtime.row, flags: JSON.stringify(npcFlags) };
  }
  const evalCtx = await buildPlotEvalContext(ctx, save, player, runtime);
  const result = evaluatePlotTrigger(runtime.def, runtime.state, evalCtx, {
    on,
    sceneId: player.currentSceneId,
    weekday: weekdayOf(player.gameMinute),
    minuteOfDay: minuteOfDay(player.gameMinute),
    day: dayIndex(player.gameMinute),
  });
  const notice = await persistPlotAdvance(ctx, player, runtime, result);
  if (result.changed) runtime.state = result.state;
  return { runtime, notice };
}

/** 全存档触发点求值（enter/dayStart）：只评估已有剧情状态者（+测试目标） */
async function checkAllPlotTriggers(
  ctx: Ctx,
  saveId: number,
  on: PlotTriggerOn,
  sceneId: string,
  absMinute: number,
): Promise<string[]> {
  const { save, player } = await loadSaveAndPlayer(ctx, saveId);
  const testEnabled = plotTestEnabledOf(player);
  const db = ctx.db<typeof schema>();
  const rows = await db
    .select()
    .from(schema.npcStates)
    .where(and(eq(schema.npcStates.saveId, saveId), eq(schema.npcStates.met, 1)));
  const notices: string[] = [];
  for (const row of rows) {
    const flags = parseJson<Record<string, unknown>>(row.flags, {});
    if (!flags.plot && !(testEnabled && row.npcId === TEST_PLOT_NPC_ID)) continue;
    const runtime = await loadPlotRuntime(ctx, player, row.npcId);
    if (!runtime) continue;
    const evalCtx = await buildPlotEvalContext(ctx, save, player, runtime);
    const result = evaluatePlotTrigger(runtime.def, runtime.state, evalCtx, {
      on,
      sceneId,
      weekday: weekdayOf(absMinute),
      minuteOfDay: minuteOfDay(absMinute),
      day: dayIndex(absMinute),
    });
    const notice = await persistPlotAdvance(ctx, player, runtime, result);
    if (notice) notices.push(notice);
  }
  return notices;
}

/**
 * 在场名单按剧情轨迹覆写调整：当前阶段覆写把人带离本场景则移除、
 * 带到本场景则加入（与基础周轨迹合并求值，行踪显示同源）。
 */
async function applyPlotOverridesToPeople(
  ctx: Ctx,
  save: SaveRow,
  player: PlayerRow,
  sceneId: string,
  absMinute: number,
  people: ReturnType<typeof getScenePresence>["people"],
): Promise<ReturnType<typeof getScenePresence>["people"]> {
  const testEnabled = plotTestEnabledOf(player);
  const db = ctx.db<typeof schema>();
  const rows = await db
    .select()
    .from(schema.npcStates)
    .where(and(eq(schema.npcStates.saveId, player.saveId), eq(schema.npcStates.met, 1)));
  let out = people;
  for (const row of rows) {
    const flags = parseJson<Record<string, unknown>>(row.flags, {});
    if (!flags.plot && !(testEnabled && row.npcId === TEST_PLOT_NPC_ID)) continue;
    const runtime = await loadPlotRuntime(ctx, player, row.npcId);
    if (!runtime) continue;
    const override = currentOverrideOf(runtime.def, runtime.state);
    if (!override || override.length === 0) continue;
    const merged = mergedBlockAt(runtime.npcDef, override, weekdayOf(absMinute), minuteOfDay(absMinute));
    const here = merged !== null && !merged.private && merged.sceneId === sceneId;
    const listed = out.some((p) => p.npcId === row.npcId);
    if (here && !listed && merged) {
      out = [...out, makePresencePerson(save.seed, runtime.npcDef, sceneId, merged.activity)];
    } else if (!here && listed) {
      out = out.filter((p) => p.npcId !== row.npcId);
    }
  }
  return out;
}

const plotViewShape = z.object({
  plotId: z.string(),
  stageTitle: z.string(),
  clue: z.string(),
  completed: z.boolean(),
  pendingChoice: z.object({
    prompt: z.string(),
    options: z.array(z.object({ id: z.string(), label: z.string() })),
  }).nullable(),
}).nullable();

interface EquipmentState {
  rows: InventoryRow[];
  equippedBySlot: Partial<Record<EquipSlot, InventoryRow>>;
  instances: EquippedInstance[];
  summary: ReturnType<typeof summarizeEquipment>;
}

/** 穿戴状态：flags.equipment 槽位→行 id，校验行存在且槽位匹配，失效引用忽略。 */
async function loadEquipmentState(ctx: Ctx, saveId: number, player: PlayerRow): Promise<EquipmentState> {
  const db = ctx.db<typeof schema>();
  const rows = await db.select().from(schema.inventory).where(eq(schema.inventory.saveId, saveId));
  const flags = parseJson<Record<string, unknown>>(player.flags, {});
  const equippedFlags = normalizeEquipmentFlags(flags.equipment);
  const equippedBySlot: Partial<Record<EquipSlot, InventoryRow>> = {};
  const instances: EquippedInstance[] = [];
  for (const slot of EQUIP_SLOTS) {
    const rowId = equippedFlags[slot];
    if (!rowId) continue;
    const row = rows.find((r) => r.id === rowId);
    const def = row ? equipmentOf(row.itemId) : null;
    if (!row || !def || def.slot !== slot) continue;
    equippedBySlot[slot] = row;
    const meta = parseJson<Record<string, unknown>>(row.metaJson, {});
    instances.push({
      slot,
      itemId: row.itemId,
      durability: typeof meta.durability === "number" ? meta.durability : def.durabilityMax,
    });
  }
  return { rows, equippedBySlot, instances, summary: summarizeEquipment(instances) };
}

async function saveEquipmentFlags(ctx: Ctx, player: PlayerRow, equippedBySlot: Partial<Record<EquipSlot, InventoryRow>>): Promise<void> {
  const flags = parseJson<Record<string, unknown>>(player.flags, {});
  const equipment: Record<string, number> = {};
  for (const slot of EQUIP_SLOTS) {
    const row = equippedBySlot[slot];
    if (row) equipment[slot] = row.id;
  }
  flags.equipment = equipment;
  const db = ctx.db<typeof schema>();
  await db.update(schema.players).set({ flags: JSON.stringify(flags) }).where(eq(schema.players.id, player.id));
}

function injuryOfPlayer(player: PlayerRow): InjuryState | null {
  const flags = parseJson<Record<string, unknown>>(player.flags, {});
  return injuryAfterDay(normalizeInjury(flags.injury), dayIndex(player.gameMinute));
}

function injuryView(injury: InjuryState | null, player: PlayerRow) {
  if (!injury) return null;
  const scene = SCENES[player.currentSceneId];
  return {
    grade: injury.grade,
    label: injury.label,
    sinceDay: injury.sinceDay + 1,
    recoverDay: injury.recoverDay + 1,
    workFactor: injury.workFactor,
    moveFactor: injury.moveFactor,
    energyRecoveryFactor: injury.energyRecoveryFactor,
    treatCost: injury.treatCost,
    treatMinutes: injury.treatMinutes,
    canTreat: isHospitalSceneType(scene?.type ?? "") && player.money >= injury.treatCost
      && sceneFunctionGate(scene, "heal", player.gameMinute).available,
    atHospital: isHospitalSceneType(scene?.type ?? ""),
  };
}

const injuryShape = z
  .object({
    grade: z.string(),
    label: z.string(),
    sinceDay: z.number(),
    recoverDay: z.number(),
    workFactor: z.number(),
    moveFactor: z.number(),
    energyRecoveryFactor: z.number(),
    treatCost: z.number(),
    treatMinutes: z.number(),
    canTreat: z.boolean(),
    atHospital: z.boolean(),
  })
  .nullable();

function statusView(
  stats: PlayerStatsState,
  summary: ReturnType<typeof summarizeEquipment>,
  injury: ReturnType<typeof injuryView> = null,
) {
  const base = {
    strength: stats.strength,
    agility: stats.agility,
    constitution: stats.constitution,
    charm: stats.charm,
    intelligence: stats.intelligence,
  };
  const effective = effectiveStats(base, summary);
  return {
    stats: STAT_KEYS.map((key: StatKey) => ({
      key,
      label: STAT_LABELS[key],
      base: base[key],
      bonus: summary.bonus[key],
      effective: effective[key],
      exp: stats.exp[key],
      expNext: expForNext(base[key]),
    })),
    base,
    effective,
    derived: derivedOf(effective),
    activeSets: summary.activeSets,
    injury,
  };
}

const statusShape = z.object({
  stats: z.array(
    z.object({
      key: z.string(),
      label: z.string(),
      base: z.number(),
      bonus: z.number(),
      effective: z.number(),
      exp: z.number(),
      expNext: z.number(),
    }),
  ),
  base: fiveStatsShape,
  effective: fiveStatsShape,
  derived: derivedShape,
  activeSets: z.array(z.object({ setId: z.string(), name: z.string(), count: z.number() })),
  injury: injuryShape,
});


// ---------------------------------------------------------------------------
// Wave 14 工作/技能/创业辅助：flags.skills/employment/business、视图组装、
// 求职渠道岗位落点、班次结算。数值全在 engine/work.ts 纯函数里算。
// ---------------------------------------------------------------------------

interface WorkContext {
  save: SaveRow;
  player: PlayerRow;
  flags: Record<string, unknown>;
  skills: SkillsState;
  employment: EmploymentState | null;
  business: BusinessState | null;
  stats: PlayerStatsState;
  day: number;
}

async function loadWorkContext(ctx: Ctx, saveId: number): Promise<WorkContext> {
  const { save, player: rawPlayer } = await loadSaveAndPlayer(ctx, saveId);
  const player = await ensureHome(ctx, rawPlayer);
  const { stats, player: playerWithStats } = await ensureStats(ctx, save, player);
  const flags = parseJson<Record<string, unknown>>(playerWithStats.flags, {});
  return {
    save,
    player: playerWithStats,
    flags,
    skills: normalizeSkills(flags.skills),
    employment: normalizeEmployment(flags.employment),
    business: normalizeBusiness(flags.business),
    stats,
    day: dayIndex(playerWithStats.gameMinute),
  };
}

async function saveWorkFlags(ctx: Ctx, wc: WorkContext): Promise<void> {
  wc.flags.skills = wc.skills;
  if (wc.employment) wc.flags.employment = wc.employment;
  else delete wc.flags.employment;
  if (wc.business) wc.flags.business = wc.business;
  else delete wc.flags.business;
  wc.flags.stats = wc.stats;
  const db = ctx.db<typeof schema>();
  await db
    .update(schema.players)
    .set({ flags: JSON.stringify(wc.flags) })
    .where(eq(schema.players.id, wc.player.id));
  wc.player = { ...wc.player, flags: JSON.stringify(wc.flags) };
}

function statValueOf(wc: WorkContext, skillId: string): number {
  const skill = skillOf(skillId);
  const key = (skill ? STAT_KEY_OF_LABEL[skill.stat] : undefined) as StatKey | undefined;
  return key ? wc.stats[key] : 50;
}

/** 技能熟练度入账 + 每 3 级五维奖励落 flags.stats；返回前端 skillGains 条目 */
function gainSkillExp(
  wc: WorkContext,
  skillId: string,
  amount: number,
): { skillId: string; name: string; level: number; leveledUp: boolean; } {
  const r = addSkillExp(wc.skills, skillId, amount);
  wc.skills = r.skills;
  if (r.statReward > 0) {
    const skill = skillOf(skillId);
    const key = (skill ? STAT_KEY_OF_LABEL[skill.stat] : undefined) as StatKey | undefined;
    if (key) wc.stats = { ...wc.stats, [key]: Math.min(100, wc.stats[key] + r.statReward) };
  }
  return { skillId, name: skillOf(skillId)?.name ?? skillId, level: r.level, leveledUp: r.leveledUp };
}

const employmentShape = z.object({
  professionId: z.string(),
  professionName: z.string(),
  skillId: z.string(),
  skillName: z.string(),
  icon: z.string(),
  tier: z.number(),
  sceneId: z.string(),
  sceneName: z.string(),
  districtId: z.string(),
  dailyPayMin: z.number(),
  dailyPayMax: z.number(),
  shiftMinutes: z.number(),
  workDays: z.string(),
  absentStreak: z.number(),
  hiredDay: z.number(),
  channel: z.string(),
  promotionHint: z.string(),
});

function employmentView(emp: EmploymentState | null, skills: SkillsState) {
  if (!emp) return null;
  const prof = professionOf(emp.professionId)!;
  const skill = skillOf(prof.skill)!;
  const level = skillLevelOf(skills, prof.skill);
  const next = professionsBySkill(prof.skill)
    .filter((p) => p.tier === prof.tier + 1)
    .sort((a, b) => a.reqSkillLevel - b.reqSkillLevel)[0];
  const promotionHint = next
    ? level >= next.reqSkillLevel
      ? `已达标：可应聘更高一档的「${next.name}」（${skill.name} ${next.reqSkillLevel} 级），日结 ¥${next.dailyPay[0]}–${next.dailyPay[1]}。`
      : `升职方向：「${next.name}」需${skill.name} ${next.reqSkillLevel} 级（当前 ${level} 级），上课/上班攒熟练度。`
    : "已是该技能树最高档岗位。";
  return {
    professionId: prof.id,
    professionName: prof.name,
    skillId: skill.id,
    skillName: skill.name,
    icon: skill.icon,
    tier: prof.tier,
    sceneId: emp.sceneId,
    sceneName: SCENES[emp.sceneId]?.name ?? emp.sceneId,
    districtId: emp.districtId,
    dailyPayMin: prof.dailyPay[0],
    dailyPayMax: prof.dailyPay[1],
    shiftMinutes: 480,
    workDays: "周一至周五",
    absentStreak: emp.absentStreak,
    hiredDay: emp.hiredDay,
    channel: emp.channel,
    promotionHint,
  };
}

const jobShape = z.object({
  id: z.string(),
  professionId: z.string(),
  professionName: z.string(),
  skillId: z.string(),
  skillName: z.string(),
  icon: z.string(),
  tier: z.number(),
  reqSkillLevel: z.number(),
  playerSkillLevel: z.number(),
  eligible: z.boolean(),
  dailyPayMin: z.number(),
  dailyPayMax: z.number(),
  partTime: z.boolean(),
  sceneId: z.string(),
  sceneName: z.string(),
  districtId: z.string(),
  channel: z.string(),
  fee: z.number(),
});

interface JobViewOut {
  id: string;
  professionId: string;
  professionName: string;
  skillId: string;
  skillName: string;
  icon: string;
  tier: number;
  reqSkillLevel: number;
  playerSkillLevel: number;
  eligible: boolean;
  dailyPayMin: number;
  dailyPayMax: number;
  partTime: boolean;
  sceneId: string;
  sceneName: string;
  districtId: string;
  channel: string;
  fee: number;
}

function jobView(
  wc: WorkContext,
  prof: ProfessionDef,
  opts: { id: string; sceneId: string; districtId: string; channel: string; fee: number; },
): JobViewOut {
  const skill = skillOf(prof.skill)!;
  const level = skillLevelOf(wc.skills, prof.skill);
  return {
    id: opts.id,
    professionId: prof.id,
    professionName: prof.name,
    skillId: skill.id,
    skillName: skill.name,
    icon: skill.icon,
    tier: prof.tier,
    reqSkillLevel: prof.reqSkillLevel,
    playerSkillLevel: level,
    eligible: level >= prof.reqSkillLevel,
    dailyPayMin: prof.dailyPay[0],
    dailyPayMax: prof.dailyPay[1],
    partTime: prof.partTime,
    sceneId: opts.sceneId,
    sceneName: SCENES[opts.sceneId]?.name ?? opts.sceneId,
    districtId: opts.districtId,
    channel: opts.channel,
    fee: opts.fee,
  };
}

/** 为职业挑一个真实工作场景：districtBias 片区内类型匹配的场景，种子确定性 */
function sceneForProfession(seed: string, prof: ProfessionDef, salt: string): { sceneId: string; districtId: string; } {
  const all = Object.values(SCENES).filter((s) => !s.interior && professionMatchesSceneType(prof, s.type));
  const preferred = all.filter((s) => prof.districtBias.includes(s.districtId));
  const pool = preferred.length > 0 ? preferred : all;
  if (pool.length === 0) return { sceneId: "scene_oldtown_street", districtId: "oldtown" };
  const picked = pool[mix32(seed, "prof-scene", prof.id, salt) % pool.length]!;
  return { sceneId: picked.id, districtId: picked.districtId };
}

function agencyJobViews(wc: WorkContext): JobViewOut[] {
  return agencyJobsForDay(wc.save.seed, wc.day).map((prof) => {
    const spot = sceneForProfession(wc.save.seed, prof, `agency-${wc.day}`);
    return jobView(wc, prof, {
      id: `job_agency_${wc.day}_${prof.id}`,
      sceneId: spot.sceneId,
      districtId: spot.districtId,
      channel: "agency",
      fee: AGENCY_FEE,
    });
  });
}

function bossJobViews(wc: WorkContext): JobViewOut[] {
  return bossJobsForDay(wc.save.seed, wc.day).map((prof) => {
    const spot = sceneForProfession(wc.save.seed, prof, `boss-${wc.day}`);
    return jobView(wc, prof, {
      id: `job_boss_${wc.day}_${prof.id}`,
      sceneId: spot.sceneId,
      districtId: spot.districtId,
      channel: "boss",
      fee: 0,
    });
  });
}

function isAgencyScene(sceneType: string): boolean {
  return ["office", "office_lobby", "commercial_street", "compound_shop", "residential_gate"].includes(sceneType);
}

function isUniversityScene(scene: { type: string; districtId: string; } | undefined): boolean {
  if (!scene) return false;
  return (
    scene.districtId === "university" ||
    ["classroom", "library", "vocational_school", "campus_gate", "university_gate"].includes(scene.type)
  );
}

// ---------------------------------------------------------------------------
// Wave 15 租房视图与联系人
// ---------------------------------------------------------------------------

const listingShape = z.object({
  id: z.string(),
  compoundId: z.string(),
  compoundName: z.string(),
  districtId: z.string(),
  districtName: z.string(),
  tier: z.string(),
  tierLabel: z.string(),
  doorSceneId: z.string(),
  doorName: z.string(),
  route: z.array(z.string()),
  layout: z.string(),
  area: z.number(),
  monthlyRent: z.number(),
  deposit: z.number(),
  upfront1: z.number(),
  upfront3: z.number(),
  shared: z.boolean(),
  utilitiesMonthly: z.number(),
  furniture: z.array(z.string()),
  landlordName: z.string(),
  roommate: z.object({
    npcId: z.string(), name: z.string(), age: z.number(), gender: z.string(), job: z.string(),
  }).nullable(),
});

function listingView(l: RentalListing) {
  return {
    id: l.id, compoundId: l.compoundId, compoundName: l.compoundName,
    districtId: l.districtId, districtName: l.districtName,
    tier: l.tier, tierLabel: l.tierLabel,
    doorSceneId: l.doorSceneId, doorName: l.doorName, route: l.route,
    layout: l.layout, area: l.area, monthlyRent: l.monthlyRent, deposit: l.deposit,
    upfront1: leaseUpfront(l, 1), upfront3: leaseUpfront(l, 3),
    shared: l.shared, utilitiesMonthly: l.utilitiesMonthly, furniture: l.furniture,
    landlordName: l.landlordName, roommate: l.roommate,
  };
}

const homeViewShape = z.object({
  hasHome: z.boolean(),
  housingState: z.string(),
  homeSceneId: z.string(),
  homeSceneName: z.string(),
  lease: z.object({
    listingId: z.string(), compoundName: z.string(), doorName: z.string(),
    layout: z.string(), area: z.number(), monthlyRent: z.number(), deposit: z.number(),
    shared: z.boolean(), utilitiesMonthly: z.number(), furniture: z.array(z.string()),
    landlordName: z.string(), signedDay: z.number(), nextRentDay: z.number(), paidMonths: z.number(),
    roommate: z.object({
      npcId: z.string(), name: z.string(), age: z.number(), gender: z.string(), job: z.string(),
    }).nullable(),
  }).nullable(),
  conflict: z.object({ kind: z.string(), label: z.string(), day: z.number() }).nullable(),
  // Wave 17 只增：自有房与家具
  owned: z.object({
    listingId: z.string(), compoundName: z.string(), doorName: z.string(),
    layout: z.string(), area: z.number(), buyPrice: z.number(), buyDay: z.number(),
    loanId: z.number().nullable(), utilitiesMonthly: z.number(),
  }).nullable(),
  furniture: z.array(z.string()),
});

function homeViewOf(player: PlayerRow) {
  const flags = parseJson<Record<string, unknown>>(player.flags, {});
  const lease = normalizeLease(flags.lease);
  const owned = normalizeOwnedHome(flags.ownedHome);
  const conflict = flags.roommateConflict as { kind: string; label: string; day: number; resolved: boolean } | undefined;
  return {
    hasHome: Boolean(player.homeSceneId),
    housingState: owned ? "owned" : lease ? "rented" : flags.housingState === "homeless" && !player.homeSceneId ? "homeless" : "legacy",
    homeSceneId: player.homeSceneId ?? "",
    homeSceneName: player.homeSceneId ? sceneName(player.homeSceneId) : "暂无住所",
    lease: lease
      ? {
          listingId: lease.listingId, compoundName: lease.compoundName, doorName: lease.doorName,
          layout: lease.layout, area: lease.area, monthlyRent: lease.monthlyRent, deposit: lease.deposit,
          shared: lease.shared, utilitiesMonthly: lease.utilitiesMonthly, furniture: lease.furniture,
          landlordName: lease.landlordName, signedDay: lease.signedDay, nextRentDay: lease.nextRentDay,
          paidMonths: lease.paidMonths, roommate: lease.roommate,
        }
      : null,
    conflict: conflict && !conflict.resolved ? { kind: conflict.kind, label: conflict.label, day: conflict.day } : null,
    owned: owned
      ? {
          listingId: owned.listingId, compoundName: owned.compoundName, doorName: owned.doorName,
          layout: owned.layout, area: owned.area, buyPrice: owned.buyPrice, buyDay: owned.buyDay,
          loanId: owned.loanId, utilitiesMonthly: owned.utilitiesMonthly,
        }
      : null,
    furniture: normalizeFurniture(flags.furniture),
  };
}

/** 房东/舍友联系人：建 npc_states 行并标 contact_added（微聊可达） */
async function ensureRentContact(ctx: Ctx, saveId: number, npcId: string) {
  const db = ctx.db<typeof schema>();
  const [row] = await db.select().from(schema.npcStates)
    .where(and(eq(schema.npcStates.saveId, saveId), eq(schema.npcStates.npcId, npcId))).limit(1);
  if (row) {
    const flags = parseJson<Record<string, unknown>>(row.flags, {});
    flags.contact_added = true;
    await db.update(schema.npcStates)
      .set({ met: 1, flags: JSON.stringify(flags), updatedAt: nowMs() })
      .where(eq(schema.npcStates.id, row.id));
  } else {
    await db.insert(schema.npcStates).values({
      saveId, npcId, met: 1, affection: 5, trust: 5, familiarity: 10,
      flags: JSON.stringify({ contact_added: true }), updatedAt: nowMs(),
    });
  }
}


// ---------------------------------------------------------------------------
// Wave 17 生活深化视图与目标输入
// ---------------------------------------------------------------------------

const houseShape = z.object({
  id: z.string(), compoundId: z.string(), compoundName: z.string(),
  districtId: z.string(), districtName: z.string(), tier: z.string(), tierLabel: z.string(),
  doorSceneId: z.string(), doorName: z.string(), route: z.array(z.string()),
  layout: z.string(), area: z.number(), pricePerSqm: z.number(), totalPrice: z.number(),
  downPayment: z.number(), utilitiesMonthly: z.number(),
  monthly60: z.number(), monthly120: z.number(), monthly240: z.number(),
});

function houseView(h: HouseListing) {
  return {
    id: h.id, compoundId: h.compoundId, compoundName: h.compoundName,
    districtId: h.districtId, districtName: h.districtName, tier: h.tier, tierLabel: h.tierLabel,
    doorSceneId: h.doorSceneId, doorName: h.doorName, route: h.route,
    layout: h.layout, area: h.area, pricePerSqm: h.pricePerSqm, totalPrice: h.totalPrice,
    downPayment: h.downPayment, utilitiesMonthly: h.utilitiesMonthly,
    monthly60: mortgageMonthly(h.totalPrice, 60),
    monthly120: mortgageMonthly(h.totalPrice, 120),
    monthly240: mortgageMonthly(h.totalPrice, 240),
  };
}

async function goalInputOf(ctx: Ctx, saveId: number, player: PlayerRow): Promise<GoalInput> {
  const db = ctx.db<typeof schema>();
  const flags = parseJson<Record<string, unknown>>(player.flags, {});
  const vehicleRows = await db.select().from(schema.vehicles).where(eq(schema.vehicles.saveId, saveId));
  const npcRows = await db.select().from(schema.npcStates)
    .where(and(eq(schema.npcStates.saveId, saveId), eq(schema.npcStates.met, 1)));
  const skills = normalizeSkills(flags.skills);
  const business = normalizeBusiness(flags.business);
  return {
    money: player.money,
    vehicleCount: vehicleRows.length,
    hasCar: vehicleRows.some((v) => v.kind === "car"),
    housingTier: normalizeOwnedHome(flags.ownedHome) ? 2 : player.homeSceneId ? 1 : 0,
    reputation: player.reputation,
    maxSkillLevel: Math.max(1, ...Object.values(skills).map((x) => x.level)),
    businessScale: business?.scale ?? 0,
    friendCount: npcRows.filter((r) => r.affection >= 20).length,
  };
}

const goalShape = z.object({
  id: z.string(), name: z.string(), desc: z.string(), target: z.number(),
  value: z.number(), done: z.boolean(), claimed: z.boolean(), reward: z.number(),
});

const businessShape = z.object({
  professionId: z.string(),
  name: z.string(),
  skillId: z.string(),
  skillName: z.string(),
  icon: z.string(),
  tier: z.number(),
  sceneId: z.string(),
  sceneName: z.string(),
  districtId: z.string(),
  scale: z.number(),
  scaleName: z.string(),
  branches: z.number(),
  categories: z.number(),
  online: z.boolean(),
  reputation: z.number(),
  employees: z.array(
    z.object({
      npcId: z.string(),
      name: z.string(),
      professionName: z.string(),
      dailyWage: z.number(),
      skillLevel: z.number(),
    }),
  ),
  dailyCost: z.number(),
  lastRevenue: z.number(),
  lastProfit: z.number(),
  lossStreak: z.number(),
  startedDay: z.number(),
  totalProfit: z.number(),
  expandCosts: z.object({
    scale: z.number().nullable(),
    branch: z.number().nullable(),
    category: z.number().nullable(),
    online: z.number().nullable(),
  }),
  status: z.string(),
});

function businessView(biz: BusinessState | null, skills: SkillsState) {
  if (!biz) return null;
  const prof = professionOf(biz.professionId)!;
  const skill = skillOf(prof.skill)!;
  const shape = {
    scale: biz.scale,
    branches: biz.branches,
    categories: biz.categories,
    online: biz.online,
    reputation: biz.reputation,
    skillLevel: skillLevelOf(skills, prof.skill),
    employees: biz.employees.length,
    districtId: biz.districtId,
  };
  return {
    professionId: prof.id,
    name: prof.name,
    skillId: skill.id,
    skillName: skill.name,
    icon: skill.icon,
    tier: prof.tier,
    sceneId: biz.sceneId,
    sceneName: SCENES[biz.sceneId]?.name ?? biz.sceneId,
    districtId: biz.districtId,
    scale: biz.scale,
    scaleName: SCALE_NAMES[biz.scale] ?? `规模${biz.scale}`,
    branches: biz.branches,
    categories: biz.categories,
    online: biz.online,
    reputation: biz.reputation,
    employees: biz.employees.map((e) => ({
      npcId: e.npcId,
      name: e.name,
      professionName: professionOf(e.professionId)?.name ?? e.professionId,
      dailyWage: e.dailyWage,
      skillLevel: e.skillLevel,
    })),
    dailyCost:
      businessDailyFixedCost(prof, shape) + biz.employees.reduce((s, e) => s + e.dailyWage, 0),
    lastRevenue: biz.lastRevenue,
    lastProfit: biz.lastProfit,
    lossStreak: biz.lossStreak,
    startedDay: biz.startedDay,
    totalProfit: biz.totalProfit,
    expandCosts: {
      scale: expandCostOf(prof, biz, "scale"),
      branch: expandCostOf(prof, biz, "branch"),
      category: expandCostOf(prof, biz, "category"),
      online: expandCostOf(prof, biz, "online"),
    },
    status: biz.status,
  };
}

const projectShape = z.object({
  professionId: z.string(),
  name: z.string(),
  skillId: z.string(),
  skillName: z.string(),
  icon: z.string(),
  tier: z.number(),
  startupCost: z.number(),
  eligible: z.boolean(),
  requirements: z.array(
    z.object({ key: z.string(), label: z.string(), met: z.boolean(), hint: z.string() }),
  ),
  expectedDailyMin: z.number(),
  expectedDailyMax: z.number(),
  desc: z.string(),
});

async function businessContextOf(
  ctx: Ctx,
  wc: WorkContext,
  prof: ProfessionDef,
  preloaded?: { owned: Set<string>; vehicleKinds: string[] },
) {
  const db = ctx.db<typeof schema>();
  const owned =
    preloaded?.owned ??
    new Set(
      (await db.select().from(schema.inventory).where(eq(schema.inventory.saveId, wc.save.id))).map((r) => r.itemId),
    );
  const vehicleRows = preloaded
    ? preloaded.vehicleKinds.map((kind) => ({ kind }))
    : await db.select().from(schema.vehicles).where(eq(schema.vehicles.saveId, wc.save.id));
  return {
    age: wc.player.age,
    money: wc.player.money,
    skillLevel: skillLevelOf(wc.skills, prof.skill),
    managementLevel: skillLevelOf(wc.skills, "management"),
    hasHome: Boolean(wc.player.homeSceneId),
    hasOffice: wc.flags.businessOffice === true,
    hasComputer: owned.has("item_computer"),
    hasTricycle: owned.has("item_tricycle") || vehicleRows.some((v) => v.kind === "tricycle"),
    hasStallEquipment: owned.has("item_stall_equipment"),
    hasBusinessEquipment: owned.has("item_business_equipment"),
    hasEmployment: wc.employment !== null,
    owned,
    vehicleKinds: vehicleRows.map((v) => v.kind),
  };
}

function projectView(_wc: WorkContext, prof: ProfessionDef, bctx: Awaited<ReturnType<typeof businessContextOf>>) {
  const project = businessProjectOf(prof, bctx);
  const skill = skillOf(prof.skill)!;
  return {
    professionId: prof.id,
    name: prof.name,
    skillId: skill.id,
    skillName: skill.name,
    icon: skill.icon,
    tier: prof.tier,
    startupCost: project.startupCost,
    eligible: project.eligible,
    requirements: project.requirements,
    expectedDailyMin: project.expectedDailyMin,
    expectedDailyMax: project.expectedDailyMax,
    desc: prof.desc,
  };
}

/** 面试判定共用：硬门槛 + 成功率 + 当日确定性掷骰 */
function runInterview(
  wc: WorkContext,
  prof: ProfessionDef,
  channel: string,
  inviteBonus = 0,
): { hired: boolean; chance: number; roll: number; message: string; } {
  const level = skillLevelOf(wc.skills, prof.skill);
  if (level < prof.reqSkillLevel) {
    return {
      hired: false,
      chance: 0,
      roll: 0,
      message: `技能不达标：${prof.name}需${skillOf(prof.skill)?.name} ${prof.reqSkillLevel} 级（当前 ${level} 级），先做低档岗位或上课攒熟练度。`,
    };
  }
  const chance = interviewChance({
    prof,
    skillLevel: level,
    subSkillLevel: prof.subSkill ? skillLevelOf(wc.skills, prof.subSkill) : 1,
    charm: wc.stats.charm,
    statValue: statValueOf(wc, prof.skill),
    reputation: wc.player.reputation,
    inviteBonus,
  });
  const roll = interviewRoll(wc.save.seed, wc.day, prof.id, channel);
  const hired = roll <= chance;
  return {
    hired,
    chance,
    roll,
    message: hired
      ? `面试通过（成功率 ${chance}%，掷骰 ${roll}），录用为${prof.name}，日结 ¥${prof.dailyPay[0]}–${prof.dailyPay[1]}。`
      : `面试没过（成功率 ${chance}%，掷骰 ${roll}），对方说再考虑考虑，明天可以再来试试。`,
  };
}

const skillGainShape = z.object({
  skillId: z.string(),
  name: z.string(),
  level: z.number(),
  leveledUp: z.boolean(),
});

export const Actions = {
  // -----------------------------------------------------------------------
  // 存档 / 世界入口
  // -----------------------------------------------------------------------

  createSave: defineAction({
    description: "新建存档与主角（2026/06/01 08:00，起点老城·站前商业街）。",
    request: z.object({
      name: z.string().trim().min(1).max(60).optional(),
      playerName: z.string().trim().min(1).max(20).default("陈默"),
      gender: z.enum(["f", "m"]).default("m"),
      slot: z.number().int().min(1).max(20).default(1),
    }),
    response: z.object({
      saveId: z.number(),
      seed: z.string(),
      slot: z.number(),
      player: z.object({
        name: z.string(),
        gender: z.string(),
        money: z.number(),
        currentSceneId: z.string(),
        currentSceneName: z.string(),
        gameMinute: z.number(),
        timeText: z.string(),
      }),
    }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const seed = `lj-${nowMs().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
      const startMinute = 8 * 60;
      const startSceneId = "scene_oldtown_street";
      const [save] = await db
        .insert(schema.saves)
        .values({
          slot: args.slot,
          name: args.name ?? "临江日常",
          seed,
          auto: 0,
          updatedAt: nowMs(),
        })
        .returning();
      if (!save) throw new Error("创建存档失败。");
      const [player] = await db
        .insert(schema.players)
        .values({
          saveId: save.id,
          name: args.playerName,
          gender: args.gender,
          money: STARTING_MONEY,
          currentSceneId: startSceneId,
          gameMinute: startMinute,
          // Wave 15：新档初始无房，先找工作攒钱再租房（老档保留合租小屋）
          homeSceneId: null,
          housingId: null,
          flags: JSON.stringify({ housingState: "homeless", worldVersion: WORLD_VERSION, ...defaultHeroFlags(seed) }),
        })
        .returning();
      if (!player) throw new Error("创建主角失败。");
      await db.insert(schema.sceneStates).values({
        saveId: save.id,
        sceneId: startSceneId,
        visited: 1,
        lastEnteredAt: nowMs(),
      });
      await db.insert(schema.notifications).values({
        saveId: save.id,
        kind: "guide",
        target: "status",
        text: "你刚到临江，还没有住处。先找工作日结攒钱（公司问/中介/Boss直聘/小红书），再去中介或小红书招租帖租房安家；没房时可睡网吧包夜/宾馆/公园长椅。",
      });
      ctx.invalidateQueries();
      return {
        saveId: save.id,
        seed,
        slot: save.slot,
        player: {
          name: player.name,
          gender: player.gender,
          money: player.money,
          currentSceneId: player.currentSceneId,
          currentSceneName: sceneName(player.currentSceneId),
          gameMinute: player.gameMinute,
          timeText: formatDayTime(player.gameMinute),
        },
      };
    },
  }),

  listSaves: defineAction({
    description: "列出全部存档位与主角概况，供选档界面使用。",
    request: z.object({}),
    response: z.object({
      saves: z.array(
        z.object({
          saveId: z.number(),
          slot: z.number(),
          name: z.string(),
          seed: z.string(),
          playerName: z.string(),
          currentSceneId: z.string(),
          currentSceneName: z.string(),
          gameMinute: z.number(),
          timeText: z.string(),
          updatedAt: z.number(),
          adultMode: z.boolean(),
        }),
      ),
    }),
    async handler(ctx) {
      const db = ctx.db<typeof schema>();
      const saveRows = await db.select().from(schema.saves).orderBy(asc(schema.saves.slot), asc(schema.saves.id));
      const saves = [];
      for (const save of saveRows) {
        const [player] = await db.select().from(schema.players).where(eq(schema.players.saveId, save.id)).limit(1);
        saves.push({
          saveId: save.id,
          slot: save.slot,
          name: save.name,
          seed: save.seed,
          playerName: player?.name ?? "",
          currentSceneId: player?.currentSceneId ?? "scene_oldtown_street",
          currentSceneName: sceneName(player?.currentSceneId ?? "scene_oldtown_street"),
          gameMinute: player?.gameMinute ?? 0,
          timeText: formatDayTime(player?.gameMinute ?? 0),
          updatedAt: save.updatedAt,
          adultMode: save.adultMode === 1,
        });
      }
      return { saves };
    },
  }),

  getGameState: defineAction({
    description: "读取一个存档的主角概况与当前场景，供主界面显示。Wave 1 扩展 hungry/exhausted、home、billsSummary。",
    request: z.object({ saveId: z.number().int().positive() }),
    response: z.object({
      save: z.object({ saveId: z.number(), name: z.string(), seed: z.string(), slot: z.number(), adultMode: z.boolean() }),
      settings: z.object({ adultMode: z.boolean(), plotTestEnabled: z.boolean() }),
      player: z.object({
        name: z.string(),
        gender: z.string(),
        money: z.number(),
        energy: z.number(),
        satiety: z.number(),
        mood: z.number(),
        health: z.number(),
        knowledge: z.number(),
        charm: z.number(),
        physique: z.number(),
        agility: z.number(),
        nerve: z.number(),
        reputation: z.number(),
        injuries: z.array(z.string()),
        gameMinute: z.number(),
        timeText: z.string(),
        currentSceneId: z.string(),
        currentSceneName: z.string(),
        currentDistrictId: z.string(),
        currentDistrictName: z.string(),
        currentSceneType: z.string(),
        currentNodeId: z.string(),
        hungry: z.boolean(),
        exhausted: z.boolean(),
        /** Wave 12 五维有效值（含装备加成） */
        stats: fiveStatsShape,
        injury: injuryShape,
        /** Wave 22 主角形象：立绘/背景/形象名，未设置默认普通人+种子随机背景 */
        heroSpriteId: z.string(),
        heroBgId: z.string(),
        heroLabel: z.string(),
      }),
      unreadNotifications: z.number(),
      home: z.object({
        homeSceneId: z.string(),
        homeSceneName: z.string(),
        hasHome: z.boolean(),
        housingState: z.string(),
      }),
      billsSummary: z.object({
        unpaidCount: z.number(),
        nextDueDay: z.number(),
        nextDueAmount: z.number(),
      }),
    }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const { save, player: rawPlayer } = await loadSaveAndPlayer(ctx, args.saveId);
      const player = await ensureHome(ctx, rawPlayer);
      const { stats: fiveStats, player: playerWithStats } = await ensureStats(ctx, save, player);
      const equipState = await loadEquipmentState(ctx, args.saveId, playerWithStats);
      const status = statusView(fiveStats, equipState.summary);
      const flags = parseJson<Record<string, unknown>>(playerWithStats.flags, {});
      const injury = injuryOfPlayer(player);
      const injuries = [...new Set([
        ...(Array.isArray(flags.injuries) ? (flags.injuries as string[]) : []),
        ...(injury ? [injury.label] : []),
      ])];
      const homeSceneId = player.homeSceneId ?? "";
      const housingState = normalizeLease(flags.lease)
        ? "rented"
        : flags.housingState === "homeless"
          ? "homeless"
          : "legacy";
      const notifRows = await db
        .select({ read: schema.notifications.read })
        .from(schema.notifications)
        .where(eq(schema.notifications.saveId, args.saveId));
      return {
        save: { saveId: save.id, name: save.name, seed: save.seed, slot: save.slot, adultMode: save.adultMode === 1 },
        settings: { adultMode: save.adultMode === 1, plotTestEnabled: plotTestEnabledOf(player) },
        player: {
          name: player.name,
          gender: player.gender,
          money: player.money,
          energy: player.energy,
          satiety: player.satiety,
          mood: player.mood,
          health: player.health,
          knowledge: player.knowledge,
          charm: player.charm,
          physique: player.physique,
          agility: player.agility,
          nerve: player.nerve,
          reputation: player.reputation,
          injuries,
          gameMinute: player.gameMinute,
          timeText: formatDayTime(player.gameMinute),
          currentSceneId: player.currentSceneId,
          currentSceneName: sceneName(player.currentSceneId),
          currentDistrictId: SCENES[player.currentSceneId]?.districtId ?? "oldtown",
          currentDistrictName: districtLabel(SCENES[player.currentSceneId]?.districtId ?? "oldtown"),
          currentSceneType: SCENES[player.currentSceneId]?.type ?? "",
          currentNodeId: (() => {
            const n = nodeOfScene(player.currentSceneId);
            return n?.parentId || n?.id || WORLD_NODE_ID;
          })(),
          ...needFlags(player.satiety, player.energy),
          stats: status.effective,
          injury: injuryView(injury, player),
          ...heroLookOf(flags, save.seed),
        },
        unreadNotifications: notifRows.filter((r) => r.read === 0).length,
        home: {
          homeSceneId,
          homeSceneName: homeSceneId ? sceneName(homeSceneId) : "暂无住所",
          hasHome: Boolean(homeSceneId),
          housingState,
        },
        billsSummary: await billsSummaryOf(ctx, save, dayIndex(player.gameMinute), player),
      };
    },
  }),

  getScenePeople: defineAction({
    description:
      "场景页「附近的人」：按 §6.1 真实在场与容量模型，返回当前场景此刻可见的人（固定名单必在场 + 访客按容量随机抽样）；同一分钟重复查询结果一致，换天/换时段自然浮动。",
    request: z.object({ saveId: z.number().int().positive() }),
    response: z.object({
      sceneId: z.string(),
      sceneName: z.string(),
      sceneType: z.string(),
      timeText: z.string(),
      capacity: z.number(),
      candidateCount: z.number(),
      fixedCount: z.number(),
      overflow: z.number(),
      people: z.array(
        z.object({
          npcId: z.string(),
          name: z.string(),
          title: z.string(),
          age: z.number(),
          gender: z.string(),
          appearanceScore: z.number(),
          focus: z.boolean(),
          glow: z.enum(["green", "blue", "gold"]).nullable(),
          authored: z.boolean(),
          tagline: z.string(),
          avatarId: z.string(),
          spriteId: z.string(),
          bgId: z.string(),
          role: z.string(),
          pinned: z.boolean(),
          met: z.boolean(),
          affection: z.number(),
          familiarity: z.number(),
          /** Wave46：今天是否已给此人送过礼（送礼按钮灰色「今日已送」） */
          giftedToday: z.boolean(),
          // Wave 14 只增：NPC 职业派生（未成年/学生为 null）
          profession: z.string().nullable(),
          professionId: z.string().nullable(),
          skillTitle: z.string().nullable(),
          skillLevel: z.number().nullable(),
        }),
      ),
    }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const { save, player } = await loadSaveAndPlayer(ctx, args.saveId);
      const sceneId = player.currentSceneId;
      const scene = SCENES[sceneId];
      if (!scene) {
        return {
          sceneId,
          sceneName: sceneId,
          sceneType: "",
          timeText: formatDayTime(player.gameMinute),
          capacity: 0,
          candidateCount: 0,
          fixedCount: 0,
          overflow: 0,
          people: [],
        };
      }
      const presence = getScenePresence(save.seed, sceneId, player.gameMinute);
      // Wave48：剧情阶段轨迹覆写调整在场（带离移除/带到加入）
      presence.people = await applyPlotOverridesToPeople(
        ctx, save, player, sceneId, player.gameMinute, presence.people,
      );
      const stateRows = await db
        .select()
        .from(schema.npcStates)
        .where(eq(schema.npcStates.saveId, args.saveId));
      const stateByNpc = new Map(stateRows.map((row) => [row.npcId, row]));
      const people = presence.people.map((person) => {
        const st = stateByNpc.get(person.npcId);
        const npcProf = npcProfessionOf(save.seed, person.npcId, scene.districtId, person.age, person.title);
        return {
          ...person,
          met: st ? st.met !== 0 : false,
          affection: st?.affection ?? 0,
          familiarity: st?.familiarity ?? 0,
          giftedToday: parseJson<Record<string, unknown>>(st?.flags, {}).lastGiftDay === dayIndex(player.gameMinute),
          profession: npcProf?.profession ?? null,
          professionId: npcProf?.professionId ?? null,
          skillTitle: npcProf?.skillTitle ?? null,
          skillLevel: npcProf?.skillLevel ?? null,
        };
      });
      // Wave 14：创业员工在生意场景真实在场（不在固定名单里则注入）
      {
        const pflags = parseJson<Record<string, unknown>>(player.flags, {});
        const biz = normalizeBusiness(pflags.business);
        if (biz && biz.sceneId === sceneId) {
          for (const emp of biz.employees) {
            if (people.some((p) => p.npcId === emp.npcId)) continue;
            const profile = generateNpcProfile(save.seed, emp.npcId, biz.districtId);
            const prof = professionOf(emp.professionId);
            people.push({
              npcId: emp.npcId,
              name: emp.name,
              title: prof ? `${prof.name}·${skillTitleOf(prof.skill, emp.skillLevel)}` : profile.title,
              age: profile.age,
              gender: profile.gender,
              appearanceScore: profile.appearanceScore,
              focus: false,
              glow: glowOf(profile.gender, profile.age, profile.appearanceScore),
              authored: false,
              tagline: `你的员工·${prof?.name ?? ""}`,
              avatarId: avatarIdOf(save.seed, emp.npcId, profile.gender, profile.age, profile.appearanceScore),
              spriteId: spriteIdOf(save.seed, emp.npcId, profile.gender, profile.age, profile.appearanceScore),
              bgId: bgIdOf(save.seed, emp.npcId),
              role: "员工",
              pinned: true,
              met: true,
              affection: 0,
              familiarity: 0,
              giftedToday: parseJson<Record<string, unknown>>(stateByNpc.get(emp.npcId)?.flags, {}).lastGiftDay === dayIndex(player.gameMinute),
              profession: prof?.name ?? null,
              professionId: emp.professionId,
              skillTitle: prof ? skillTitleOf(prof.skill, emp.skillLevel) : null,
              skillLevel: emp.skillLevel,
            });
          }
        }
      }
      // Wave 15：合租舍友在家真实在场（晚间/清晨概率在，种子确定性）
      {
        const pflags = parseJson<Record<string, unknown>>(player.flags, {});
        const lease = normalizeLease(pflags.lease);
        if (lease?.roommate && player.homeSceneId === sceneId && !people.some((p) => p.npcId === lease.roommate!.npcId)) {
          const hour = Math.floor((player.gameMinute % 1440) / 60);
          const homeChance = hour >= 19 || hour < 8 ? 0.85 : hour >= 12 && hour < 14 ? 0.4 : 0.15;
          if (seededRandom(save.seed, "roommate-home", dayIndex(player.gameMinute), hour) < homeChance) {
            const mate = lease.roommate;
            const st = stateByNpc.get(mate.npcId);
            const profile = generateNpcProfile(save.seed, mate.npcId, scene.districtId);
            people.push({
              npcId: mate.npcId,
              name: mate.name,
              title: `合租室友·${mate.job}`,
              age: mate.age,
              gender: mate.gender,
              appearanceScore: profile.appearanceScore,
              focus: false,
              glow: glowOf(mate.gender, mate.age, profile.appearanceScore),
              authored: false,
              tagline: "你的合租室友",
              avatarId: avatarIdOf(save.seed, mate.npcId, mate.gender, mate.age, profile.appearanceScore),
              spriteId: spriteIdOf(save.seed, mate.npcId, mate.gender, mate.age, profile.appearanceScore),
              bgId: bgIdOf(save.seed, mate.npcId),
              role: "室友",
              pinned: true,
              met: true,
              affection: st?.affection ?? 5,
              familiarity: st?.familiarity ?? 10,
              giftedToday: parseJson<Record<string, unknown>>(st?.flags, {}).lastGiftDay === dayIndex(player.gameMinute),
              profession: mate.job,
              professionId: null,
              skillTitle: null,
              skillLevel: null,
            });
          }
        }
      }
      return {
        sceneId,
        sceneName: scene.name,
        sceneType: scene.type,
        timeText: formatDayTime(player.gameMinute),
        capacity: people.length,
        candidateCount: presence.presentCandidates,
        fixedCount: presence.fixedCount,
        overflow: presence.overflow,
        people,
      };
    },
  }),

  travelTo: defineAction({
    description:
      "步行前往另一个场景：校验场景存在且不是当前场景 → 按步行耗时推进游戏时间（分钟）→ 更新玩家位置、场景到访记录与事件流水。",
    request: z.object({
      saveId: z.number().int().positive(),
      sceneId: z.string().trim().min(1).max(80),
    }),
    response: z.object({
      sceneId: z.string(),
      sceneName: z.string(),
      districtName: z.string(),
      minutes: z.number(),
      gameMinute: z.number(),
      timeText: z.string(),
      money: z.number(),
      satiety: z.number(),
      energy: z.number(),
      hungry: z.boolean(),
      exhausted: z.boolean(),
      notifications: z.array(z.string()),
    }),
    async handler(ctx, args) {
      const { player } = await loadSaveAndPlayer(ctx, args.saveId);
      const target = SCENES[args.sceneId];
      if (!target) throw new Error("没有这个地方。");
      if (target.id === player.currentSceneId) throw new Error("你已经在这里了。");
      assertAccess(player, target);
      const minutes = Math.ceil(walkMinutes(player.currentSceneId, target.id) * (injuryOfPlayer(player)?.moveFactor ?? 1));
      const { fresh, rollover } = await performTravel(ctx, args.saveId, player, target.id, {
        mode: "walk",
        label: "步行",
        minutes,
        cost: 0,
        available: true,
      }, null);
      return {
        sceneId: target.id,
        sceneName: target.name,
        districtName: districtLabel(target.districtId),
        minutes,
        gameMinute: fresh.gameMinute,
        timeText: formatDayTime(fresh.gameMinute),
        money: fresh.money,
        satiety: fresh.satiety,
        energy: fresh.energy,
        ...needFlags(fresh.satiety, fresh.energy),
        notifications: rollover.notifications,
      };
    },
  }),

  // -----------------------------------------------------------------------
  // 交通与车辆（Wave 2）：5 种方式方案 / 出行 / 车店 / 购车 / 已购车辆
  // -----------------------------------------------------------------------

  listTransportPlans: defineAction({
    description:
      "去某场景的 5 种交通方案（步行/公交/网约车/电动车/汽车）：总耗时与花费（等车时间隐藏），不可用给出中文原因。",
    request: z.object({
      saveId: z.number().int().positive(),
      sceneId: z.string().trim().min(1).max(80),
    }),
    response: z.object({
      fromSceneId: z.string(),
      toSceneId: z.string(),
      toSceneName: z.string(),
      distanceMin: z.number(),
      km: z.number(),
      plans: z.array(
        z.object({
          mode: z.string(),
          label: z.string(),
          minutes: z.number(),
          cost: z.number(),
          available: z.boolean(),
          reason: z.string().optional(),
          owned: z.boolean().optional(),
          batteryUse: z.number().optional(),
          fuelUse: z.number().optional(),
        }),
      ),
    }),
    async handler(ctx, args) {
      const { player } = await loadSaveAndPlayer(ctx, args.saveId);
      const target = SCENES[args.sceneId];
      if (!target) throw new Error("没有这个地方。");
      if (target.id === player.currentSceneId) throw new Error("你已经在这里了。");
      assertAccess(player, target);
      const { vehicleRows } = await loadVehiclesAndLoans(ctx, args.saveId);
      const result = transportPlans(player.currentSceneId, target.id, {
        gameMinute: player.gameMinute,
        money: player.money,
        ebikeBattery: bestVehicleOfKind(vehicleRows, "ebike")?.batteryOrFuel ?? null,
        carFuel: bestVehicleOfKind(vehicleRows, "car")?.batteryOrFuel ?? null,
      });
      const moveFactor = injuryOfPlayer(player)?.moveFactor ?? 1;
      if (moveFactor !== 1) {
        for (const plan of result.plans) {
          if (plan.mode === "walk") plan.minutes = Math.ceil(plan.minutes * moveFactor);
        }
      }
      return { ...result, toSceneName: target.name };
    },
  }),

  travelWith: defineAction({
    description:
      "用指定交通方式前往另一场景：校验方式可用/现金/车辆状态 → 扣钱或电量油量 → 推进时间（衰减+跨天）→ 更新位置与流水。",
    request: z.object({
      saveId: z.number().int().positive(),
      sceneId: z.string().trim().min(1).max(80),
      mode: z.enum(["walk", "bus", "ridehail", "ebike", "car"]),
    }),
    response: z.object({
      mode: z.string(),
      label: z.string(),
      sceneId: z.string(),
      sceneName: z.string(),
      districtName: z.string(),
      minutes: z.number(),
      cost: z.number(),
      gameMinute: z.number(),
      timeText: z.string(),
      money: z.number(),
      satiety: z.number(),
      energy: z.number(),
      hungry: z.boolean(),
      exhausted: z.boolean(),
      notifications: z.array(z.string()),
      vehicle: z
        .object({
          id: z.number(),
          kind: z.string(),
          name: z.string(),
          batteryOrFuel: z.number(),
          condition: z.number(),
          purchasePrice: z.number(),
          loanRemaining: z.number().optional(),
        })
        .optional(),
    }),
    async handler(ctx, args) {
      const { player } = await loadSaveAndPlayer(ctx, args.saveId);
      const target = SCENES[args.sceneId];
      if (!target) throw new Error("没有这个地方。");
      if (target.id === player.currentSceneId) throw new Error("你已经在这里了。");
      assertAccess(player, target);
      const { vehicleRows, loanRows } = await loadVehiclesAndLoans(ctx, args.saveId);
      const ebike = bestVehicleOfKind(vehicleRows, "ebike");
      const car = bestVehicleOfKind(vehicleRows, "car");
      const result = transportPlans(player.currentSceneId, target.id, {
        gameMinute: player.gameMinute,
        money: player.money,
        ebikeBattery: ebike?.batteryOrFuel ?? null,
        carFuel: car?.batteryOrFuel ?? null,
      });
      const mode = args.mode as TransportMode;
      const plan = result.plans.find((p) => p.mode === mode);
      if (!plan) throw new Error("没有这种出行方式。");
      if (mode === "walk") plan.minutes = Math.ceil(plan.minutes * (injuryOfPlayer(player)?.moveFactor ?? 1));
      if (!plan.available) throw new Error(`${plan.label}现在用不了：${plan.reason ?? "不可用"}。`);
      const vehicle = mode === "ebike" ? ebike : mode === "car" ? car : null;
      const { fresh, rollover, vehicleAfter } = await performTravel(
        ctx,
        args.saveId,
        player,
        target.id,
        plan,
        vehicle,
      );
      return {
        mode: plan.mode,
        label: plan.label,
        sceneId: target.id,
        sceneName: target.name,
        districtName: districtLabel(target.districtId),
        minutes: plan.minutes,
        cost: plan.cost,
        gameMinute: fresh.gameMinute,
        timeText: formatDayTime(fresh.gameMinute),
        money: fresh.money,
        satiety: fresh.satiety,
        energy: fresh.energy,
        ...needFlags(fresh.satiety, fresh.energy),
        notifications: rollover.notifications,
        ...(vehicleAfter ? { vehicle: vehicleView(vehicleAfter, loanRows) } : {}),
      };
    },
  }),

  getVehicleShop: defineAction({
    description: "车店：车型价格/首付/可贷款期数与月供示例/是否已购。",
    request: z.object({ saveId: z.number().int().positive() }),
    response: z.object({
      money: z.number(),
      models: z.array(
        z.object({
          modelId: z.string(),
          kind: z.string(),
          name: z.string(),
          desc: z.string(),
          price: z.number(),
          downPayment: z.number(),
          canLoan: z.boolean(),
          monthsOptions: z.array(z.number()),
          monthlyExample: z.number(),
          monthlyByMonths: z.array(
            z.object({ months: z.number(), monthlyPayment: z.number() }),
          ),
          owned: z.boolean(),
        }),
      ),
    }),
    async handler(ctx, args) {
      const { player } = await loadSaveAndPlayer(ctx, args.saveId);
      const { vehicleRows } = await loadVehiclesAndLoans(ctx, args.saveId);
      const models = VEHICLE_MODELS.map((model) => {
        const downPayment = model.canLoan ? downPaymentFor(model.price) : model.price;
        const principal = model.price - downPayment;
        const monthlyByMonths = model.canLoan
          ? LOAN_MONTHS_OPTIONS.map((months) => ({
              months,
              monthlyPayment: monthlyPaymentFor(principal, LOAN_ANNUAL_RATE, months),
            }))
          : [];
        return {
          modelId: model.modelId,
          kind: model.kind,
          name: model.name,
          desc: model.desc,
          price: model.price,
          downPayment,
          canLoan: model.canLoan,
          monthsOptions: model.canLoan ? [...LOAN_MONTHS_OPTIONS] : [],
          monthlyExample: model.canLoan
            ? monthlyPaymentFor(principal, LOAN_ANNUAL_RATE, LOAN_EXAMPLE_MONTHS)
            : 0,
          monthlyByMonths,
          owned: vehicleRows.some((v) => v.kind === model.kind && v.name === model.name),
        };
      });
      return { money: player.money, models };
    },
  }),

  buyVehicle: defineAction({
    description:
      "买车：电动车全款；汽车可全款或贷款（首付 30%，12/24/36 期，年利率 6%，每月还款+车险账单）。",
    request: z.object({
      saveId: z.number().int().positive(),
      modelId: z.string().trim().min(1).max(40),
      months: z.number().int().positive().optional(),
    }),
    response: z.object({
      vehicle: z.object({
        id: z.number(),
        kind: z.string(),
        name: z.string(),
        batteryOrFuel: z.number(),
        condition: z.number(),
        purchasePrice: z.number(),
        loanRemaining: z.number().optional(),
      }),
      loan: z
        .object({
          id: z.number(),
          kind: z.string(),
          remaining: z.number(),
          monthlyPayment: z.number(),
          dueDay: z.number(),
          nextDueDay: z.number(),
          status: z.string(),
        })
        .optional(),
      money: z.number(),
      paidNow: z.number(),
    }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const { player } = await loadSaveAndPlayer(ctx, args.saveId);
      const model = vehicleModelOf(args.modelId);
      if (!model) throw new Error("车店里没有这个车型。");
      const useLoan = args.months !== undefined;
      if (useLoan && !model.canLoan) throw new Error(`${model.name}不能贷款，只能全款。`);
      if (useLoan && !(LOAN_MONTHS_OPTIONS as readonly number[]).includes(args.months as number)) {
        throw new Error("贷款期数只能选 12、24 或 36 期。");
      }
      const downPayment = model.canLoan ? downPaymentFor(model.price) : model.price;
      const paidNow = useLoan ? downPayment : model.price;
      if (player.money < paidNow) {
        throw new Error(
          `现金不够：${useLoan ? "首付" : "全款"}要 ¥${paidNow}，你只有 ¥${player.money}。`,
        );
      }
      const currentDay = dayIndex(player.gameMinute);
      let loanRow: LoanRow | null = null;
      if (useLoan) {
        const principal = model.price - downPayment;
        const [inserted] = await db
          .insert(schema.loans)
          .values({
            saveId: args.saveId,
            kind: LOAN_KIND,
            principal,
            remaining: principal,
            annualRate: LOAN_ANNUAL_RATE,
            months: args.months as number,
            monthlyPayment: monthlyPaymentFor(principal, LOAN_ANNUAL_RATE, args.months as number),
            dueDay: currentDay,
            status: "active",
          })
          .returning();
        loanRow = inserted ?? null;
      }
      const [vehicleRow] = await db
        .insert(schema.vehicles)
        .values({
          saveId: args.saveId,
          kind: model.kind,
          name: model.name,
          purchasePrice: model.price,
          condition: model.condition,
          batteryOrFuel: 100,
          loanId: loanRow?.id ?? null,
          insuredUntil: model.kind === "car" ? currentDay + VEHICLE_BILL_CYCLE_DAYS : null,
        })
        .returning();
      if (!vehicleRow) throw new Error("购车落库失败。");
      const money = player.money - paidNow;
      await db.update(schema.players).set({ money }).where(eq(schema.players.id, player.id));
      await db.insert(schema.eventLog).values({
        saveId: args.saveId,
        gameMinute: player.gameMinute,
        type: "purchase",
        text: useLoan
          ? `贷款买了${model.name}：首付 ¥${paidNow}，${args.months} 期月供 ¥${loanRow?.monthlyPayment ?? 0}`
          : `全款买了${model.name} ¥${paidNow}`,
        dataJson: JSON.stringify({
          modelId: model.modelId,
          price: model.price,
          paidNow,
          months: args.months ?? null,
          delta: -paidNow,
        }),
      });
      ctx.invalidateQueries();
      return {
        vehicle: vehicleView(vehicleRow, loanRow ? [loanRow] : []),
        ...(loanRow ? { loan: loanView(loanRow, currentDay) } : {}),
        money,
        paidNow,
      };
    },
  }),

  getVehicles: defineAction({
    description: "已购车辆（电量/油量/车况/贷款剩余）与贷款概览（剩余/月供/下一还款日）。",
    request: z.object({ saveId: z.number().int().positive() }),
    response: z.object({
      vehicles: z.array(
        z.object({
          id: z.number(),
          kind: z.string(),
          name: z.string(),
          batteryOrFuel: z.number(),
          condition: z.number(),
          purchasePrice: z.number(),
          loanRemaining: z.number().optional(),
        }),
      ),
      loans: z.array(
        z.object({
          id: z.number(),
          kind: z.string(),
          remaining: z.number(),
          monthlyPayment: z.number(),
          dueDay: z.number(),
          nextDueDay: z.number(),
          status: z.string(),
        }),
      ),
    }),
    async handler(ctx, args) {
      const { player } = await loadSaveAndPlayer(ctx, args.saveId);
      const { vehicleRows, loanRows } = await loadVehiclesAndLoans(ctx, args.saveId);
      const currentDay = dayIndex(player.gameMinute);
      return {
        vehicles: vehicleRows.map((v) => vehicleView(v, loanRows)),
        loans: loanRows.map((l) => loanView(l, currentDay)),
      };
    },
  }),

  // -----------------------------------------------------------------------
  // 生活底盘（Wave 1）：吃饭 / 等待 / 睡觉 / 钱包账单 / 背包 / 名册 / 日程 / 相册
  // -----------------------------------------------------------------------

  getHomeMeals: defineAction({
    description: "当前场景可吃的食物：售卖点在售 + 背包内可吃食物合并（source 区分 shop/bag）。",
    request: z.object({ saveId: z.number().int().positive() }),
    response: z.object({
      sceneId: z.string(),
      meals: z.array(
        z.object({
          itemId: z.string(),
          name: z.string(),
          price: z.number(),
          satiety: z.number(),
          mood: z.number(),
          minutes: z.number(),
          source: z.enum(["shop", "bag"]),
          qty: z.number().optional(),
        }),
      ),
    }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const { player } = await loadSaveAndPlayer(ctx, args.saveId);
      const meals: Array<{
        itemId: string;
        name: string;
        price: number;
        satiety: number;
        mood: number;
        minutes: number;
        source: "shop" | "bag";
        qty?: number;
      }> = foodsAtScene(player.currentSceneId, SCENES[player.currentSceneId]?.type).map((f) => ({
        itemId: f.itemId,
        name: f.name,
        price: f.price,
        satiety: f.satiety,
        mood: f.mood,
        minutes: f.minutes,
        source: "shop" as const,
      }));
      const invRows = await db.select().from(schema.inventory).where(eq(schema.inventory.saveId, args.saveId));
      for (const row of invRows) {
        const food = foodOf(row.itemId);
        if (!food || row.qty <= 0) continue;
        meals.push({
          itemId: food.itemId,
          name: food.name,
          price: food.price,
          satiety: food.satiety,
          mood: food.mood,
          minutes: food.minutes,
          source: "bag" as const,
          qty: row.qty,
        });
      }
      return { sceneId: player.currentSceneId, meals };
    },
  }),

  eatMeal: defineAction({
    description: "吃一份食物：校验当前场景售卖点或背包，扣钱/扣物品，加饱食/心情，推进耗时并走需求衰减与跨天结算。",
    request: z.object({
      saveId: z.number().int().positive(),
      itemId: z.string().trim().min(1).max(80),
      source: z.enum(["shop", "bag"]).optional(),
    }),
    response: z.object({
      money: z.number(),
      satiety: z.number(),
      energy: z.number(),
      mood: z.number(),
      gameMinute: z.number(),
      timeText: z.string(),
      deltas: z.array(z.string()),
      hungry: z.boolean(),
      exhausted: z.boolean(),
      notifications: z.array(z.string()),
    }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const { player } = await loadSaveAndPlayer(ctx, args.saveId);
      const food = foodOf(args.itemId);
      if (!food) throw new Error("没有这种食物。");
      const inShop = foodsAtScene(player.currentSceneId, SCENES[player.currentSceneId]?.type).some((f) => f.itemId === food.itemId);
      const [invRow] = await db
        .select()
        .from(schema.inventory)
        .where(and(eq(schema.inventory.saveId, args.saveId), eq(schema.inventory.itemId, food.itemId)))
        .limit(1);
      const inBag = !!invRow && invRow.qty > 0;
      const source = args.source ?? (inShop ? "shop" : "bag");
      if (source === "shop" && !inShop) throw new Error("这里买不到这个。换个有售卖点的地方，或吃背包里的。");
      if (source === "bag" && !inBag) throw new Error("背包里没有这个。");
      if (source === "shop") {
        // Wave46 地点门控：餐饮场景走点餐岗位，超市/便利店走购物岗位（店员不在场关门）
        const scene = SCENES[player.currentSceneId];
        const kind: SceneFunctionKind = scene && sceneFunctionKinds(scene.type).includes("order") ? "order" : "shop";
        assertSceneFunction(scene, kind, player.gameMinute);
      }
      if (source === "shop" && player.money < food.price) throw new Error(`现金不够：${food.name}要 ¥${food.price}。`);

      const decayed = applyTimeDecay({ satiety: player.satiety, energy: player.energy }, food.minutes);
      const satiety = clampStat(decayed.satiety + food.satiety);
      const energy = clampStat(decayed.energy + (food.energy ?? 0));
      const mood = clampStat(player.mood + food.mood);
      const money = source === "shop" ? player.money - food.price : player.money;
      const newMinute = player.gameMinute + food.minutes;

      if (source === "bag" && invRow) {
        if (invRow.qty <= 1) {
          await db.delete(schema.inventory).where(eq(schema.inventory.id, invRow.id));
        } else {
          await db.update(schema.inventory).set({ qty: invRow.qty - 1 }).where(eq(schema.inventory.id, invRow.id));
        }
      }
      const { player: fresh, rollover } = await commitTimeAdvance(ctx, args.saveId, player, newMinute, {
        money,
        satiety,
        energy,
        mood,
      });
      await db.insert(schema.eventLog).values({
        saveId: args.saveId,
        gameMinute: newMinute,
        type: "eat",
        text: source === "shop" ? `买了${food.name} ¥${food.price}` : `吃了背包里的${food.name}`,
        dataJson: JSON.stringify({
          itemId: food.itemId,
          source,
          price: source === "shop" ? food.price : 0,
          delta: source === "shop" ? -food.price : 0,
        }),
      });
      ctx.invalidateQueries();
      const deltas: string[] = [];
      if (food.satiety !== 0) deltas.push(`饱食 +${food.satiety}`);
      if (food.mood !== 0) deltas.push(`心情 +${food.mood}`);
      if (source === "shop") deltas.push(`现金 −¥${food.price}`);
      deltas.push(`时间 +${food.minutes} 分钟`);
      return {
        money: fresh.money,
        satiety: fresh.satiety,
        energy: fresh.energy,
        mood: fresh.mood,
        gameMinute: fresh.gameMinute,
        timeText: formatDayTime(fresh.gameMinute),
        deltas,
        ...needFlags(fresh.satiety, fresh.energy),
        notifications: rollover.notifications,
      };
    },
  }),

  waitMinutes: defineAction({
    description: "原地等待 5/15/30/60/120 分钟：推进时间 + 需求衰减 + 跨天处理。",
    request: z.object({
      saveId: z.number().int().positive(),
      minutes: z.number().int().refine((v) => (WAIT_OPTIONS as readonly number[]).includes(v), "等待时长只接受 5/15/30/60/120 分钟"),
    }),
    response: z.object({
      gameMinute: z.number(),
      timeText: z.string(),
      satiety: z.number(),
      energy: z.number(),
      mood: z.number(),
      health: z.number(),
      money: z.number(),
      hungry: z.boolean(),
      exhausted: z.boolean(),
      bills: z.array(z.object({ kind: z.string(), amount: z.number(), paid: z.boolean() })),
      notifications: z.array(z.string()),
    }),
    async handler(ctx, args) {
      const { player } = await loadSaveAndPlayer(ctx, args.saveId);
      const decayed = applyTimeDecay({ satiety: player.satiety, energy: player.energy }, args.minutes);
      const { player: fresh, rollover } = await commitTimeAdvance(
        ctx,
        args.saveId,
        player,
        player.gameMinute + args.minutes,
        { satiety: decayed.satiety, energy: decayed.energy },
      );
      ctx.invalidateQueries();
      return {
        gameMinute: fresh.gameMinute,
        timeText: formatDayTime(fresh.gameMinute),
        satiety: fresh.satiety,
        energy: fresh.energy,
        mood: fresh.mood,
        health: fresh.health,
        money: fresh.money,
        ...needFlags(fresh.satiety, fresh.energy),
        bills: rollover.bills,
        notifications: rollover.notifications,
      };
    },
  }),

  sleep: defineAction({
    description: "在家（租约房/老档合租小屋）或宿舍睡觉：睡到下一个 07:00，恢复精力/心情/健康，触发跨天账单结算。无房用 sleepHomeless（网吧/宾馆/长椅）。",
    request: z.object({ saveId: z.number().int().positive() }),
    response: z.object({
      sleptMinutes: z.number(),
      newDay: z.number(),
      gameMinute: z.number(),
      timeText: z.string(),
      bills: z.array(z.object({ kind: z.string(), amount: z.number(), paid: z.boolean() })),
      notifications: z.array(z.string()),
      player: z.object({
        money: z.number(),
        energy: z.number(),
        satiety: z.number(),
        mood: z.number(),
        health: z.number(),
      }),
    }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const { player: rawPlayer } = await loadSaveAndPlayer(ctx, args.saveId);
      const player = await ensureHome(ctx, rawPlayer);
      const scene = SCENES[player.currentSceneId];
      const atHome = Boolean(player.homeSceneId) && player.currentSceneId === player.homeSceneId;
      const atDorm = scene?.type === "dormitory";
      if (!atHome && !atDorm) {
        if (!player.homeSceneId) {
          throw new Error("你暂无住所：去网咖包夜、宾馆开房或公园长椅，用住房卡里的无房睡眠；攒够钱尽快租房安家。");
        }
        throw new Error(`只能在家里或宿舍睡觉。先回${sceneName(player.homeSceneId)}吧。`);
      }
      const plan = sleepPlan(player.gameMinute);
      const recovered = applySleepRecovery({
        satiety: player.satiety,
        energy: player.energy,
        mood: player.mood,
        health: player.health,
      });
      const sleepInjury = injuryOfPlayer(player);
      // Wave 17 家具加成：在家睡，床/沙发/绿植提升精力与心情
      if (atHome) {
        const fb = furnitureBonuses(normalizeFurniture(parseJson<Record<string, unknown>>(player.flags, {}).furniture));
        recovered.energy = Math.min(100, recovered.energy + fb.sleepEnergy);
        recovered.mood = clampStat(recovered.mood + fb.mood);
      }
      if (sleepInjury) {
        recovered.energy = Math.round(recovered.energy * sleepInjury.energyRecoveryFactor);
        recovered.health = player.health + Math.max(0, Math.round((recovered.health - player.health) * sleepInjury.energyRecoveryFactor));
      }
      const { player: fresh, rollover } = await commitTimeAdvance(ctx, args.saveId, player, plan.wakeMinute, {
        satiety: recovered.satiety,
        energy: recovered.energy,
        mood: recovered.mood,
        health: recovered.health,
      });
      await db.insert(schema.eventLog).values({
        saveId: args.saveId,
        gameMinute: plan.wakeMinute,
        type: "sleep",
        text: `睡了 ${Math.floor(plan.sleptMinutes / 60)} 小时 ${plan.sleptMinutes % 60} 分钟，${formatDayTime(plan.wakeMinute)} 醒来`,
        dataJson: JSON.stringify({ sleptMinutes: plan.sleptMinutes, wakeMinute: plan.wakeMinute }),
      });
      ctx.invalidateQueries();
      return {
        sleptMinutes: plan.sleptMinutes,
        newDay: dayIndex(plan.wakeMinute) + 1,
        gameMinute: fresh.gameMinute,
        timeText: formatDayTime(fresh.gameMinute),
        bills: rollover.bills,
        notifications: rollover.notifications,
        player: {
          money: fresh.money,
          energy: fresh.energy,
          satiety: fresh.satiety,
          mood: fresh.mood,
          health: fresh.health,
        },
      };
    },
  }),

  getWallet: defineAction({
    description: "钱包：现金、银行存款余额（Wave50）、账单（含逾期）、最近流水（event_log）、贷款概览。",
    request: z.object({ saveId: z.number().int().positive() }),
    response: z.object({
      money: z.number(),
      bankBalance: z.number(),
      bills: z.array(
        z.object({
          id: z.number(),
          kind: z.string(),
          amount: z.number(),
          dueGameDay: z.number(),
          dueText: z.string(),
          status: z.string(),
          autoPay: z.boolean(),
        }),
      ),
      transactions: z.array(
        z.object({
          minute: z.number(),
          type: z.string(),
          text: z.string(),
          delta: z.number().optional(),
        }),
      ),
      loans: z.array(
        z.object({
          id: z.number(),
          kind: z.string(),
          remaining: z.number(),
          monthlyPayment: z.number(),
          dueDay: z.number(),
          nextDueDay: z.number(),
          status: z.string(),
        }),
      ),
    }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const { player } = await loadSaveAndPlayer(ctx, args.saveId);
      const billRows = await db
        .select()
        .from(schema.bills)
        .where(eq(schema.bills.saveId, args.saveId))
        .orderBy(desc(schema.bills.dueGameDay), desc(schema.bills.id))
        .limit(50);
      const txRows = await db
        .select()
        .from(schema.eventLog)
        .where(
          and(
            eq(schema.eventLog.saveId, args.saveId),
            inArray(schema.eventLog.type, ["eat", "travel", "bill_paid", "bill_overdue", "purchase", "sleep", "bank_deposit", "bank_withdraw", "bank_interest", "library_fine"]),
          ),
        )
        .orderBy(desc(schema.eventLog.id))
        .limit(50);
      const loanRows = await db.select().from(schema.loans).where(eq(schema.loans.saveId, args.saveId));
      return {
        money: player.money,
        bankBalance: normalizeBankState(parseJson<Record<string, unknown>>(player.flags, {}).bank).balance,
        bills: billRows.map(billView),
        transactions: txRows.map((r) => {
          const data = parseJson<Record<string, unknown>>(r.dataJson, {});
          const base = { minute: r.gameMinute, type: r.type, text: r.text };
          return typeof data.delta === "number" ? { ...base, delta: data.delta } : base;
        }),
        loans: loanRows.map((r) => loanView(r, dayIndex(player.gameMinute))),
      };
    },
  }),

  payBill: defineAction({
    description: "手动补缴一张未付账单：校验未付 + 余额足够后扣款落账。",
    request: z.object({ saveId: z.number().int().positive(), billId: z.number().int().positive() }),
    response: z.object({
      paid: z.boolean(),
      money: z.number(),
      bill: z.object({
        id: z.number(),
        kind: z.string(),
        amount: z.number(),
        dueGameDay: z.number(),
        dueText: z.string(),
        status: z.string(),
        autoPay: z.boolean(),
      }),
    }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const { player } = await loadSaveAndPlayer(ctx, args.saveId);
      const [bill] = await db
        .select()
        .from(schema.bills)
        .where(and(eq(schema.bills.saveId, args.saveId), eq(schema.bills.id, args.billId)))
        .limit(1);
      if (!bill) throw new Error("找不到这张账单。");
      if (bill.status === "paid") throw new Error("这张账单已经付过了。");
      if (player.money < bill.amount) {
        throw new Error(`现金不够：${billLabel(bill.kind)}要 ¥${bill.amount}，你只有 ¥${player.money}。`);
      }
      const money = player.money - bill.amount;
      await db.update(schema.players).set({ money }).where(eq(schema.players.id, player.id));
      await db
        .update(schema.bills)
        .set({ status: "paid", paidAt: nowMs() })
        .where(eq(schema.bills.id, bill.id));
      await db.insert(schema.eventLog).values({
        saveId: args.saveId,
        gameMinute: player.gameMinute,
        type: "bill_paid",
        text: `补缴${billLabel(bill.kind)} ¥${bill.amount}`,
        dataJson: JSON.stringify({ kind: bill.kind, amount: bill.amount, billId: bill.id, delta: -bill.amount }),
      });
      ctx.invalidateQueries();
      return { paid: true, money, bill: billView({ ...bill, status: "paid", paidAt: nowMs() }) };
    },
  }),

  getInventory: defineAction({
    description: "背包：物品目录元数据 + 数量，可吃食物标记 usable。",
    request: z.object({ saveId: z.number().int().positive() }),
    response: z.object({
      items: z.array(
        z.object({
          itemId: z.string(),
          name: z.string(),
          desc: z.string(),
          type: z.string(),
          qty: z.number(),
          usable: z.boolean(),
          meta: z.record(z.string(), z.unknown()),
        }),
      ),
    }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      await loadSaveAndPlayer(ctx, args.saveId);
      const rows = await db.select().from(schema.inventory).where(eq(schema.inventory.saveId, args.saveId));
      return {
        items: rows
          .filter((r) => r.qty > 0)
          .map((r) => {
            const def = ITEMS[r.itemId];
            const food = foodOf(r.itemId);
            const equip = equipmentOf(r.itemId);
            const meta = parseJson<Record<string, unknown>>(r.metaJson, {});
            return {
              itemId: r.itemId,
              // Wave50 借阅图书在背包里显示具体书名
              name: typeof meta.title === "string" && meta.title
                ? `《${meta.title}》`
                : def?.name ?? food?.name ?? equip?.name ?? r.itemId,
              desc:
                def?.desc ??
                (food
                  ? `可食用：饱食 +${food.satiety}`
                  : equip
                    ? `${SLOT_LABELS[equip.slot]}装备：${bonusTextOf(equip)}`
                    : "一件随身物品。"),
              type: def?.type ?? (food ? "food" : equip ? "equipment" : "misc"),
              qty: r.qty,
              usable: !!food,
              meta,
            };
          }),
      };
    },
  }),

  // -----------------------------------------------------------------------
  // Wave 12 五维与装备
  // -----------------------------------------------------------------------

  getStatus: defineAction({
    description: "五维状态：力量/敏捷/体质/魅力/智力（基础+装备加成+有效值+经验进度）与派生生命/负重/社交。老档自动补掷。",
    request: z.object({ saveId: z.number().int().positive() }),
    response: statusShape,
    async handler(ctx, args) {
      const { save, player: rawPlayer } = await loadSaveAndPlayer(ctx, args.saveId);
      const { stats, player } = await ensureStats(ctx, save, rawPlayer);
      const equip = await loadEquipmentState(ctx, args.saveId, player);
      return statusView(stats, equip.summary, injuryView(injuryOfPlayer(player), player));
    },
  }),

  getEquipment: defineAction({
    description:
      "装备全貌：五槽位服饰配饰穿戴、背包装备实例（耐久/加成/维修价）、当前场景商店可买清单、锻炼可用性。",
    request: z.object({ saveId: z.number().int().positive() }),
    response: z.object({
      slots: z.array(
        z.object({
          slot: z.string(),
          slotLabel: z.string(),
          item: equipInstanceShape.nullable(),
        }),
      ),
      bag: z.array(equipInstanceShape),
      shop: z.array(
        z.object({
          itemId: z.string(),
          name: z.string(),
          slot: z.string(),
          slotLabel: z.string(),
          tier: z.number(),
          price: z.number(),
          bonusText: z.string(),
          desc: z.string(),
        }),
      ),
      shopKinds: z.array(z.string()),
      canRepair: z.boolean(),
      exercise: z.object({ available: z.boolean(), gym: z.boolean() }),
      status: statusShape,
    }),
    async handler(ctx, args) {
      const { save, player: rawPlayer } = await loadSaveAndPlayer(ctx, args.saveId);
      const { stats, player } = await ensureStats(ctx, save, rawPlayer);
      const equip = await loadEquipmentState(ctx, args.saveId, player);
      const scene = SCENES[player.currentSceneId];
      const sceneType = scene?.type ?? "";
      const equippedIds = new Set(Object.values(equip.equippedBySlot).map((r) => r!.id));
      const ex = exerciseAt(sceneType, scene?.name ?? "");
      return {
        slots: EQUIP_SLOTS.map((slot) => {
          const row = equip.equippedBySlot[slot];
          return {
            slot,
            slotLabel: SLOT_LABELS[slot],
            item: row ? equipInstanceView(row, equippedIds, sceneType) : null,
          };
        }),
        bag: equip.rows
          .map((r) => equipInstanceView(r, equippedIds, sceneType))
          .filter((v): v is EquipInstanceView => v !== null),
        shop: equipmentStockAt(sceneType, scene?.districtId ?? "oldtown").map((d) => ({
          itemId: d.id,
          name: d.name,
          slot: d.slot,
          slotLabel: SLOT_LABELS[d.slot],
          tier: d.tier,
          price: d.price,
          bonusText: bonusTextOf(d),
          desc: d.desc,
        })),
        shopKinds: shopKindsAtScene(sceneType),
        canRepair: canRepairAt(sceneType),
        exercise: { available: ex.ok, gym: ex.gym },
        status: statusView(stats, equip.summary, injuryView(injuryOfPlayer(player), player)),
      };
    },
  }),

  equipItem: defineAction({
    description: "穿上背包里的一件装备（按 inventory 行 id），同槽位旧装备自动卸下，加成立即生效。",
    request: z.object({ saveId: z.number().int().positive(), inventoryId: z.number().int().positive() }),
    response: z.object({ ok: z.boolean(), message: z.string(), status: statusShape }),
    async handler(ctx, args) {
      const { save, player: rawPlayer } = await loadSaveAndPlayer(ctx, args.saveId);
      const { stats, player } = await ensureStats(ctx, save, rawPlayer);
      const equip = await loadEquipmentState(ctx, args.saveId, player);
      const row = equip.rows.find((r) => r.id === args.inventoryId);
      const def = row ? equipmentOf(row.itemId) : null;
      if (!row || !def) throw new Error("背包里没有这件装备。");
      equip.equippedBySlot[def.slot] = row;
      await saveEquipmentFlags(ctx, player, equip.equippedBySlot);
      const fresh = await loadEquipmentState(ctx, args.saveId, {
        ...player,
        flags: JSON.stringify({
          ...parseJson<Record<string, unknown>>(player.flags, {}),
          equipment: Object.fromEntries(
            EQUIP_SLOTS.filter((s) => equip.equippedBySlot[s]).map((s) => [s, equip.equippedBySlot[s]!.id]),
          ),
        }),
      });
      ctx.invalidateQueries();
      return { ok: true, message: `穿上了${def.name}（${SLOT_LABELS[def.slot]}）。`, status: statusView(stats, fresh.summary) };
    },
  }),

  unequipItem: defineAction({
    description: "卸下指定槽位的装备回背包。",
    request: z.object({
      saveId: z.number().int().positive(),
      slot: z.enum(["head", "torso", "legs", "feet", "accessory"]),
    }),
    response: z.object({ ok: z.boolean(), message: z.string(), status: statusShape }),
    async handler(ctx, args) {
      const { save, player: rawPlayer } = await loadSaveAndPlayer(ctx, args.saveId);
      const { stats, player } = await ensureStats(ctx, save, rawPlayer);
      const equip = await loadEquipmentState(ctx, args.saveId, player);
      const row = equip.equippedBySlot[args.slot];
      if (!row) throw new Error("这个槽位没有穿装备。");
      const def = equipmentOf(row.itemId);
      delete equip.equippedBySlot[args.slot];
      await saveEquipmentFlags(ctx, player, equip.equippedBySlot);
      const fresh = await loadEquipmentState(ctx, args.saveId, {
        ...player,
        flags: JSON.stringify({
          ...parseJson<Record<string, unknown>>(player.flags, {}),
          equipment: Object.fromEntries(
            EQUIP_SLOTS.filter((s) => equip.equippedBySlot[s]).map((s) => [s, equip.equippedBySlot[s]!.id]),
          ),
        }),
      });
      ctx.invalidateQueries();
      return { ok: true, message: `卸下了${def?.name ?? "装备"}。`, status: statusView(stats, fresh.summary) };
    },
  }),

  buyEquipment: defineAction({
    description: "在当前场景商店购买服饰配饰（服装店/鞋店/五金按场景类型挂靠，片区决定最高档位）；店员不在场关门不可买。扣现金入背包。",
    request: z.object({ saveId: z.number().int().positive(), itemId: z.string().trim().min(1).max(80) }),
    response: z.object({ ok: z.boolean(), message: z.string(), money: z.number(), inventoryId: z.number() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const { player } = await loadSaveAndPlayer(ctx, args.saveId);
      const def = equipmentOf(args.itemId);
      if (!def) throw new Error("没有这种装备。");
      const scene = SCENES[player.currentSceneId];
      const stock = equipmentStockAt(scene?.type ?? "", scene?.districtId ?? "oldtown");
      if (!stock.some((d) => d.id === def.id)) throw new Error("这里买不到这个。去商场、商业街或对应的专卖店看看。");
      assertSceneFunction(scene, "shop", player.gameMinute);
      if (player.money < def.price) throw new Error(`现金不够：${def.name}要 ¥${def.price}。`);
      const [row] = await db
        .insert(schema.inventory)
        .values({
          saveId: args.saveId,
          itemId: def.id,
          qty: 1,
          metaJson: JSON.stringify({ durability: def.durabilityMax, source: "shop" }),
        })
        .returning({ id: schema.inventory.id });
      const money = player.money - def.price;
      await db.update(schema.players).set({ money }).where(eq(schema.players.id, player.id));
      await db.insert(schema.eventLog).values({
        saveId: args.saveId,
        gameMinute: player.gameMinute,
        type: "buy_equipment",
        text: `买了${def.name} ¥${def.price}`,
        dataJson: JSON.stringify({ itemId: def.id, price: def.price, delta: -def.price }),
      });
      ctx.invalidateQueries();
      return { ok: true, message: `买下了${def.name}，在状态页穿上。`, money, inventoryId: row!.id };
    },
  }),

  repairEquipment: defineAction({
    description: "维修一件装备恢复满耐久（商场/商业街/超市/五金等场景），费用按缺耐久比例与价格结算。",
    request: z.object({ saveId: z.number().int().positive(), inventoryId: z.number().int().positive() }),
    response: z.object({ ok: z.boolean(), message: z.string(), money: z.number(), cost: z.number() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const { player } = await loadSaveAndPlayer(ctx, args.saveId);
      const scene = SCENES[player.currentSceneId];
      if (!canRepairAt(scene?.type ?? "")) throw new Error("这里没法修装备。去商场、商业街或五金店。");
      const [row] = await db
        .select()
        .from(schema.inventory)
        .where(and(eq(schema.inventory.saveId, args.saveId), eq(schema.inventory.id, args.inventoryId)))
        .limit(1);
      const def = row ? equipmentOf(row.itemId) : null;
      if (!row || !def) throw new Error("背包里没有这件装备。");
      const meta = parseJson<Record<string, unknown>>(row.metaJson, {});
      const durability = typeof meta.durability === "number" ? meta.durability : def.durabilityMax;
      const cost = repairCost(def, durability);
      if (cost === 0) throw new Error("这件装备耐久是满的，不用修。");
      if (player.money < cost) throw new Error(`现金不够：维修要 ¥${cost}。`);
      meta.durability = def.durabilityMax;
      await db.update(schema.inventory).set({ metaJson: JSON.stringify(meta) }).where(eq(schema.inventory.id, row.id));
      const money = player.money - cost;
      await db.update(schema.players).set({ money }).where(eq(schema.players.id, player.id));
      ctx.invalidateQueries();
      return { ok: true, message: `${def.name}修好了，耐久回满。`, money, cost };
    },
  }),

  exercise: defineAction({
    description: "锻炼一小时（体育场/公园/广场/健身房）：消耗精力，力量与体质涨经验，满格升点。健身房效果更好。",
    request: z.object({ saveId: z.number().int().positive() }),
    response: z.object({
      ok: z.boolean(),
      message: z.string(),
      gameMinute: z.number(),
      energy: z.number(),
      status: statusShape,
      notifications: z.array(z.string()),
    }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const { save, player: rawPlayer } = await loadSaveAndPlayer(ctx, args.saveId);
      const { stats, player } = await ensureStats(ctx, save, rawPlayer);
      const scene = SCENES[player.currentSceneId];
      const ex = exerciseAt(scene?.type ?? "", scene?.name ?? "");
      const homeFurniture = normalizeFurniture(parseJson<Record<string, unknown>>(player.flags, {}).furniture);
      const atHomeGym = player.homeSceneId === player.currentSceneId && homeFurniture.includes("gym");
      if (!ex.ok && !atHomeGym) throw new Error("这里没法锻炼。去体育场、公园、广场或健身房，或在家添置家庭健身角。");
      if (player.energy < 15) throw new Error("太累了，先休息恢复精力再锻炼。");
      const expGain = Math.round(
        (ex.gym || atHomeGym ? 60 : 40) *
          (injuryOfPlayer(player)?.workFactor ?? 1) *
          (1 + furnitureBonuses(homeFurniture).exerciseFactor),
      );
      let next = addStatExp(stats, "strength", expGain);
      const strengthGained = next.gained;
      next = addStatExp(next.state, "constitution", expGain);
      const constitutionGained = next.gained;
      const flags = parseJson<Record<string, unknown>>(player.flags, {});
      flags.stats = next.state;
      const decayed = applyTimeDecay({ satiety: player.satiety, energy: player.energy }, 60);
      const energy = clampStat(decayed.energy - 12);
      const { player: fresh, rollover } = await commitTimeAdvance(ctx, args.saveId, player, player.gameMinute + 60, {
        satiety: decayed.satiety,
        energy,
        flags: JSON.stringify(flags),
        physique: next.state.constitution,
      });
      await db.insert(schema.eventLog).values({
        saveId: args.saveId,
        gameMinute: fresh.gameMinute,
        type: "exercise",
        text: `锻炼一小时（力量经验 +${expGain}，体质经验 +${expGain}）`,
        dataJson: JSON.stringify({ expGain, strengthGained, constitutionGained }),
      });
      const equip = await loadEquipmentState(ctx, args.saveId, fresh);
      ctx.invalidateQueries();
      const gainedText = [
        strengthGained > 0 ? `力量 +${strengthGained}` : "",
        constitutionGained > 0 ? `体质 +${constitutionGained}` : "",
      ]
        .filter(Boolean)
        .join("，");
      return {
        ok: true,
        message: `锻炼了一小时，汗流浃背。${gainedText ? gainedText + "。" : "感觉身体在变强。"}`,
        gameMinute: fresh.gameMinute,
        energy: fresh.energy,
        status: statusView(next.state, equip.summary),
        notifications: rollover.notifications,
      };
    },
  }),


  treatInjury: defineAction({
    description: "在医院治疗伤势（地点功能·看病）：医生在场才可治，按伤级收费并推进时间，治愈后惩罚解除。",
    request: z.object({ saveId: z.number().int().positive() }),
    response: z.object({
      ok: z.boolean(), message: z.string(), money: z.number(), health: z.number(),
      gameMinute: z.number(), timeText: z.string(), notifications: z.array(z.string()),
    }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const { player } = await loadSaveAndPlayer(ctx, args.saveId);
      const scene = SCENES[player.currentSceneId];
      if (!isHospitalSceneType(scene?.type ?? "")) throw new Error("这里不能治伤，去医院或社区卫生服务中心。");
      assertSceneFunction(scene, "heal", player.gameMinute);
      const injury = injuryOfPlayer(player);
      if (!injury) throw new Error("你现在没有需要治疗的伤势。");
      if (player.money < injury.treatCost) throw new Error(`现金不够：治疗${injury.label}要 ¥${injury.treatCost}。`);
      const flags = parseJson<Record<string, unknown>>(player.flags, {});
      delete flags.injury;
      if (Array.isArray(flags.injuries)) {
        flags.injuries = (flags.injuries as string[]).filter((x) => x !== injury.label);
      }
      const decayed = applyTimeDecay({ satiety: player.satiety, energy: player.energy }, injury.treatMinutes);
      const heal = injury.grade === "fracture" ? 40 : injury.grade === "serious" ? 25 : 12;
      const { player: fresh, rollover } = await commitTimeAdvance(
        ctx, args.saveId, player, player.gameMinute + injury.treatMinutes,
        {
          money: player.money - injury.treatCost,
          satiety: decayed.satiety,
          energy: Math.max(0, decayed.energy - 5),
          health: clampStat(player.health + heal),
          flags: JSON.stringify(flags),
        },
      );
      await db.insert(schema.eventLog).values({
        saveId: args.saveId, gameMinute: fresh.gameMinute, type: "treat_injury",
        text: `在${scene?.name ?? "医院"}治疗${injury.label}，花费 ¥${injury.treatCost}`,
        dataJson: JSON.stringify({ grade: injury.grade, cost: injury.treatCost, delta: -injury.treatCost }),
      });
      ctx.invalidateQueries();
      return {
        ok: true,
        message: `${injury.label}治好了，花了 ¥${injury.treatCost}，身体松快多了。`,
        money: fresh.money, health: fresh.health,
        gameMinute: fresh.gameMinute, timeText: formatDayTime(fresh.gameMinute),
        notifications: rollover.notifications,
      };
    },
  }),

  getRoster: defineAction({
    description: "名册：已认识（met=1）的 NPC 档案与关系，含彩光、头像 id、是否已加联系方式与已知线索。",
    request: z.object({ saveId: z.number().int().positive() }),
    response: z.object({
      total: z.number(),
      people: z.array(
        z.object({
          npcId: z.string(),
          name: z.string(),
          title: z.string(),
          age: z.number(),
          gender: z.string(),
          appearanceScore: z.number(),
          glow: z.enum(["green", "blue", "gold"]).nullable(),
          avatarId: z.string(),
          // Wave 26 只增：与 avatarId 同图立绘 + 人物卡背景（名册卡垫底）
          spriteId: z.string(),
          bgId: z.string(),
          affection: z.number(),
          trust: z.number(),
          met: z.boolean(),
          contactAdded: z.boolean(),
          knownClues: z.array(z.string()),
          // Wave 14 只增：NPC 职业派生
          profession: z.string().nullable(),
          professionId: z.string().nullable(),
          skillTitle: z.string().nullable(),
          skillLevel: z.number().nullable(),
        }),
      ),
    }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const { save } = await loadSaveAndPlayer(ctx, args.saveId);
      const rows = await db
        .select()
        .from(schema.npcStates)
        .where(and(eq(schema.npcStates.saveId, args.saveId), eq(schema.npcStates.met, 1)))
        .orderBy(desc(schema.npcStates.updatedAt))
        .limit(50);
      const people = rows.map((row) => {
        const flags = parseJson<Record<string, unknown>>(row.flags, {});
        const profile = generateNpcProfile(save.seed, row.npcId, guessDistrictId(row.npcId, flags));
        const known = parseJson<unknown[]>(row.knownInfo, []).filter((v): v is string => typeof v === "string");
        const knownClues =
          known.length > 0
            ? known.slice(0, 2)
            : [`身份：${profile.title}`, `住处线索：${profile.homeLabel}`];
        return {
          npcId: row.npcId,
          name: profile.name,
          title: profile.title,
          age: profile.age,
          gender: profile.gender,
          appearanceScore: profile.appearanceScore,
          glow: glowOf(profile.gender, profile.age, profile.appearanceScore),
          avatarId: avatarIdOf(save.seed, row.npcId, profile.gender, profile.age, profile.appearanceScore),
          spriteId: spriteIdOf(save.seed, row.npcId, profile.gender, profile.age, profile.appearanceScore),
          bgId: bgIdOf(save.seed, row.npcId),
          affection: row.affection,
          trust: row.trust,
          met: true,
          contactAdded: flags.contact_added === true,
          knownClues,
          ...(() => {
            const npcProf = npcProfessionOf(
              save.seed, row.npcId, guessDistrictId(row.npcId, flags), profile.age, profile.title,
            );
            return {
              profession: npcProf?.profession ?? null,
              professionId: npcProf?.professionId ?? null,
              skillTitle: npcProf?.skillTitle ?? null,
              skillLevel: npcProf?.skillLevel ?? null,
            };
          })(),
        };
      });
      const totalRows = await db
        .select({ id: schema.npcStates.id })
        .from(schema.npcStates)
        .where(and(eq(schema.npcStates.saveId, args.saveId), eq(schema.npcStates.met, 1)));
      return { total: totalRows.length, people };
    },
  }),

  getSchedule: defineAction({
    description: "日程：今日 player_schedule 行 + 程序拼的账单到期/逾期提示。",
    request: z.object({ saveId: z.number().int().positive() }),
    response: z.object({
      day: z.number(),
      timeText: z.string(),
      entries: z.array(
        z.object({
          startMin: z.number(),
          endMin: z.number(),
          title: z.string(),
          kind: z.string(),
          sceneName: z.string().optional(),
          npcName: z.string().optional(),
        }),
      ),
    }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const { save, player } = await loadSaveAndPlayer(ctx, args.saveId);
      const day = dayIndex(player.gameMinute);
      const rows = await db
        .select()
        .from(schema.playerSchedule)
        .where(and(eq(schema.playerSchedule.saveId, args.saveId), eq(schema.playerSchedule.day, day)))
        .orderBy(asc(schema.playerSchedule.startMin));
      const entries = rows.map((r) => {
        const base = { startMin: r.startMin, endMin: r.endMin, title: r.title, kind: r.kind };
        return {
          ...base,
          ...(r.sceneId ? { sceneName: sceneName(r.sceneId) } : {}),
          ...(r.npcId
            ? { npcName: generateNpcProfile(save.seed, r.npcId, guessDistrictId(r.npcId, {})).name }
            : {}),
        };
      });
      const billRows = await db.select().from(schema.bills).where(eq(schema.bills.saveId, args.saveId));
      for (const bill of billRows.filter((b) => b.status !== "paid" && b.dueGameDay <= day)) {
        entries.push({
          startMin: 9 * 60,
          endMin: 9 * 60 + 30,
          title: `${billLabel(bill.kind)} ¥${bill.amount}${bill.status === "overdue" ? "（已逾期，去钱包补缴）" : "（今日到期）"}`,
          kind: "bill",
        } as (typeof entries)[number]);
      }
      entries.sort((a, b) => a.startMin - b.startMin);
      return { day, timeText: formatDayTime(player.gameMinute), entries };
    },
  }),

  getAlbum: defineAction({
    description: "相册：到访过的场景列表（图片由客户端按 backdrops 显示；最多返回 50 条，total 为真实到访数）。",
    request: z.object({ saveId: z.number().int().positive() }),
    response: z.object({
      total: z.number(),
      scenes: z.array(
        z.object({
          sceneId: z.string(),
          name: z.string(),
          districtName: z.string(),
          firstVisitedText: z.string().optional(),
        }),
      ),
    }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const { player } = await loadSaveAndPlayer(ctx, args.saveId);
      const rows = await db
        .select()
        .from(schema.sceneStates)
        .where(and(eq(schema.sceneStates.saveId, args.saveId), eq(schema.sceneStates.visited, 1)))
        .orderBy(asc(schema.sceneStates.lastEnteredAt), asc(schema.sceneStates.id));
      const seen = new Set<string>();
      const scenes = [];
      for (const row of rows) {
        const scene = SCENES[row.sceneId];
        if (!scene || seen.has(row.sceneId)) continue;
        seen.add(row.sceneId);
        scenes.push({
          sceneId: scene.id,
          name: scene.name,
          districtName: districtLabel(scene.districtId),
          firstVisitedText: "到访过",
        });
      }
      if (!seen.has(player.currentSceneId) && SCENES[player.currentSceneId]) {
        const scene = SCENES[player.currentSceneId]!;
        scenes.push({
          sceneId: scene.id,
          name: scene.name,
          districtName: districtLabel(scene.districtId),
          firstVisitedText: "你在这里",
        });
      }
      return { total: scenes.length, scenes: scenes.slice(0, 50) };
    },
  }),

  // 地图层级（Wave 9）：任意节点子热点/父节点/面包屑/布局，逐层可进可退至房门
  getMapNode: defineAction({
    description:
      "嵌套地图节点：返回节点信息、子热点（地点/场景，含坐标/类型/层级/是否可继续进入/到访/当前标记）、父节点（返回上一层）、面包屑链与布局摘要（地形/道路/建筑块，Wave 10 草稿数据源）。nodeId 省略或 place_world 为大世界。",
    request: z.object({
      saveId: z.number().int().positive(),
      nodeId: z.string().trim().min(1).max(120).optional(),
    }),
    response: z.object({
      node: z.object({
        id: z.string(), name: z.string(), type: z.string(), level: z.number(),
        districtId: z.string(), sceneId: z.string().nullable(),
      }),
      parent: z.object({ id: z.string(), name: z.string() }).nullable(),
      breadcrumb: z.array(z.object({ id: z.string(), name: z.string(), level: z.number() })),
      children: z.array(z.object({
        nodeId: z.string(), sceneId: z.string().nullable(), name: z.string(), type: z.string(),
        level: z.number(), x: z.number(), y: z.number(),
        hasChildren: z.boolean(), visited: z.boolean(), current: z.boolean(),
        /** Wave 21：名牌分类图标 + 步行预计分钟（无场景 null） */
        category: z.enum(["commercial", "residential", "public", "transport", "other"]),
        minutes: z.number().nullable(),
      })),
      layout: z.object({
        terrain: z.string(),
        roads: z.array(z.array(z.number())),
        blocks: z.array(z.tuple([z.number(), z.number(), z.number(), z.number(), z.string()])),
      }),
      playerSceneId: z.string(),
      playerNodeId: z.string(),
      /** Wave 10 底图主资产 key（大世界 map_overview / 区图 / 小地图模板；无映射 null） */
      mapAssetKey: z.string().nullable(),
      /** Wave 21 新底图 keys（单张：卫星大图/区近景/等距模板图） */
      mapAssetKeys: z.array(z.string()),
      /** Wave 21 回退旧底图 keys（新图未导入时用；大世界为九瓦片） */
      mapAssetFallbackKeys: z.array(z.string()),
    }),
    async handler(ctx, args) {
      const nodeId = args.nodeId ?? WORLD_NODE_ID;
      const node = placeNode(nodeId);
      if (!node) throw new Error("地图节点不存在。");
      const db = ctx.db<typeof schema>();
      const { player } = await loadSaveAndPlayer(ctx, args.saveId);
      const rows = await db
        .select({ sceneId: schema.sceneStates.sceneId, visited: schema.sceneStates.visited })
        .from(schema.sceneStates)
        .where(eq(schema.sceneStates.saveId, args.saveId));
      const visitedSet = new Set(rows.filter((r) => r.visited !== 0).map((r) => r.sceneId));
      const playerNode = nodeOfScene(player.currentSceneId);
      const playerChain = new Set(playerNode ? breadcrumbOf(playerNode.id).map((n) => n.id) : []);
      const parent = node.parentId ? placeNode(node.parentId) : null;
      return {
        node: {
          id: node.id, name: node.name, type: node.type, level: node.level,
          districtId: node.districtId, sceneId: node.sceneId,
        },
        parent: parent ? { id: parent.id, name: parent.name } : null,
        breadcrumb: breadcrumbOf(node.id).map((n) => ({ id: n.id, name: n.name, level: n.level })),
        children: placeChildren(node.id).map((child) => ({
          nodeId: child.id,
          sceneId: child.sceneId,
          name: child.name,
          type: child.type,
          level: child.level,
          x: child.displayX,
          y: child.displayY,
          hasChildren: placeChildren(child.id).length > 0,
          visited: child.sceneId
            ? visitedSet.has(child.sceneId) || child.sceneId === player.currentSceneId
            : playerChain.has(child.id),
          current: playerChain.has(child.id),
          category: mapCategoryOf(child.type),
          minutes: child.sceneId ? walkMinutes(player.currentSceneId, child.sceneId) : null,
        })),
        layout: layoutOf(node.id),
        playerSceneId: player.currentSceneId,
        playerNodeId: playerNode?.id ?? WORLD_NODE_ID,
        mapAssetKey: mapAssetKeyForNode(node),
        mapAssetKeys: mapAssetKeysForNode(node),
        mapAssetFallbackKeys: mapAssetFallbackKeysForNode(node),
      };
    },
  }),

  // -----------------------------------------------------------------------
  // 剧情模式：开始 → 提议 → 确认 → 轮询演出 → 退出 / 回看 / 记忆
  // -----------------------------------------------------------------------

  startStory: defineAction({
    description:
      "在当前场景对某位 NPC 开启剧情模式：由真实场景锚点/物件/居民档案构建现场，创建或复用进行中的会话。同一存档同一 NPC 同时只保留一段进行中的剧情。",
    request: z.object({
      saveId: z.number().int().positive(),
      npcId: z.string().trim().min(1).max(80),
      anchorId: z.string().trim().min(1).max(80).optional(),
    }),
    response: z.object({
      sessionId: z.string(),
      reused: z.boolean(),
      npc: z.object({
        id: z.string(),
        name: z.string(),
        title: z.string(),
        age: z.number(),
        gender: z.string(),
        tags: z.array(z.string()),
        appearanceScore: z.number(),
        glow: z.enum(["green", "blue", "gold"]).nullable(),
        avatarId: z.string(),
        spriteId: z.string(),
        bgId: z.string(),
      }),
      location: z.object({
        sceneId: z.string(),
        sceneName: z.string(),
        anchorId: z.string(),
        anchorName: z.string(),
        districtId: z.string(),
      }),
      timeText: z.string(),
      minute: z.number(),
      state: storyStateShape,
    }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const { save, player } = await loadSaveAndPlayer(ctx, args.saveId);

      const [existing] = await db
        .select()
        .from(schema.storySessions)
        .where(
          and(
            eq(schema.storySessions.saveId, args.saveId),
            eq(schema.storySessions.npcId, args.npcId),
            eq(schema.storySessions.status, "open"),
          ),
        )
        .orderBy(desc(schema.storySessions.createdAt))
        .limit(1);

      if (existing) {
        const state = parseJson<SessionState>(existing.stateJson, null as unknown as SessionState);
        if (state && state.anchors) {
          const npc = state.npcs[args.npcId] ?? Object.values(state.npcs)[0];
          if (npc) {
            const existingScore =
              typeof npc.appearanceScore === "number"
                ? npc.appearanceScore
                : generateNpcProfile(save.seed, npc.id, existing.districtId).appearanceScore;
            return {
              sessionId: existing.id,
              reused: true,
              npc: {
                id: npc.id,
                name: npc.name,
                title: npc.title,
                age: npc.age,
                gender: npc.gender,
                tags: npc.tags,
                appearanceScore: existingScore,
                glow: glowOf(npc.gender, npc.age, existingScore),
                avatarId: avatarIdOf(save.seed, npc.id, npc.gender, npc.age, existingScore),
                spriteId: spriteIdOf(save.seed, npc.id, npc.gender, npc.age, existingScore),
                bgId: bgIdOf(save.seed, npc.id),
              },
              location: {
                sceneId: existing.sceneId,
                sceneName: sceneName(existing.sceneId),
                anchorId: existing.anchorId,
                anchorName: anchorName(existing.anchorId),
                districtId: existing.districtId,
              },
              timeText: formatDayTime(state.minute),
              minute: state.minute,
              state: summarizeState(state),
            };
          }
        }
      }

      const sceneId = player.currentSceneId;
      const startAnchorId = resolveStartAnchor(sceneId, args.anchorId);
      if (!startAnchorId) throw new Error("这里还没有可进入的剧情现场（缺少场景锚点）。");
      const anchorDef = ANCHORS[startAnchorId];
      if (!anchorDef) throw new Error("场景锚点不存在。");
      const districtId = anchorDef.districtId;

      const profile: NpcProfile = generateNpcProfile(save.seed, args.npcId, districtId);
      const invRows = await db.select().from(schema.inventory).where(eq(schema.inventory.saveId, args.saveId));
      const inventoryIds = invRows.map((r) => r.itemId);
      const playerFlags = parseJson<Record<string, unknown>>(player.flags, {});
      const injuries = Array.isArray(playerFlags.injuries) ? (playerFlags.injuries as string[]) : [];
      const playerSeed: PlayerSeed = {
        name: player.name,
        money: player.money,
        inventory: inventoryIds,
        stats: {
          physique: player.physique,
          agility: player.agility,
          charm: player.charm,
          intellect: player.knowledge,
          nerve: player.nerve,
          health: player.health,
        },
        injuries,
      };
      const state = buildStoryState({
        seed: save.seed,
        minute: player.gameMinute,
        districtId,
        player: playerSeed,
        startAnchorId,
        target: profile,
      });

      const sessionId = randomId("ss");
      const targetNpc = state.npcs[profile.id]!;
      await db.insert(schema.storySessions).values({
        id: sessionId,
        saveId: args.saveId,
        npcId: profile.id,
        districtId,
        sceneId,
        anchorId: startAnchorId,
        status: "open",
        stateJson: JSON.stringify(state),
        summary: "",
        startedMinute: state.minute,
        updatedAt: nowMs(),
      });
      await syncNpcState(ctx, args.saveId, profile.id, {
        met: true,
        flags: { story: { startedAtMinute: state.minute, lastSessionId: sessionId } },
        talkDay: dayIndex(state.minute) + 1,
      });
      // Wave48 剧情框架：见面触发点（新建会话计一次见面，复用会话不重复计）
      await checkPlotTrigger(ctx, args.saveId, profile.id, "meet", { countMeet: true });
      await db.insert(schema.eventLog).values({
        saveId: args.saveId,
        gameMinute: state.minute,
        type: "story_start",
        text: `在${anchorName(startAnchorId)}接触了${profile.name}（${profile.title}）`,
        dataJson: JSON.stringify({ sessionId, npcId: profile.id, sceneId, anchorId: startAnchorId }),
      });
      ctx.invalidateQueries();
      return {
        sessionId,
        reused: false,
        npc: {
          id: targetNpc.id,
          name: targetNpc.name,
          title: targetNpc.title,
          age: targetNpc.age,
          gender: targetNpc.gender,
          tags: targetNpc.tags,
          appearanceScore: profile.appearanceScore,
          glow: glowOf(profile.gender, profile.age, profile.appearanceScore),
          avatarId: avatarIdOf(save.seed, targetNpc.id, targetNpc.gender, targetNpc.age, profile.appearanceScore),
          spriteId: spriteIdOf(save.seed, targetNpc.id, targetNpc.gender, targetNpc.age, profile.appearanceScore),
          bgId: bgIdOf(save.seed, targetNpc.id),
        },
        location: {
          sceneId,
          sceneName: sceneName(sceneId),
          anchorId: startAnchorId,
          anchorName: anchorName(startAnchorId),
          districtId,
        },
        timeText: formatDayTime(state.minute),
        minute: state.minute,
        state: summarizeState(state),
      };
    },
  }),

  getActiveStory: defineAction({
    description:
      "刷新/重进页面时恢复进行中的剧情：返回该存档最近一段 open 会话（NPC、位置、时间、现场状态）、最新回合 id 与待确认行动（如有）；没有则 active=false。",
    request: z.object({ saveId: z.number().int().positive() }),
    response: z.object({
      active: z.boolean(),
      session: storySessionShape.nullable(),
      latestTurnId: z.number().nullable(),
      pendingAction: proposalShape.nullable(),
    }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const [session] = await db
        .select()
        .from(schema.storySessions)
        .where(and(eq(schema.storySessions.saveId, args.saveId), eq(schema.storySessions.status, "open")))
        .orderBy(desc(schema.storySessions.updatedAt), desc(schema.storySessions.createdAt))
        .limit(1);
      if (!session) return { active: false, session: null, latestTurnId: null, pendingAction: null };
      const state = parseJson<SessionState>(session.stateJson, null as unknown as SessionState);
      if (!state || !state.anchors) return { active: false, session: null, latestTurnId: null, pendingAction: null };
      const npc = state.npcs[session.npcId] ?? Object.values(state.npcs)[0];
      if (!npc) return { active: false, session: null, latestTurnId: null, pendingAction: null };
      let activeScore = typeof npc.appearanceScore === "number" ? npc.appearanceScore : 0;
      const [saveRow] = await db
        .select({ seed: schema.saves.seed })
        .from(schema.saves)
        .where(eq(schema.saves.id, session.saveId))
        .limit(1);
      if (typeof npc.appearanceScore !== "number" && saveRow) {
        activeScore = generateNpcProfile(saveRow.seed, npc.id, session.districtId).appearanceScore;
      }
      const [lastTurn] = await db
        .select({ id: schema.storyTurns.id })
        .from(schema.storyTurns)
        .where(eq(schema.storyTurns.sessionId, session.id))
        .orderBy(desc(schema.storyTurns.id))
        .limit(1);
      let pendingAction: ProposalView | null = null;
      if (state.pending) {
        const preview = previewAction(state, state.pending.intent);
        if (preview.legal) pendingAction = proposalOf(state.pending.text, state.pending.intent, preview);
      }
      return {
        active: true,
        session: {
          sessionId: session.id,
          npc: {
            id: npc.id,
            name: npc.name,
            title: npc.title,
            age: npc.age,
            gender: npc.gender,
            tags: npc.tags,
            appearanceScore: activeScore,
            glow: glowOf(npc.gender, npc.age, activeScore),
            avatarId: avatarIdOf(saveRow?.seed ?? "", npc.id, npc.gender, npc.age, activeScore),
            spriteId: spriteIdOf(saveRow?.seed ?? "", npc.id, npc.gender, npc.age, activeScore),
            bgId: bgIdOf(saveRow?.seed ?? "", npc.id),
          },
          location: {
            sceneId: session.sceneId,
            sceneName: sceneName(session.sceneId),
            anchorId: state.player.loc,
            anchorName: anchorName(state.player.loc),
            districtId: session.districtId,
          },
          timeText: formatDayTime(state.minute),
          minute: state.minute,
          state: summarizeState(state),
        },
        latestTurnId: lastTurn?.id ?? null,
        pendingAction,
      };
    },
  }),

  inputStoryTurn: defineAction({
    description:
      "自由扮演主入口（Wave47 酒馆式对话）：玩家随便输入，服务端发送时组装简报（角色卡/关系网/轨迹语境/记忆分层/玩家意图，末尾只加正文 600–900 字要求）并入队 AI 长剧情演出 + social 提议钳制落账；冲突只走对话文字、无战斗结算。自有 API 直连优先（claimAiJob 认领）、Muse 队列兜底。AI 离线时用兜底短页而不是“没听明白”。",
    request: z.object({
      sessionId: z.string().trim().min(1).max(80),
      text: z.string().trim().min(1).max(1000),
    }),
    response: z.object({
      mode: z.enum(["ai_pending"]),
      sessionId: z.string(),
      turnId: z.number().nullable(),
      turnNo: z.number().nullable(),
      playerText: z.string(),
      pages: z.array(z.string()),
      pagesSource: z.string(),
      aiRequestId: z.number().nullable(),
      timeoutSec: z.number(),
      timeText: z.string(),
      minute: z.number(),
      pendingAction: proposalShape.nullable(),
      suggestions: z.array(z.string()),
    }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const { session, state } = await loadOwnedSession(ctx, args.sessionId);
      if (session.status !== "open") throw new Error("这段剧情已经结束了。");
      if (state.pending) throw new Error("还有一个行动等你确认或取消。");
      const suggestions = buildSuggestions(state);
      const { player } = await loadSaveAndPlayer(ctx, session.saveId);

      // 一律交给 AI 自由演出
      const npc = state.npcs[session.npcId] ?? Object.values(state.npcs)[0];
      if (!npc) throw new Error("这段剧情里找不到对方。");
      const [lastTurn] = await db
        .select({ turnNo: schema.storyTurns.turnNo })
        .from(schema.storyTurns)
        .where(eq(schema.storyTurns.sessionId, args.sessionId))
        .orderBy(desc(schema.storyTurns.turnNo))
        .limit(1);
      const turnNo = (lastTurn?.turnNo ?? 0) + 1;
      const fallbackPages = buildOfflineFreePages({ name: npc.name, gender: npc.gender });

      const [turnRow] = await db
        .insert(schema.storyTurns)
        .values({
          sessionId: args.sessionId,
          turnNo,
          playerText: args.text,
          parsedJson: JSON.stringify({ free: true }),
          chance: null,
          roll: null,
          tier: null,
          effectsJson: "[]",
          deltasJson: "[]",
          templatePagesJson: JSON.stringify(fallbackPages),
          aiPagesJson: null,
          pagesSource: "template",
          minuteBefore: state.minute,
          minuteAfter: state.minute,
        })
        .returning();
      if (!turnRow) throw new Error("写入剧情回合失败。");

      // Wave48 剧情框架：对话触发点预检（条件已达标先规则推进，再注入新阶段
      // brief；AI 只能演当前阶段，不能自行推进或提前演出后续阶段）
      const plotCheck = await checkPlotTrigger(ctx, session.saveId, npc.id, "talk");
      const [stateRow] = await db
        .select()
        .from(schema.npcStates)
        .where(and(eq(schema.npcStates.saveId, session.saveId), eq(schema.npcStates.npcId, npc.id)))
        .limit(1);
      const flagsObj = parseJson<Record<string, unknown>>(stateRow?.flags, {});
      const relation = {
        affection: stateRow?.affection ?? 0,
        trust: stateRow?.trust ?? 0,
        familiarity: stateRow?.familiarity ?? 0,
        contactAdded: flagsObj.contact_added === true,
      };
      // Wave47 记忆分层：最近 2 回合原文 + 此前回合（3–7）摘要，发送时组装不等异步维护
      const recentRows = await db
        .select()
        .from(schema.storyTurns)
        .where(eq(schema.storyTurns.sessionId, args.sessionId))
        .orderBy(desc(schema.storyTurns.turnNo))
        .limit(8);
      const pastTurns = recentRows
        .filter((t) => t.id !== turnRow.id)
        .reverse()
        .map((t) => {
          const aiP = parseJson<string[]>(t.aiPagesJson, []);
          const tp = parseJson<string[]>(t.templatePagesJson, []);
          const arr = t.pagesSource === "ai" && aiP.length > 0 ? aiP : tp;
          return { playerText: t.playerText, bodyText: arr.join("\n") };
        });
      const recentTurnsFull = pastTurns.slice(-2);
      const earlierSummary = pastTurns
        .slice(0, -2)
        .slice(-5)
        .map((t) => `玩家意图「${t.playerText.slice(0, 60)}」→ ${t.bodyText.replace(/\s+/g, " ").slice(0, 90)}`);
      const recentTurns = recentTurnsFull.map((t) => ({
        player: t.playerText.slice(0, 120),
        npc: t.bodyText.slice(-90),
      }));
      const memRows = await db
        .select()
        .from(schema.npcMemories)
        .where(and(eq(schema.npcMemories.saveId, session.saveId), eq(schema.npcMemories.npcId, npc.id)))
        .orderBy(desc(schema.npcMemories.minute), desc(schema.npcMemories.id))
        .limit(12);
      const memoryRecords: MemoryRecord[] = memRows.map((r) => ({
        npcId: r.npcId,
        kind: r.kind as MemoryRecord["kind"],
        text: r.text,
        facts: parseJson<Record<string, unknown>>(r.factsJson, {}),
        awareness: r.awareness as MemoryRecord["awareness"],
        importance: r.importance,
        minute: r.minute,
      }));
      const nearby = Object.values(state.objects)
        .filter((o) => o.atAnchorId === state.player.loc && !o.carriedBy)
        .map((o) => o.name)
        .slice(0, 6);
      const curAnchor = state.anchors[state.player.loc];
      const curSceneName = sceneName(curAnchor?.sceneId ?? session.sceneId);
      const curAnchorName = curAnchor?.name ?? anchorName(state.player.loc);
      // Wave47 简报组装：角色卡（名单全文/名单外兜底）+ 剧情接口 + 关系 + 轨迹语境 + 记忆分层 + 意图
      const def = npcDefOf(npc.id);
      const card = def ? characterCardOf(def) : fallbackCardOf(npc);
      const plotRuntime = plotCheck.runtime;
      const plotBrief = plotStageBriefOf(
        def,
        plotRuntime ? plotBriefOf(plotRuntime.def, plotRuntime.state) : null,
      );
      const relationDefs = def
        ? def.relations.map((r) => npcDefOf(r.npcId)).filter((d): d is NonNullable<typeof d> => d !== null)
        : [];
      const trajectory = trajectoryContextOf(
        def,
        state.minute,
        relationDefs,
        plotRuntime ? currentOverrideOf(plotRuntime.def, plotRuntime.state) : undefined,
      );
      const nearbyPeople = Object.values(state.npcs)
        .filter((n) => n.id !== npc.id && n.loc === state.player.loc)
        .map((n) => n.name)
        .slice(0, 6);
      const playerFlags = parseJson<Record<string, unknown>>(player.flags, {});
      const employment = parseJson<{ professionId?: string }>(
        typeof playerFlags.employment === "string" ? playerFlags.employment : JSON.stringify(playerFlags.employment ?? {}),
        {},
      );
      const vehicleRows = await db
        .select({ name: schema.vehicles.name })
        .from(schema.vehicles)
        .where(eq(schema.vehicles.saveId, session.saveId))
        .limit(2);
      const playerSummary = [
        player.background ? `背景：${player.background}` : "",
        player.homeSceneId ? `住在${sceneName(player.homeSceneId)}一带` : "暂无固定住处",
        employment.professionId ? `职业：${professionOf(employment.professionId)?.name ?? employment.professionId}` : "",
        vehicleRows.length > 0 ? `有车：${vehicleRows.map((v) => v.name).join("、")}` : "",
      ].filter(Boolean);
      const brief = buildTavernBrief({
        card,
        plotBrief,
        relation: {
          ...relation,
          giftedToday: flagsObj.lastGiftDay === dayIndex(state.minute),
          lastTalkDay: stateRow?.lastTalkDay ?? null,
        },
        absMinute: state.minute,
        sceneName: curSceneName,
        anchorName: curAnchorName,
        trajectory,
        nearbyPeople,
        nearbyThings: nearby,
        playerName: player.name,
        playerSummary,
        recentTurns: recentTurnsFull,
        earlierSummary,
        longMemories: formatMemoriesForPrompt(memoryRecords, 8),
        stageSummary: plotBrief?.stageSummary ?? null,
        playerText: args.text,
      });
      const payload = buildFreeTurnPayload({
        saveId: session.saveId,
        sessionId: args.sessionId,
        turnId: turnRow.id,
        turnNo,
        playerName: player.name,
        npc,
        relationship: relation,
        sceneName: curSceneName,
        anchorName: curAnchorName,
        timeText: formatDayTime(state.minute),
        nearby,
        memories: formatMemoriesForPrompt(memoryRecords, 8),
        recentTurns,
        playerText: args.text,
        brief,
        card,
        plotBrief,
        trajectory,
      });
      const idempotencyKey = `story_turn:${args.sessionId}:${turnNo}`;
      let aiRequestId: number | null = null;
      const [existingReq] = await db
        .select()
        .from(schema.aiRequests)
        .where(eq(schema.aiRequests.idempotencyKey, idempotencyKey))
        .limit(1);
      if (existingReq) {
        aiRequestId = existingReq.id;
      } else {
        const [reqRow] = await db
          .insert(schema.aiRequests)
          .values({
            kind: "narration",
            saveId: session.saveId,
            payload: JSON.stringify(payload),
            status: "pending",
            idempotencyKey,
          })
          .returning();
        if (reqRow) aiRequestId = reqRow.id;
      }
      await db
        .update(schema.storyTurns)
        .set({ parsedJson: JSON.stringify({ free: true, aiRequestId }) })
        .where(eq(schema.storyTurns.id, turnRow.id));
      ctx.invalidateQueries();
      return {
        mode: "ai_pending" as const,
        sessionId: args.sessionId,
        turnId: turnRow.id,
        turnNo,
        playerText: args.text,
        pages: [],
        pagesSource: "pending",
        aiRequestId,
        timeoutSec: STORY_TURN_TIMEOUT_SEC,
        timeText: formatDayTime(state.minute),
        minute: state.minute,
        pendingAction: null,
        suggestions,
      };
    },
  }),

  cancelPendingAction: defineAction({
    description: "取消待确认的行动（清掉会话里的 pending，不消耗时间、不落账）。",
    request: z.object({ sessionId: z.string().trim().min(1).max(80) }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const { session, state } = await loadOwnedSession(ctx, args.sessionId);
      if (!state.pending) return { ok: true };
      const cleared: SessionState = { ...state };
      delete cleared.pending;
      await db
        .update(schema.storySessions)
        .set({ stateJson: JSON.stringify(cleared), updatedAt: nowMs() })
        .where(eq(schema.storySessions.id, session.id));
      return { ok: true };
    },
  }),

  claimAiJob: defineAction({
    description:
      "页面启用自有 API 时认领 AI 任务（自有 API 直连优先）：面对面传 sessionId+turnId，微聊传 requestId；仅当请求仍为 pending 时原子认领并返回 payload/instructions，页面直连自有 API（key 只存浏览器 localStorage，不经服务端）后用 submitAiResult 写回，失败 releaseAiJob 交回 Muse 队列兜底。走 Muse 钩子时无需调用。",
    request: z.object({
      sessionId: z.string().trim().min(1).max(80).optional(),
      turnId: z.number().int().positive().optional(),
      requestId: z.number().int().positive().optional(),
    }),
    response: z.object({
      available: z.boolean(),
      status: z.string(),
      requestId: z.number().nullable(),
      idempotencyKey: z.string().nullable(),
      payload: z.unknown().optional(),
      instructions: z.string().optional(),
    }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      let key: string;
      let req: typeof schema.aiRequests.$inferSelect | undefined;
      if (args.requestId !== undefined) {
        // 微聊直连：按 requestId 认领（只认 chat_reply，避免越权认领其他队列任务）
        [req] = await db
          .select()
          .from(schema.aiRequests)
          .where(eq(schema.aiRequests.id, args.requestId))
          .limit(1);
        if (!req) return { available: false, status: "none", requestId: null, idempotencyKey: null };
        const reqPayload = parseJson<Record<string, unknown>>(req.payload, {});
        if (reqPayload.purpose !== "chat_reply") {
          return { available: false, status: "not_chat", requestId: req.id, idempotencyKey: req.idempotencyKey };
        }
        key = req.idempotencyKey ?? "";
      } else if (args.sessionId && args.turnId !== undefined) {
        const [turn] = await db
          .select()
          .from(schema.storyTurns)
          .where(and(eq(schema.storyTurns.id, args.turnId), eq(schema.storyTurns.sessionId, args.sessionId)))
          .limit(1);
        if (!turn) return { available: false, status: "no_turn", requestId: null, idempotencyKey: null };
        key = `story_turn:${args.sessionId}:${turn.turnNo}`;
        [req] = await db
          .select()
          .from(schema.aiRequests)
          .where(eq(schema.aiRequests.idempotencyKey, key))
          .limit(1);
      } else {
        return { available: false, status: "bad_args", requestId: null, idempotencyKey: null };
      }
      if (!req) return { available: false, status: "none", requestId: null, idempotencyKey: null };
      if (req.status !== "pending") {
        return { available: false, status: req.status, requestId: req.id, idempotencyKey: key };
      }
      const [claimed] = await db
        .update(schema.aiRequests)
        .set({ status: "claimed", claimedAt: nowMs() })
        .where(and(eq(schema.aiRequests.id, req.id), eq(schema.aiRequests.status, "pending")))
        .returning();
      if (!claimed) return { available: false, status: "taken", requestId: req.id, idempotencyKey: key };
      const payload = parseJson<Record<string, unknown>>(claimed.payload, {});
      const instructions =
        typeof payload.instructions === "string"
          ? payload.instructions
          : "只输出 JSON：{pages:[...]}；不得输出状态修改字段。";
      return {
        available: true,
        status: "claimed",
        requestId: claimed.id,
        idempotencyKey: key,
        payload,
        instructions,
      };
    },
  }),

  releaseAiJob: defineAction({
    description: "自有 API 调用失败时把已认领的请求放回 pending，让 Muse 钩子或稍后重试兜底。",
    request: z.object({
      requestId: z.number().int().positive(),
      idempotencyKey: z.string().min(1).max(200),
    }),
    response: z.object({ released: z.boolean() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const [req] = await db
        .select()
        .from(schema.aiRequests)
        .where(eq(schema.aiRequests.id, args.requestId))
        .limit(1);
      if (!req || req.status !== "claimed" || (req.idempotencyKey ?? "") !== args.idempotencyKey) {
        return { released: false };
      }
      await db
        .update(schema.aiRequests)
        .set({ status: "pending", claimedAt: null })
        .where(eq(schema.aiRequests.id, req.id));
      return { released: true };
    },
  }),

  proposeStoryAction: defineAction({
    description:
      "剧情模式第一步：把玩家的一句话用本地解析器变成受控意图并做合法性/成功率预览（行动确认卡），不消耗时间不落账；确认时才执行。解析不了返回提示与建议行动。",
    request: z.object({
      sessionId: z.string().trim().min(1).max(80),
      text: z.string().trim().min(1).max(500),
    }),
    response: z.object({
      ok: z.boolean(),
      reason: z.string().optional(),
      candidates: z.array(z.string()).optional(),
      suggestions: z.array(z.string()),
      proposal: z
        .object({
          text: z.string(),
          verb: z.string(),
          summary: z.string(),
          chance: z.number(),
          chanceLabel: z.string(),
          modifiers: z.array(z.object({ label: z.string(), delta: z.number() })),
        })
        .optional(),
    }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const { session, state } = await loadOwnedSession(ctx, args.sessionId);
      if (session.status !== "open") throw new Error("这段剧情已经结束了。");

      const parsed = parseIntent(args.text, state);
      const suggestions = buildSuggestions(state);
      if (!parsed.ok || !parsed.intent) {
        return {
          ok: false,
          reason: parsed.reason ?? "没听明白这个动作。",
          candidates: parsed.candidates ?? [],
          suggestions,
        };
      }
      const preview = previewAction(state, parsed.intent);
      if (!preview.legal) {
        return {
          ok: false,
          reason: preview.reason ?? "这个行动现在做不了。",
          suggestions,
        };
      }
      const nextState: SessionState = {
        ...state,
        pending: {
          text: args.text,
          intent: parsed.intent,
          proposedAtMinute: state.minute,
        },
      };
      await db
        .update(schema.storySessions)
        .set({ stateJson: JSON.stringify(nextState), updatedAt: nowMs() })
        .where(eq(schema.storySessions.id, args.sessionId));
      return {
        ok: true,
        suggestions,
        proposal: {
          text: args.text,
          verb: parsed.intent.verb,
          summary: preview.summary ?? "",
          chance: preview.chance ?? 100,
          chanceLabel: preview.chanceLabel ?? "直接成功",
          modifiers: preview.modifiers ?? [],
        },
      };
    },
  }),

  confirmStoryAction: defineAction({
    description:
      "剧情模式第二步：执行待确认的意图——规则引擎掷骰、按规则卡结算、单事务写回 session/玩家/物品/记忆事实/治安案件，并入队一条 AI 演出请求（120 秒超时自动用模板页）。",
    request: z.object({ sessionId: z.string().trim().min(1).max(80) }),
    response: z.object({
      legal: z.boolean(),
      reason: z.string().optional(),
      turnId: z.number().optional(),
      turnNo: z.number().optional(),
      tier: z.string().nullable().optional(),
      tierLabel: z.string().optional(),
      chance: z.number().nullable().optional(),
      roll: z.number().nullable().optional(),
      deltas: z.array(z.string()),
      pages: z.array(z.string()),
      pagesSource: z.string().optional(),
      aiRequestId: z.number().optional(),
      aiTimeoutSec: z.number().optional(),
      minute: z.number().optional(),
      timeText: z.string().optional(),
      location: z
        .object({ sceneId: z.string(), sceneName: z.string(), anchorId: z.string(), anchorName: z.string() })
        .optional(),
    }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const { session, state } = await loadOwnedSession(ctx, args.sessionId);
      if (session.status !== "open") throw new Error("这段剧情已经结束了。");
      if (!state.pending) throw new Error("没有待确认的行动，请先输入你要做的事。");

      const { save, player } = await loadSaveAndPlayer(ctx, session.saveId);
      const pending = state.pending;
      const intent: StoryIntent = pending.intent;

      const [lastTurn] = await db
        .select({ turnNo: schema.storyTurns.turnNo })
        .from(schema.storyTurns)
        .where(eq(schema.storyTurns.sessionId, args.sessionId))
        .orderBy(desc(schema.storyTurns.turnNo))
        .limit(1);
      const turnNo = (lastTurn?.turnNo ?? 0) + 1;
      const minuteBefore = state.minute;
      const rng = new Rng(`${save.seed}:story:${args.sessionId}:${turnNo}`);
      const resolution: TurnResolution = resolveAction(state, intent, rng);

      if (!resolution.legal) {
        const cleared: SessionState = { ...state };
        delete cleared.pending;
        await db
          .update(schema.storySessions)
          .set({ stateJson: JSON.stringify(cleared), updatedAt: nowMs() })
          .where(eq(schema.storySessions.id, args.sessionId));
        return { legal: false, reason: resolution.reason ?? "这个行动现在做不了。", deltas: [], pages: [] };
      }

      const nextState: SessionState = resolution.state as SessionState;
      delete nextState.pending;
      const nextAnchor = nextState.anchors[nextState.player.loc];
      const nextSceneId = nextAnchor?.sceneId ?? session.sceneId;

      // 1) 回合主记录（先落库拿 turnId）
      const [turnRow] = await db
        .insert(schema.storyTurns)
        .values({
          sessionId: args.sessionId,
          turnNo,
          playerText: pending.text,
          parsedJson: JSON.stringify({ intent, pendingText: pending.text }),
          chance: resolution.chance ?? null,
          roll: resolution.roll ?? null,
          tier: resolution.tier ?? null,
          effectsJson: JSON.stringify(resolution.effects),
          deltasJson: JSON.stringify(resolution.deltas),
          templatePagesJson: JSON.stringify(resolution.templatePages),
          aiPagesJson: null,
          pagesSource: "template",
          minuteBefore,
          minuteAfter: nextState.minute,
        })
        .returning();
      if (!turnRow) throw new Error("写入剧情回合失败。");

      // 2) 记忆胶囊：本回合新增的记忆事实逐条落库（模板句先写，AI 短句回来再替换）
      const prevMemoryCount = state.memories.length;
      const newMemories = nextState.memories.slice(prevMemoryCount);
      const memoryRowIds: number[] = [];
      for (const mem of newMemories) {
        const [row] = await db
          .insert(schema.npcMemories)
          .values({
            saveId: session.saveId,
            npcId: mem.npcId,
            kind: mem.kind,
            text: mem.text.replace(/\{anchor\}/g, anchorName(state.player.loc)),
            factsJson: JSON.stringify(mem.facts),
            awareness: mem.awareness,
            importance: mem.importance,
            day: dayIndex(mem.minute) + 1,
            minute: mem.minute,
            sceneId: nextSceneId,
            sourceTurnId: turnRow.id,
          })
          .returning({ id: schema.npcMemories.id });
        if (row) memoryRowIds.push(row.id);
      }
      // 供 AI 写一句记忆短句的目标记忆：本回合重要度最高、最后发生的那条
      let memoryPrimaryId: number | null = null;
      let bestImportance = -1;
      for (let i = 0; i < newMemories.length; i += 1) {
        const mem = newMemories[i]!;
        const rowId = memoryRowIds[i];
        if (rowId !== undefined && mem.importance > bestImportance) {
          bestImportance = mem.importance;
          memoryPrimaryId = rowId;
        }
      }

      // 4) AI 演出入队（固定队列表 ai_requests；幂等键防重复）
      const targetNpc: NpcRuntime | undefined = nextState.npcs[session.npcId] ?? Object.values(nextState.npcs)[0];
      let aiRequestId: number | undefined;
      if (targetNpc) {
        const historyRows = await db
          .select()
          .from(schema.npcMemories)
          .where(
            and(eq(schema.npcMemories.saveId, session.saveId), eq(schema.npcMemories.npcId, targetNpc.id)),
          )
          .orderBy(desc(schema.npcMemories.minute), desc(schema.npcMemories.id))
          .limit(20);
        const memoryRecords: MemoryRecord[] = historyRows.map((r) => ({
          npcId: r.npcId,
          kind: r.kind as MemoryRecord["kind"],
          text: r.text,
          facts: parseJson<Record<string, unknown>>(r.factsJson, {}),
          awareness: r.awareness as MemoryRecord["awareness"],
          importance: r.importance,
          minute: r.minute,
        }));
        const payload = buildStoryTurnPayload({
          saveId: session.saveId,
          sessionId: args.sessionId,
          turnId: turnRow.id,
          turnNo,
          npc: targetNpc,
          sceneName: sceneName(nextSceneId),
          anchorName: anchorName(nextState.player.loc),
          timeText: formatDayTime(nextState.minute),
          playerName: player.name,
          state: nextState,
          resolution,
          memories: formatMemoriesForPrompt(memoryRecords, 5),
        });
        const idempotencyKey = `story_turn:${args.sessionId}:${turnNo}`;
        const [existingReq] = await db
          .select()
          .from(schema.aiRequests)
          .where(eq(schema.aiRequests.idempotencyKey, idempotencyKey))
          .limit(1);
        if (existingReq) {
          aiRequestId = existingReq.id;
        } else {
          const [reqRow] = await db
            .insert(schema.aiRequests)
            .values({
              kind: "narration",
              saveId: session.saveId,
              payload: JSON.stringify(payload),
              status: "pending",
              idempotencyKey,
            })
            .returning();
          if (reqRow) {
            aiRequestId = reqRow.id;
          }
        }
      }

      // 5) 更新回合备注（意图/记忆行/AI 请求号）
      await db
        .update(schema.storyTurns)
        .set({
          parsedJson: JSON.stringify({
            intent,
            pendingText: pending.text,
            memoryRowIds,
            memoryPrimaryId,
            aiRequestId: aiRequestId ?? null,
          }),
        })
        .where(eq(schema.storyTurns.id, turnRow.id));

      // 6) 更新会话现场、玩家表、NPC 状态表、事件流水
      await db
        .update(schema.storySessions)
        .set({
          stateJson: JSON.stringify(nextState),
          anchorId: nextState.player.loc,
          sceneId: nextSceneId,
          updatedAt: nowMs(),
        })
        .where(eq(schema.storySessions.id, args.sessionId));
      await syncPlayerFromState(ctx, session.saveId, nextState);
      await syncNpcState(ctx, session.saveId, session.npcId, {
        met: true,
        flags: npcConditionFlags(nextState, session.npcId),
        talkDay: dayIndex(nextState.minute) + 1,
      });
      await db.insert(schema.eventLog).values({
        saveId: session.saveId,
        gameMinute: nextState.minute,
        type: "story_turn",
        text: `「${pending.text}」→ ${resolution.deltas.length > 0 ? resolution.deltas.join("；") : tierLabel(resolution.tier)}`,
        dataJson: JSON.stringify({
          sessionId: args.sessionId,
          turnId: turnRow.id,
          turnNo,
          tier: resolution.tier ?? "bigSuccess",
          deltas: resolution.deltas,
          memoryRowIds,
        }),
      });
      ctx.invalidateQueries();

      return {
        legal: true,
        turnId: turnRow.id,
        turnNo,
        tier: resolution.tier ?? "bigSuccess",
        tierLabel: tierLabel(resolution.tier),
        chance: resolution.chance ?? null,
        roll: resolution.roll ?? null,
        deltas: resolution.deltas,
        pages: resolution.templatePages,
        pagesSource: "template",
        aiRequestId,
        aiTimeoutSec: STORY_TURN_TIMEOUT_SEC,
        minute: nextState.minute,
        timeText: formatDayTime(nextState.minute),
        location: {
          sceneId: nextSceneId,
          sceneName: sceneName(nextSceneId),
          anchorId: nextState.player.loc,
          anchorName: anchorName(nextState.player.loc),
        },
      };
    },
  }),

  getStoryTurn: defineAction({
    description:
      "页面轮询某回合的演出状态：pending（AI 正在写，先看模板页）/ ai（AI 版已替换）/ template（离线、失败或超时 120 秒，用模板页）。",
    request: z.object({
      sessionId: z.string().trim().min(1).max(80),
      turnId: z.number().int().positive(),
    }),
    response: z.object({
      turnId: z.number(),
      turnNo: z.number(),
      status: z.string(),
      pages: z.array(z.string()),
      templatePages: z.array(z.string()),
      deltas: z.array(z.string()),
      tier: z.string().nullable(),
      chance: z.number().nullable(),
      roll: z.number().nullable(),
      expired: z.boolean(),
      aiFailed: z.boolean(),
      waitedSec: z.number(),
      timeoutSec: z.number(),
      minuteAfter: z.number(),
      timeText: z.string(),
      aiRequestId: z.number().nullable(),
      freeTurn: z.boolean(),
      pendingAction: proposalShape.nullable(),
      notice: z.string().nullable(),
      suggestions: z.array(z.string()),
    }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const [turn] = await db
        .select()
        .from(schema.storyTurns)
        .where(and(eq(schema.storyTurns.id, args.turnId), eq(schema.storyTurns.sessionId, args.sessionId)))
        .limit(1);
      if (!turn) throw new Error("找不到这个剧情回合。");

      const parsedTurn = parseJson<Record<string, unknown>>(turn.parsedJson, {});
      const freeTurn = parsedTurn.free === true;
      const [sessRow] = await db
        .select()
        .from(schema.storySessions)
        .where(eq(schema.storySessions.id, args.sessionId))
        .limit(1);
      let pendingAction: ProposalView | null = null;
      if (sessRow) {
        const sessState = parseJson<SessionState>(sessRow.stateJson, null as unknown as SessionState);
        if (sessState && sessState.pending && sessState.pending.sourceTurnId === turn.id) {
          const preview = previewAction(sessState, sessState.pending.intent);
          if (preview.legal) pendingAction = proposalOf(sessState.pending.text, sessState.pending.intent, preview);
        }
      }
      const notice = typeof parsedTurn.notice === "string" ? parsedTurn.notice : null;

      const templatePages = parseJson<string[]>(turn.templatePagesJson, []);
      const deltas = parseJson<string[]>(turn.deltasJson, []);
      const [req] = await db
        .select()
        .from(schema.aiRequests)
        .where(eq(schema.aiRequests.idempotencyKey, `story_turn:${args.sessionId}:${turn.turnNo}`))
        .limit(1);

      let status = "template";
      let pages = templatePages;
      let expired = false;
      let aiFailed = false;
      let waitedSec = 0;
      const base = {
        turnId: turn.id,
        turnNo: turn.turnNo,
        templatePages,
        deltas,
        tier: turn.tier,
        chance: turn.chance,
        roll: turn.roll,
        minuteAfter: turn.minuteAfter,
        timeText: formatDayTime(turn.minuteAfter),
        timeoutSec: STORY_TURN_TIMEOUT_SEC,
        aiRequestId: req?.id ?? null,
      };

      if (turn.pagesSource === "ai") {
        const aiPages = parseJson<string[]>(turn.aiPagesJson, []);
        if (aiPages.length > 0) {
          status = "ai";
          pages = aiPages;
        } else {
          status = "template";
        }
      } else if (!req) {
        status = "template";
      } else if (req.status === "done") {
        // 兜底：写回接口已返回成功但回合未更新（例如旧数据）
        const validated = validateStoryTurnResult(req.result ?? "");
        if (validated.ok && validated.pages && validated.pages.length > 0) {
          status = "ai";
          pages = validated.pages;
        } else {
          status = "template";
        }
      } else if (req.status === "failed") {
        status = "template";
        aiFailed = true;
      } else {
        waitedSec = Math.max(0, Math.floor((nowMs() - req.createdAt) / 1000));
        if (waitedSec >= STORY_TURN_TIMEOUT_SEC) {
          status = "template";
          expired = true;
        } else {
          status = "pending";
        }
      }

      const suggestions = Array.isArray(parsedTurn.suggestions)
        ? parsedTurn.suggestions.filter((s): s is string => typeof s === "string").slice(0, 3)
        : [];
      return { ...base, status, pages, expired, aiFailed, waitedSec, freeTurn, pendingAction, notice, suggestions };
    },
  }),

  exitStory: defineAction({
    description:
      "退出剧情：把玩家落回当前锚点最近的真实地图场景，写回时间/金钱/伤势/位置，关闭会话（幂等：重复调用返回同一落点）。",
    request: z.object({ sessionId: z.string().trim().min(1).max(80) }),
    response: z.object({
      sceneId: z.string(),
      sceneName: z.string(),
      anchorId: z.string(),
      anchorName: z.string(),
      minute: z.number(),
      timeText: z.string(),
      npc: z.object({
        id: z.string(),
        name: z.string(),
        conscious: z.boolean(),
        locName: z.string(),
      }),
    }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const { session, state } = await loadOwnedSession(ctx, args.sessionId);
      const info = exitStoryState(state);
      const landing = state.anchors[info.anchorId];
      const npc = state.npcs[session.npcId] ?? Object.values(state.npcs)[0];

      if (session.status !== "open") {
        return {
          sceneId: info.sceneId,
          sceneName: sceneName(info.sceneId),
          anchorId: info.anchorId,
          anchorName: info.anchorName,
          minute: info.minute,
          timeText: formatDayTime(info.minute),
          npc: {
            id: npc?.id ?? session.npcId,
            name: npc?.name ?? "",
            conscious: npc?.condition.conscious ?? true,
            locName: npc ? (state.anchors[npc.loc]?.name ?? npc.loc) : "",
          },
        };
      }

      const cleared: SessionState = { ...state };
      delete cleared.pending;
      await db
        .update(schema.storySessions)
        .set({
          status: "closed",
          stateJson: JSON.stringify(cleared),
          sceneId: info.sceneId,
          anchorId: info.anchorId,
          endedMinute: info.minute,
          updatedAt: nowMs(),
        })
        .where(eq(schema.storySessions.id, args.sessionId));
      await syncPlayerFromState(ctx, session.saveId, cleared);
      const landedSceneId = landing?.sceneId ?? info.sceneId;
      const [sceneRow] = await db
        .select({ id: schema.sceneStates.id })
        .from(schema.sceneStates)
        .where(and(eq(schema.sceneStates.saveId, session.saveId), eq(schema.sceneStates.sceneId, landedSceneId)))
        .limit(1);
      if (sceneRow) {
        await db
          .update(schema.sceneStates)
          .set({ visited: 1, lastEnteredAt: nowMs() })
          .where(eq(schema.sceneStates.id, sceneRow.id));
      } else {
        await db.insert(schema.sceneStates).values({
          saveId: session.saveId,
          sceneId: landedSceneId,
          visited: 1,
          lastEnteredAt: nowMs(),
        });
      }
      await db.insert(schema.eventLog).values({
        saveId: session.saveId,
        gameMinute: info.minute,
        type: "story_exit",
        text: `退出剧情，落点：${sceneName(info.sceneId)} · ${info.anchorName}`,
        dataJson: JSON.stringify({ sessionId: args.sessionId, sceneId: info.sceneId, anchorId: info.anchorId }),
      });
      ctx.invalidateQueries();
      return {
        sceneId: info.sceneId,
        sceneName: sceneName(info.sceneId),
        anchorId: info.anchorId,
        anchorName: info.anchorName,
        minute: info.minute,
        timeText: formatDayTime(info.minute),
        npc: {
          id: npc?.id ?? session.npcId,
          name: npc?.name ?? "",
          conscious: npc?.condition.conscious ?? true,
          locName: npc ? (state.anchors[npc.loc]?.name ?? npc.loc) : "",
        },
      };
    },
  }),

  getStoryLog: defineAction({
    description: "回看一段剧情的全部回合（玩家原话、判定档位、结算条、当前展示页）。",
    request: z.object({ sessionId: z.string().trim().min(1).max(80) }),
    response: z.object({
      session: z.object({
        id: z.string(),
        npcId: z.string(),
        status: z.string(),
        anchorId: z.string(),
        anchorName: z.string(),
        sceneId: z.string(),
        sceneName: z.string(),
        startedMinute: z.number(),
        endedMinute: z.number().nullable(),
      }),
      turns: z.array(
        z.object({
          turnId: z.number(),
          turnNo: z.number(),
          playerText: z.string(),
          tier: z.string().nullable(),
          chance: z.number().nullable(),
          roll: z.number().nullable(),
          deltas: z.array(z.string()),
          pages: z.array(z.string()),
          pagesSource: z.string(),
          minuteBefore: z.number(),
          minuteAfter: z.number(),
        }),
      ),
    }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const { session } = await loadOwnedSession(ctx, args.sessionId);
      const rows = await db
        .select()
        .from(schema.storyTurns)
        .where(eq(schema.storyTurns.sessionId, args.sessionId))
        .orderBy(asc(schema.storyTurns.turnNo));
      const turns = rows.map((t) => {
        const templatePages = parseJson<string[]>(t.templatePagesJson, []);
        const aiPages = parseJson<string[]>(t.aiPagesJson, []);
        const pages = t.pagesSource === "ai" && aiPages.length > 0 ? aiPages : templatePages;
        return {
          turnId: t.id,
          turnNo: t.turnNo,
          playerText: t.playerText,
          tier: t.tier,
          chance: t.chance,
          roll: t.roll,
          deltas: parseJson<string[]>(t.deltasJson, []),
          pages,
          pagesSource: t.pagesSource,
          minuteBefore: t.minuteBefore,
          minuteAfter: t.minuteAfter,
        };
      });
      return {
        session: {
          id: session.id,
          npcId: session.npcId,
          status: session.status,
          anchorId: session.anchorId,
          anchorName: anchorName(session.anchorId),
          sceneId: session.sceneId,
          sceneName: sceneName(session.sceneId),
          startedMinute: session.startedMinute,
          endedMinute: session.endedMinute,
        },
        turns,
      };
    },
  }),

  getNpcMemories: defineAction({
    description: "读取某位 NPC 的记忆胶囊（程序事实 + 经校验的短句，按时间倒序）。",
    request: z.object({
      saveId: z.number().int().positive(),
      npcId: z.string().trim().min(1).max(80),
      limit: z.number().int().min(1).max(50).default(20),
    }),
    response: z.object({
      memories: z.array(
        z.object({
          id: z.number(),
          npcId: z.string(),
          kind: z.string(),
          text: z.string(),
          awareness: z.string(),
          importance: z.number(),
          day: z.number(),
          minute: z.number(),
          sceneId: z.string(),
        }),
      ),
    }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const rows = await db
        .select()
        .from(schema.npcMemories)
        .where(and(eq(schema.npcMemories.saveId, args.saveId), eq(schema.npcMemories.npcId, args.npcId)))
        .orderBy(desc(schema.npcMemories.minute), desc(schema.npcMemories.id))
        .limit(args.limit);
      return {
        memories: rows.map((r) => ({
          id: r.id,
          npcId: r.npcId,
          kind: r.kind,
          text: r.text,
          awareness: r.awareness,
          importance: r.importance,
          day: r.day,
          minute: r.minute,
          sceneId: r.sceneId,
        })),
      };
    },
  }),

  // -----------------------------------------------------------------------
  // AI 固定接口：Muse 每 5 秒轮询认领 pending → 写回 submitAiResult
  // -----------------------------------------------------------------------

  getPendingAiRequests: defineAction({
    description:
      "供 Muse 钩子轮询：认领一批待处理的 AI 请求（pending，或 claimed 已超过租约 300 秒的），返回完整 payload 与输出说明。认领后页面轮询 getStoryTurn 取回填。",
    request: z.object({
      limit: z.number().int().min(1).max(10).default(5),
      leaseSec: z.number().int().min(10).max(3600).default(300),
    }),
    response: z.object({
      items: z.array(
        z.object({
          requestId: z.number(),
          kind: z.string(),
          saveId: z.number().nullable(),
          idempotencyKey: z.string(),
          payload: z.unknown(),
          instructions: z.string(),
          createdAt: z.number(),
        }),
      ),
    }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const rows = await db
        .select()
        .from(schema.aiRequests)
        .where(inArray(schema.aiRequests.status, ["pending", "claimed"]))
        .orderBy(asc(schema.aiRequests.id));
      const now = nowMs();
      const leaseMs = args.leaseSec * 1000;
      const picked = rows
        .filter((r) => r.status === "pending" || r.claimedAt === null || now - r.claimedAt > leaseMs)
        .slice(0, args.limit);

      const items = [];
      for (const row of picked) {
        const [claimed] = await db
          .update(schema.aiRequests)
          .set({ status: "claimed", claimedAt: now })
          .where(and(eq(schema.aiRequests.id, row.id), inArray(schema.aiRequests.status, ["pending", "claimed"])))
          .returning();
        if (!claimed) continue;
        const payload = parseJson<Record<string, unknown>>(claimed.payload, {});
        const instructions =
          typeof payload.instructions === "string"
            ? payload.instructions
            : "只输出 JSON：{\"pages\":[\"...\"]}；不得输出任何状态修改字段。";
        items.push({
          requestId: claimed.id,
          kind: claimed.kind,
          saveId: claimed.saveId,
          idempotencyKey: claimed.idempotencyKey ?? "",
          payload,
          instructions,
          createdAt: claimed.createdAt,
        });
      }
      return { items };
    },
  }),

  submitAiResult: defineAction({
    description:
      "供 Muse 写回 AI 结果：校验幂等键（重复提交/已处理/键不符一律拒绝）；story_turn 结果校验 pages 与记忆短句（≤60字且通过事实校验才替换模板记忆句）；通过后更新回合页与 ai_requests=done；不通过标 failed 并保留模板页。",
    request: z.object({
      requestId: z.number().int().positive(),
      idempotencyKey: z.string().min(1).max(200),
      result: z.unknown(),
    }),
    response: z.object({
      accepted: z.boolean(),
      requestId: z.number(),
      error: z.string().optional(),
      pages: z.number().optional(),
      memoryApplied: z.boolean().optional(),
    }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const [req] = await db
        .select()
        .from(schema.aiRequests)
        .where(eq(schema.aiRequests.id, args.requestId))
        .limit(1);
      if (!req) throw new Error("找不到该 AI 请求。");
      if (req.status === "done" || req.status === "failed") {
        return { accepted: false, requestId: req.id, error: "重复提交被拒绝：该请求已处理。" };
      }
      if ((req.idempotencyKey ?? "") !== args.idempotencyKey) {
        return { accepted: false, requestId: req.id, error: "幂等键不匹配，已拒绝。" };
      }
      const payload = parseJson<Record<string, unknown>>(req.payload, {});
      const fail = async (error: string) => {
        // Wave47：校验失败首次回 pending 重排一次（直连结果不合格真交回 Muse 队列兜底），
        // 第二次才 failed，避免钩子反复提交同一坏结果死循环
        const attempts = typeof payload.attempts === "number" ? payload.attempts : 0;
        if (attempts < 1 && (payload.purpose === "free_turn" || payload.purpose === "chat_reply")) {
          await db
            .update(schema.aiRequests)
            .set({
              status: "pending",
              claimedAt: null,
              error,
              payload: JSON.stringify({ ...payload, attempts: attempts + 1 }),
            })
            .where(eq(schema.aiRequests.id, req.id));
          ctx.invalidateQueries();
          return { accepted: false, requestId: req.id, error: `${error}（已交回 Muse 队列重试）` };
        }
        await db
          .update(schema.aiRequests)
          .set({ status: "failed", error, doneAt: nowMs() })
          .where(eq(schema.aiRequests.id, req.id));
        ctx.invalidateQueries();
        return { accepted: false, requestId: req.id, error };
      };
      const succeed = async (result: unknown, extra: { pages?: number; memoryApplied?: boolean } = {}) => {
        await db
          .update(schema.aiRequests)
          .set({ status: "done", result: JSON.stringify(result), error: null, doneAt: nowMs() })
          .where(eq(schema.aiRequests.id, req.id));
        ctx.invalidateQueries();
        return { accepted: true, requestId: req.id, ...extra };
      };

      if (payload.purpose === "story_turn") {
        const validated = validateStoryTurnResult(args.result);
        if (!validated.ok || !validated.pages) {
          return fail(validated.error ?? "AI 演出结果不合法");
        }
        const turnId = typeof payload.turnId === "number" ? payload.turnId : null;
        let memoryApplied = false;
        let memoryText: string | null = null;
        if (turnId !== null) {
          const [turn] = await db.select().from(schema.storyTurns).where(eq(schema.storyTurns.id, turnId)).limit(1);
          if (turn && turn.pagesSource !== "ai") {
            await db
              .update(schema.storyTurns)
              .set({ aiPagesJson: JSON.stringify(validated.pages), pagesSource: "ai" })
              .where(eq(schema.storyTurns.id, turn.id));
            // 记忆短句：仅当通过事实/知情边界/矛盾校验才替换模板句
            const parsed = parseJson<{ memoryPrimaryId?: number | null }>(turn.parsedJson, {});
            const primaryId = parsed.memoryPrimaryId ?? null;
            if (primaryId !== null && validated.memorySentence) {
              const [memRow] = await db
                .select()
                .from(schema.npcMemories)
                .where(eq(schema.npcMemories.id, primaryId))
                .limit(1);
              if (memRow) {
                const record: Pick<MemoryRecord, "facts" | "awareness" | "kind" | "text"> = {
                  facts: parseJson<Record<string, unknown>>(memRow.factsJson, {}),
                  awareness: memRow.awareness as MemoryRecord["awareness"],
                  kind: memRow.kind as MemoryRecord["kind"],
                  text: memRow.text,
                };
                const check = validateMemorySentence(validated.memorySentence, record);
                if (check.ok) {
                  await db
                    .update(schema.npcMemories)
                    .set({ text: check.text })
                    .where(eq(schema.npcMemories.id, memRow.id));
                  memoryApplied = true;
                  memoryText = check.text;
                }
              }
            }
          }
        }
        return succeed({ pages: validated.pages, memorySentence: memoryText }, { pages: validated.pages.length, memoryApplied });
      }

      if (payload.purpose === "free_turn") {
        const payloadNpcAge =
          payload.npc && typeof payload.npc === "object" && typeof (payload.npc as { age?: unknown }).age === "number"
            ? ((payload.npc as { age: number }).age)
            : 99;
        const validated = validateFreeTurnResult(args.result, payloadNpcAge);
        if (!validated.ok) return fail(validated.error ?? "AI 自由回合结果不合法");
        const sessionId = typeof payload.sessionId === "string" ? payload.sessionId : "";
        const turnId = typeof payload.turnId === "number" ? payload.turnId : null;
        if (!sessionId || turnId === null) return fail("payload 缺少 sessionId / turnId");
        const [sessionRow] = await db
          .select()
          .from(schema.storySessions)
          .where(eq(schema.storySessions.id, sessionId))
          .limit(1);
        const [turnRow] = await db
          .select()
          .from(schema.storyTurns)
          .where(eq(schema.storyTurns.id, turnId))
          .limit(1);
        if (!sessionRow || !turnRow) return fail("找不到对应的剧情会话或回合");
        const state = parseJson<SessionState>(sessionRow.stateJson, null as unknown as SessionState);
        if (!state || !state.anchors) return fail("剧情现场数据损坏");
        const npcState = state.npcs[sessionRow.npcId] ?? Object.values(state.npcs)[0];
        if (!npcState) return fail("剧情现场缺少 NPC");

        let pages = validated.pages ?? [];
        const deltas: string[] = [];
        let notice: string | null = null;
        let memoryRowId: number | null = null;
        let memoryApplied = false;
        let memoryText: string | null = null;
        let pendingForTurn: number | null = null;
        const appliedMeta: Record<string, unknown> = {};

        if (validated.ops?.social) {
          const [stateRow] = await db
            .select()
            .from(schema.npcStates)
            .where(and(eq(schema.npcStates.saveId, sessionRow.saveId), eq(schema.npcStates.npcId, npcState.id)))
            .limit(1);
          const before = {
            affection: stateRow?.affection ?? 0,
            trust: stateRow?.trust ?? 0,
            familiarity: stateRow?.familiarity ?? 0,
          };
          const oldFlags = parseJson<Record<string, unknown>>(stateRow?.flags, {});
          const applied = sanitizeSocial(validated.ops.social, {
            npcAge: npcState.age,
            before,
            alreadyContact: oldFlags.contact_added === true,
          });
          const after = { ...before };
          for (const ch of applied.changes) {
            if (ch.field === "affection") after.affection = ch.next;
            else if (ch.field === "trust") after.trust = ch.next;
            else after.familiarity = ch.next;
          }
          const newFlags = applied.contactAdded ? { ...oldFlags, contact_added: true } : oldFlags;
          const talkDay = dayIndex(state.minute);
          if (stateRow) {
            await db
              .update(schema.npcStates)
              .set({
                met: 1,
                affection: after.affection,
                trust: after.trust,
                familiarity: after.familiarity,
                flags: JSON.stringify(newFlags),
                lastTalkDay: talkDay,
                updatedAt: nowMs(),
              })
              .where(eq(schema.npcStates.id, stateRow.id));
          } else {
            await db.insert(schema.npcStates).values({
              saveId: sessionRow.saveId,
              npcId: npcState.id,
              met: 1,
              affection: after.affection,
              trust: after.trust,
              familiarity: after.familiarity,
              flags: JSON.stringify(newFlags),
              lastTalkDay: talkDay,
              updatedAt: nowMs(),
            });
          }
          for (const ch of applied.changes) {
            if (ch.proposed === 0 && ch.applied === 0) continue;
            await db.insert(schema.aiEffectLedger).values({
              saveId: sessionRow.saveId,
              requestId: req.id,
              npcId: npcState.id,
              field: ch.field,
              before: ch.before,
              proposed: ch.proposed,
              applied: ch.applied,
              reason:
                applied.blockedReason ??
                (ch.proposed !== ch.applied ? "超出上限，服务端裁剪" : "AI 提议，服务端校验后落账"),
            });
          }
          state.minute += applied.minutes;
          delete state.pending;
          await db
            .update(schema.storySessions)
            .set({ stateJson: JSON.stringify(state), updatedAt: nowMs() })
            .where(eq(schema.storySessions.id, sessionRow.id));
          await syncPlayerFromState(ctx, sessionRow.saveId, state);
          // 记忆胶囊：程序事实 + 模板句，AI 短句通过校验才替换
          const anchorLabel = anchorName(state.player.loc);
          const memKind = memoryKindOfSocial(applied.effectiveKind);
          const templateText = `在${anchorLabel}，${SOFT_KIND_LABEL[applied.effectiveKind]}`;
          const facts: Record<string, unknown> = {
            op: "social",
            kind: applied.effectiveKind,
            minutes: applied.minutes,
            contactAdded: applied.contactAdded,
          };
          for (const ch of applied.changes) facts[`${ch.field}Delta`] = ch.applied;
          const [memRow] = await db
            .insert(schema.npcMemories)
            .values({
              saveId: sessionRow.saveId,
              npcId: npcState.id,
              kind: memKind,
              text: templateText,
              factsJson: JSON.stringify(facts),
              awareness: "full",
              importance: applied.effectiveKind === "ask_contact" ? 3 : 2,
              day: dayIndex(state.minute),
              minute: state.minute,
              sceneId: state.anchors[state.player.loc]?.sceneId ?? sessionRow.sceneId,
              sourceTurnId: turnRow.id,
            })
            .returning({ id: schema.npcMemories.id });
          if (memRow) {
            memoryRowId = memRow.id;
            if (validated.memorySentence) {
              const check = validateMemorySentence(validated.memorySentence, {
                facts,
                awareness: "full",
                kind: memKind,
                text: templateText,
              });
              if (check.ok) {
                await db
                  .update(schema.npcMemories)
                  .set({ text: check.text })
                  .where(eq(schema.npcMemories.id, memRow.id));
                memoryApplied = true;
                memoryText = check.text;
              }
            }
          }
          deltas.push(...applied.deltas);
          appliedMeta.social = {
            kind: applied.kind,
            effectiveKind: applied.effectiveKind,
            minutes: applied.minutes,
            contactAdded: applied.contactAdded,
            blockedReason: applied.blockedReason ?? null,
            changes: applied.changes,
          };
          if (applied.blockedReason) notice = applied.blockedReason;
          await db.insert(schema.eventLog).values({
            saveId: sessionRow.saveId,
            gameMinute: state.minute,
            type: "story_free_social",
            text: `「${turnRow.playerText}」→ ${applied.deltas.join("；")}`,
            dataJson: JSON.stringify({ sessionId, turnId: turnRow.id, applied: appliedMeta.social }),
          });
        } else {
          // 只有正文、没有任何 ops：按普通对话推进 1 分钟，不改数值
          state.minute += 1;
          delete state.pending;
          await db
            .update(schema.storySessions)
            .set({ stateJson: JSON.stringify(state), updatedAt: nowMs() })
            .where(eq(schema.storySessions.id, sessionRow.id));
          await syncPlayerFromState(ctx, sessionRow.saveId, state);
          deltas.push("时间 +1 分钟");
          appliedMeta.plain = true;
        }

        // Wave48 剧情框架：对话回合落账后触发点求值（talk，好感等已落账）
        await checkPlotTrigger(ctx, sessionRow.saveId, npcState.id, "talk");
        const prevParsed = parseJson<Record<string, unknown>>(turnRow.parsedJson, {});
        await db
          .update(schema.storyTurns)
          .set({
            aiPagesJson: pages.length > 0 ? JSON.stringify(pages) : null,
            pagesSource: pages.length > 0 ? "ai" : "template",
            deltasJson: JSON.stringify(deltas),
            minuteAfter: state.minute,
            parsedJson: JSON.stringify({
              ...prevParsed,
              free: true,
              memoryPrimaryId: memoryRowId,
              notice,
              applied: appliedMeta,
              pendingSourceTurnId: pendingForTurn,
              suggestions: validated.suggestions ?? [],
            }),
          })
          .where(eq(schema.storyTurns.id, turnRow.id));
        return succeed({ pages, memorySentence: memoryText }, { pages: pages.length, memoryApplied });
      }

      if (payload.purpose === "chat_reply") {
        const validated = validateChatReplyResult(args.result);
        if (!validated.ok || !validated.reply) return fail(validated.error ?? "微聊回复不合法");
        const saveId = typeof payload.saveId === "number" ? payload.saveId : req.saveId;
        const npcId = typeof payload.npcId === "string" ? payload.npcId : "";
        const messageId = typeof payload.messageId === "number" ? payload.messageId : null;
        if (saveId === null || !npcId || messageId === null) return fail("payload 缺少 saveId / npcId / messageId");
        const [playerRow] = await db.select().from(schema.players).where(eq(schema.players.saveId, saveId)).limit(1);
        const row = await insertChatReply(ctx, {
          saveId,
          npcId,
          replyTo: messageId,
          text: validated.reply,
          minute: playerRow?.gameMinute ?? (typeof payload.minute === "number" ? payload.minute : 0),
          source: "ai",
          requestId: req.id,
          sceneId: playerRow?.currentSceneId ?? "",
        });
        return succeed({ reply: row.text, messageId: row.id }, {});
      }

      if (req.kind === "dialogue" || req.kind === "narration") {
        const validated = validateNarrationResult(args.result);
        if (!validated.ok) return fail(validated.error ?? "AI 结果不合法");
        const pages = validated.pages ?? (validated.text ? [validated.text] : []);
        return succeed({ text: validated.text ?? pages.join("\n"), pages }, { pages: pages.length });
      }

      if (req.kind === "image") {
        // Wave 4 场景专属图：钩子返回 base64，服务端校验后落 blobs/assets（不存 base64 进 result）
        const validated = validateImageResult(args.result);
        if (validated.ok && validated.previewBase64 && validated.mime && validated.width && validated.height) {
          const sceneId = typeof payload.sceneId === "string" ? payload.sceneId : "";
          if (payload.purpose === "scene_bg" && !sceneId) return fail("payload 缺少 sceneId");
          const assetId =
            payload.purpose === "scene_bg"
              ? sceneBgAssetId(sceneId)
              : typeof payload.assetId === "string" && payload.assetId
                ? payload.assetId
                : typeof payload.targetId === "string" && payload.targetId
                  ? payload.targetId
                  : `image:${req.id}`;
          const row = await storeImageAsset(ctx, {
            assetId,
            source: "muse",
            mime: validated.mime,
            previewBase64: validated.previewBase64,
            thumbBase64: validated.thumbBase64 ?? null,
            width: validated.width,
            height: validated.height,
            prompt: typeof payload.prompt === "string" ? payload.prompt : null,
            requestId: String(req.id),
            bumpVersion: true,
          });
          return succeed(
            { assetId, version: row.version, mime: validated.mime, width: validated.width, height: validated.height },
            {},
          );
        }
        // 兼容旧形状：{ blobKey, previewKey?, thumbKey?, width?, height? }
        let data: unknown = args.result;
        if (typeof data === "string") {
          try {
            data = JSON.parse(data);
          } catch {
            return fail(validated.error ?? "生图结果必须是 JSON 对象");
          }
        }
        if (!data || typeof data !== "object" || Array.isArray(data)) {
          return fail(validated.error ?? "生图结果必须是 JSON 对象");
        }
        const obj = data as Record<string, unknown>;
        if (typeof obj.blobKey !== "string" || obj.blobKey.length === 0) {
          return fail(validated.error ?? "生图结果缺少 previewBase64 或 blobKey");
        }
        return succeed({ blobKey: obj.blobKey, previewKey: typeof obj.previewKey === "string" ? obj.previewKey : null, thumbKey: typeof obj.thumbKey === "string" ? obj.thumbKey : null, width: typeof obj.width === "number" ? obj.width : null, height: typeof obj.height === "number" ? obj.height : null }, {});
      }

      return fail(`未知的请求类型：${req.kind}`);
    },
  }),

  // -----------------------------------------------------------------------
  // Wave 4 生图与资产：统一资产读取 / 场景专属图（手点生成，走 ai_requests 队列）
  // -----------------------------------------------------------------------

  getAssetUrl: defineAction({
    description:
      "统一资产读取：assets 表 ready 直接返回 URL（ctx.blobs.getUrl，降级 data URI）；未就绪但种子资产（seedAssets.ts）有该 key 时落 blobs 并登记 assets；都没有返回 missing，客户端保持占位/兜底。",
    request: z.object({ assetId: z.string().trim().min(1).max(120) }),
    response: z.object({
      assetId: z.string(),
      status: z.enum(["ready", "missing"]),
      url: z.string().nullable(),
      version: z.number().optional(),
    }),
    async handler(ctx, args) {
      const row = await assetRowOf(ctx, args.assetId);
      if (row && row.status === "ready") {
        const url = await assetUrlOf(ctx, row);
        if (url) return { assetId: args.assetId, status: "ready" as const, url, version: row.version };
      }
      const seed = SEED_ASSETS[args.assetId];
      if (seed) {
        const stored = await storeImageAsset(ctx, {
          assetId: args.assetId,
          source: "relay",
          mime: seed.mime,
          previewBase64: seed.dataBase64,
          width: seed.width,
          height: seed.height,
          bumpVersion: false,
        });
        const url = await assetUrlOf(ctx, stored);
        if (url) return { assetId: args.assetId, status: "ready" as const, url, version: stored.version };
      }
      return { assetId: args.assetId, status: "missing" as const, url: null };
    },
  }),

  importMapAsset: defineAction({
    description:
      "导入一张 Wave 10 地图底图（大世界九瓦片/总览与 7 张区图为中转站生图，18 张小地图为 Muse 内置生图）：assetId 必须在 mapAssetManifest 清单内，dataBase64 解码后字节数与 sha256 必须与清单一致才落 ctx.blobs 并登记 assets（source 按清单 relay/muse）；重复导入同图幂等覆盖、不涨 version。清单外 key 或校验不符直接报错，绝不落库。",
    request: z.object({
      assetId: z.string().trim().min(1).max(120),
      dataBase64: z.string().min(1).max(2_000_000),
    }),
    response: z.object({
      assetId: z.string(),
      status: z.literal("ready"),
      source: z.enum(["relay", "muse"]),
      version: z.number(),
      bytes: z.number(),
    }),
    async handler(ctx, args): Promise<{
      assetId: string;
      status: "ready";
      source: "relay" | "muse";
      version: number;
      bytes: number;
    }> {
      const entry = MAP_ASSET_MANIFEST[args.assetId];
      if (!entry) throw new Error(`地图资产不在清单内：${args.assetId}`);
      const bytes = Buffer.from(args.dataBase64, "base64");
      if (bytes.length !== entry.bytes) {
        throw new Error(`地图资产字节数不符：${args.assetId} 收到 ${bytes.length}，清单 ${entry.bytes}`);
      }
      const digest = await crypto.subtle.digest("SHA-256", bytes);
      const sha = [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
      if (sha !== entry.sha256) {
        throw new Error(`地图资产 sha256 不符：${args.assetId}`);
      }
      const row = await storeImageAsset(ctx, {
        assetId: entry.key,
        source: entry.source,
        mime: entry.mime,
        previewBase64: args.dataBase64,
        width: entry.width,
        height: entry.height,
        prompt: MAP_ASSET_PROMPTS[entry.key] ?? null,
        bumpVersion: false,
      });
      ctx.invalidateQueries();
      return {
        assetId: entry.key,
        status: "ready" as const,
        source: entry.source,
        version: row.version,
        bytes: bytes.length,
      };
    },
  }),

  importAvatarAsset: defineAction({
    description:
      "导入一张头像资产（648 张：2 性别×9 年龄档×36 槽位；容貌 <70 使用该池、70+ 走高容貌填充，Muse 内置生图，720×1280 WebP）：assetId 必须在 avatarManifest 清单内，dataBase64 解码后字节数与 sha256 必须与清单一致才落 ctx.blobs 并登记 assets（source=muse）；重复导入同图幂等覆盖、不涨 version。清单外 key 或校验不符直接报错，绝不落库。头像缺失时前端回退字母占位。",
    request: z.object({
      assetId: z.string().trim().min(1).max(120),
      dataBase64: z.string().min(1).max(400_000),
    }),
    response: z.object({
      assetId: z.string(),
      status: z.literal("ready"),
      source: z.literal("muse"),
      version: z.number(),
      bytes: z.number(),
    }),
    async handler(ctx, args): Promise<{
      assetId: string;
      status: "ready";
      source: "muse";
      version: number;
      bytes: number;
    }> {
      const entry = AVATAR_ASSET_MANIFEST[args.assetId];
      if (!entry) throw new Error(`头像资产不在清单内：${args.assetId}`);
      const bytes = Buffer.from(args.dataBase64, "base64");
      if (bytes.length !== entry.bytes) {
        throw new Error(`头像资产字节数不符：${args.assetId} 收到 ${bytes.length}，清单 ${entry.bytes}`);
      }
      const digest = await crypto.subtle.digest("SHA-256", bytes);
      const sha = [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
      if (sha !== entry.sha256) {
        throw new Error(`头像资产 sha256 不符：${args.assetId}`);
      }
      const row = await storeImageAsset(ctx, {
        assetId: entry.key,
        source: entry.source,
        mime: entry.mime,
        previewBase64: args.dataBase64,
        width: entry.width,
        height: entry.height,
        prompt: AVATAR_ASSET_PROMPTS[entry.key] ?? null,
        bumpVersion: false,
      });
      ctx.invalidateQueries();
      return {
        assetId: entry.key,
        status: "ready" as const,
        source: entry.source,
        version: row.version,
        bytes: bytes.length,
      };
    },
  }),

  importSpriteAsset: defineAction({
    description:
      "导入一张 galgame 立绘资产（648 张：2 性别×9 年龄档×36 槽位，九宫格纯色底人像抠图的透明 PNG，与头像同槽位）：assetId 必须在 spriteManifest 清单内，dataBase64 解码后字节数与 sha256 必须与清单一致才落 ctx.blobs 并登记 assets（source=muse）；重复导入同图幂等覆盖、不涨 version。清单外 key 或校验不符直接报错，绝不落库。立绘缺失时前端回退头像/字母占位。",
    request: z.object({
      assetId: z.string().trim().min(1).max(120),
      dataBase64: z.string().min(1).max(2_000_000),
    }),
    response: z.object({
      assetId: z.string(),
      status: z.literal("ready"),
      source: z.literal("muse"),
      version: z.number(),
      bytes: z.number(),
    }),
    async handler(ctx, args): Promise<{
      assetId: string;
      status: "ready";
      source: "muse";
      version: number;
      bytes: number;
    }> {
      const entry = SPRITE_ASSET_MANIFEST[args.assetId];
      if (!entry) throw new Error(`立绘资产不在清单内：${args.assetId}`);
      const bytes = Buffer.from(args.dataBase64, "base64");
      if (bytes.length !== entry.bytes) {
        throw new Error(`立绘资产字节数不符：${args.assetId} 收到 ${bytes.length}，清单 ${entry.bytes}`);
      }
      const digest = await crypto.subtle.digest("SHA-256", bytes);
      const sha = [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
      if (sha !== entry.sha256) {
        throw new Error(`立绘资产 sha256 不符：${args.assetId}`);
      }
      const row = await storeImageAsset(ctx, {
        assetId: entry.key,
        source: entry.source,
        mime: entry.mime,
        previewBase64: args.dataBase64,
        width: entry.width,
        height: entry.height,
        prompt: null,
        bumpVersion: false,
      });
      ctx.invalidateQueries();
      return {
        assetId: entry.key,
        status: "ready" as const,
        source: entry.source,
        version: row.version,
        bytes: bytes.length,
      };
    },
  }),

  importBgAsset: defineAction({
    description:
      "导入一张人物卡背景图资产（90 种，键 bg_01…bg_90，人物卡/立绘卡背景层按 NPC 种子随机选一张）：assetId 必须在 bgManifest 清单内，dataBase64 解码后字节数与 sha256 必须与清单一致才落 ctx.blobs 并登记 assets（source=muse）；重复导入同图幂等覆盖、不涨 version。清单外 key 或校验不符直接报错，绝不落库。缺图时前端回退现有渐变/场景图。",
    request: z.object({
      assetId: z.string().trim().min(1).max(120),
      dataBase64: z.string().min(1).max(2_000_000),
    }),
    response: z.object({
      assetId: z.string(),
      status: z.literal("ready"),
      source: z.literal("muse"),
      version: z.number(),
      bytes: z.number(),
    }),
    async handler(ctx, args): Promise<{
      assetId: string;
      status: "ready";
      source: "muse";
      version: number;
      bytes: number;
    }> {
      const entry = BG_ASSET_MANIFEST[args.assetId];
      if (!entry) throw new Error(`背景图资产不在清单内：${args.assetId}`);
      const bytes = Buffer.from(args.dataBase64, "base64");
      if (bytes.length !== entry.bytes) {
        throw new Error(`背景图资产字节数不符：${args.assetId} 收到 ${bytes.length}，清单 ${entry.bytes}`);
      }
      const digest = await crypto.subtle.digest("SHA-256", bytes);
      const sha = [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
      if (sha !== entry.sha256) {
        throw new Error(`背景图资产 sha256 不符：${args.assetId}`);
      }
      const row = await storeImageAsset(ctx, {
        assetId: entry.key,
        source: entry.source,
        mime: entry.mime,
        previewBase64: args.dataBase64,
        width: entry.width,
        height: entry.height,
        prompt: entry.sceneName ?? null,
        bumpVersion: false,
      });
      ctx.invalidateQueries();
      return {
        assetId: entry.key,
        status: "ready" as const,
        source: entry.source,
        version: row.version,
        bytes: bytes.length,
      };
    },
  }),

  setHeroLook: defineAction({
    description:
      "设置主角形象（Wave 22）：heroSpriteId 为 hero_01…hero_10 之一、heroBgId 为 bg_01…bg_90 之一，可只传其一；reset=true 恢复默认（普通人+种子随机背景）。存玩家 flags，只增字段。",
    request: z.object({
      saveId: z.number().int().positive(),
      heroSpriteId: z.string().trim().max(20).optional(),
      heroBgId: z.string().trim().max(20).optional(),
      reset: z.boolean().optional(),
    }),
    response: z.object({ heroSpriteId: z.string(), heroBgId: z.string(), heroLabel: z.string() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const { save, player } = await loadSaveAndPlayer(ctx, args.saveId);
      if (args.heroSpriteId !== undefined && !isHeroSpriteId(args.heroSpriteId)) throw new Error("形象不存在。");
      if (args.heroBgId !== undefined && !isHeroBgId(args.heroBgId)) throw new Error("背景不存在。");
      const flags = parseJson<Record<string, unknown>>(player.flags, {});
      if (args.reset) {
        Object.assign(flags, defaultHeroFlags(save.seed));
      } else {
        if (args.heroSpriteId !== undefined) flags.heroSpriteId = args.heroSpriteId;
        if (args.heroBgId !== undefined) flags.heroBgId = args.heroBgId;
      }
      await db.update(schema.players).set({ flags: JSON.stringify(flags) }).where(eq(schema.players.id, player.id));
      ctx.invalidateQueries();
      return heroLookOf(flags, save.seed);
    },
  }),

  importHeroAsset: defineAction({
    description:
      "导入一张主角形象资产（Wave 22，10 种透明抠图 PNG，键 hero_01…hero_10）：assetId 必须在 heroManifest 清单内，字节数与 sha256 校验一致才落库；重复导入幂等、不涨 version。缺图时前端回退字母占位。",
    request: z.object({
      assetId: z.string().trim().min(1).max(120),
      dataBase64: z.string().min(1).max(2_000_000),
    }),
    response: z.object({
      assetId: z.string(),
      status: z.literal("ready"),
      source: z.literal("muse"),
      version: z.number(),
      bytes: z.number(),
    }),
    async handler(ctx, args): Promise<{
      assetId: string;
      status: "ready";
      source: "muse";
      version: number;
      bytes: number;
    }> {
      const entry = HERO_ASSET_MANIFEST[args.assetId];
      if (!entry) throw new Error(`主角形象资产不在清单内：${args.assetId}`);
      const bytes = Buffer.from(args.dataBase64, "base64");
      if (bytes.length !== entry.bytes) {
        throw new Error(`主角形象资产字节数不符：${args.assetId} 收到 ${bytes.length}，清单 ${entry.bytes}`);
      }
      const digest = await crypto.subtle.digest("SHA-256", bytes);
      const sha = [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
      if (sha !== entry.sha256) throw new Error(`主角形象资产 sha256 不符：${args.assetId}`);
      const row = await storeImageAsset(ctx, {
        assetId: entry.key,
        source: entry.source,
        mime: entry.mime,
        previewBase64: args.dataBase64,
        width: entry.width,
        height: entry.height,
        prompt: entry.label ?? HERO_LOOKS.find((h) => h.id === entry.key)?.label ?? null,
        bumpVersion: false,
      });
      ctx.invalidateQueries();
      return { assetId: entry.key, status: "ready" as const, source: entry.source, version: row.version, bytes: bytes.length };
    },
  }),

  importHighscoreAsset: defineAction({
    description:
      "导入一张高容貌填充资产（Wave 23，54 张 sprite30_<f|m>_<70|80|90>_<01..09> 透明立绘 + 3 张 blankcard_<70|80|90> 空白卡）：assetId 必须在 highscoreManifest 清单内，字节数与 sha256 校验一致才落库；重复导入幂等、不涨 version。缺图时前端回退字母占位/彩光。",
    request: z.object({
      assetId: z.string().trim().min(1).max(120),
      dataBase64: z.string().min(1).max(2_000_000),
    }),
    response: z.object({
      assetId: z.string(),
      status: z.literal("ready"),
      source: z.literal("muse"),
      version: z.number(),
      bytes: z.number(),
    }),
    async handler(ctx, args): Promise<{
      assetId: string;
      status: "ready";
      source: "muse";
      version: number;
      bytes: number;
    }> {
      const entry = HIGHSCORE_ASSET_MANIFEST[args.assetId];
      if (!entry) throw new Error(`高容貌资产不在清单内：${args.assetId}`);
      const bytes = Buffer.from(args.dataBase64, "base64");
      if (bytes.length !== entry.bytes) {
        throw new Error(`高容貌资产字节数不符：${args.assetId} 收到 ${bytes.length}，清单 ${entry.bytes}`);
      }
      const digest = await crypto.subtle.digest("SHA-256", bytes);
      const sha = [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
      if (sha !== entry.sha256) throw new Error(`高容貌资产 sha256 不符：${args.assetId}`);
      const row = await storeImageAsset(ctx, {
        assetId: entry.key,
        source: entry.source,
        mime: entry.mime,
        previewBase64: args.dataBase64,
        width: entry.width,
        height: entry.height,
        prompt: entry.label ?? null,
        bumpVersion: false,
      });
      ctx.invalidateQueries();
      return { assetId: entry.key, status: "ready" as const, source: entry.source, version: row.version, bytes: bytes.length };
    },
  }),

  importOrdinaryAsset: defineAction({
    description:
      "导入一张普通人图池资产（Wave 30，792 张 ordinary_<f|m>_<band>_<slot> 透明立绘，每档每性别 36 张、18_22/23_29 档 72 张）：assetId 必须在 ordinaryManifest 清单内，字节数与 sha256 校验一致才落库；重复导入幂等、不涨 version。缺图时前端回退字母占位。",
    request: z.object({
      assetId: z.string().trim().min(1).max(120),
      dataBase64: z.string().min(1).max(2_000_000),
    }),
    response: z.object({
      assetId: z.string(),
      status: z.literal("ready"),
      source: z.literal("muse"),
      version: z.number(),
      bytes: z.number(),
    }),
    async handler(ctx, args): Promise<{
      assetId: string;
      status: "ready";
      source: "muse";
      version: number;
      bytes: number;
    }> {
      const entry = ORDINARY_ASSET_MANIFEST[args.assetId];
      if (!entry) throw new Error(`普通人资产不在清单内：${args.assetId}`);
      const bytes = Buffer.from(args.dataBase64, "base64");
      if (bytes.length !== entry.bytes) {
        throw new Error(`普通人资产字节数不符：${args.assetId} 收到 ${bytes.length}，清单 ${entry.bytes}`);
      }
      const digest = await crypto.subtle.digest("SHA-256", bytes);
      const sha = [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
      if (sha !== entry.sha256) throw new Error(`普通人资产 sha256 不符：${args.assetId}`);
      const row = await storeImageAsset(ctx, {
        assetId: entry.key,
        source: entry.source,
        mime: entry.mime,
        previewBase64: args.dataBase64,
        width: entry.width,
        height: entry.height,
        prompt: entry.label ?? null,
        bumpVersion: false,
      });
      ctx.invalidateQueries();
      return { assetId: entry.key, status: "ready" as const, source: entry.source, version: row.version, bytes: bytes.length };
    },
  }),

  requestSceneImage: defineAction({
    description:
      "请求生成场景专属图（只有玩家手点才调用）：已生成返回 ready；同场景已有 pending/claimed 请求返回 generating 不重复下单；否则入队 ai_requests（kind=image、purpose=scene_bg、1440×1440）等 Muse 钩子生图。",
    request: z.object({
      saveId: z.number().int().positive(),
      sceneId: z.string().trim().min(1).max(80),
    }),
    response: z.object({
      status: z.enum(["ready", "queued", "generating"]),
      assetId: z.string().optional(),
      requestId: z.number().optional(),
    }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const { player } = await loadSaveAndPlayer(ctx, args.saveId);
      const scene = SCENES[args.sceneId];
      if (!scene) throw new Error("场景不存在。");
      const assetId = sceneBgAssetId(args.sceneId);
      const row = await assetRowOf(ctx, assetId);
      if (row && row.status === "ready") return { status: "ready" as const, assetId };
      const idempotencyKey = sceneImageIdempotencyKey(args.sceneId);
      const [pending] = await db
        .select()
        .from(schema.aiRequests)
        .where(
          and(
            eq(schema.aiRequests.idempotencyKey, idempotencyKey),
            inArray(schema.aiRequests.status, ["pending", "claimed"]),
          ),
        )
        .orderBy(desc(schema.aiRequests.id))
        .limit(1);
      if (pending) return { status: "generating" as const, assetId, requestId: pending.id };
      const prompt = buildSceneImagePrompt(scene.id, scene.name, scene.type, player.gameMinute);
      const instructions = [
        "你是临江日常的场景生图工人。按下面 prompt 生成一张 1440×1440 的写实场景图，",
        "压缩为 JPEG 或 WebP（解码后不超过 1.2MB），再生成一张 360×360 缩略图。",
        "只输出 JSON（不要 markdown 代码块）：",
        '{"previewBase64":"<1440×1440 JPEG/WebP base64>","thumbBase64":"<360×360 base64>","mime":"image/jpeg","width":1440,"height":1440}',
        "画面要求：写实纪实照片质感；不要人物正脸；不要任何文字、招牌字样、界面元素、水印或边框。",
        `prompt：${prompt}`,
      ].join("\n");
      const [inserted] = await db
        .insert(schema.aiRequests)
        .values({
          kind: "image",
          saveId: args.saveId,
          payload: JSON.stringify({
            purpose: "scene_bg",
            assetType: "scene_bg",
            targetId: `scene:${args.sceneId}`,
            assetId,
            sceneId: args.sceneId,
            sceneName: scene.name,
            size: { width: 1440, height: 1440 },
            prompt,
            instructions,
          }),
          status: "pending",
          idempotencyKey,
        })
        .returning({ id: schema.aiRequests.id });
      ctx.invalidateQueries();
      return { status: "queued" as const, assetId, requestId: inserted?.id };
    },
  }),

  getSceneImage: defineAction({
    description:
      "查询场景专属图状态：ready 返回 URL 与 version（客户端缓存 scene_bg:<sceneId>@v<version>）；生成中 generating；上次失败 failed（可重试）；从未请求 missing（继续用模板底图）。",
    request: z.object({
      saveId: z.number().int().positive(),
      sceneId: z.string().trim().min(1).max(80),
    }),
    response: z.object({
      status: z.enum(["ready", "generating", "missing", "failed"]),
      assetId: z.string(),
      url: z.string().optional(),
      version: z.number().optional(),
      error: z.string().optional(),
    }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      await loadSaveAndPlayer(ctx, args.saveId);
      if (!SCENES[args.sceneId]) throw new Error("场景不存在。");
      const assetId = sceneBgAssetId(args.sceneId);
      const row = await assetRowOf(ctx, assetId);
      if (row && row.status === "ready") {
        const url = await assetUrlOf(ctx, row);
        if (url) return { status: "ready" as const, assetId, url, version: row.version };
      }
      const [latest] = await db
        .select()
        .from(schema.aiRequests)
        .where(eq(schema.aiRequests.idempotencyKey, sceneImageIdempotencyKey(args.sceneId)))
        .orderBy(desc(schema.aiRequests.id))
        .limit(1);
      if (!latest) return { status: "missing" as const, assetId };
      if (latest.status === "pending" || latest.status === "claimed") {
        return { status: "generating" as const, assetId };
      }
      if (latest.status === "failed") {
        return { status: "failed" as const, assetId, error: latest.error ?? "生图失败，可重试" };
      }
      return { status: "missing" as const, assetId };
    },
  }),

  // -----------------------------------------------------------------------
  // Wave 5 微聊 / 通知
  // -----------------------------------------------------------------------

  getChatList: defineAction({
    description: "微聊会话列表：已加联系方式（flags.contact_added）的 NPC，含头像 id、最后一句与未读数。",
    request: z.object({ saveId: z.number().int().positive() }),
    response: z.object({
      chats: z.array(
        z.object({
          npcId: z.string(),
          name: z.string(),
          title: z.string(),
          avatarId: z.string(),
          spriteId: z.string(),
          bgId: z.string(),
          lastText: z.string(),
          lastMinuteText: z.string(),
          unread: z.number(),
        }),
      ),
    }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const { save } = await loadSaveAndPlayer(ctx, args.saveId);
      const rows = await db.select().from(schema.npcStates).where(eq(schema.npcStates.saveId, args.saveId));
      const contacts = rows.filter(
        (r) => parseJson<Record<string, unknown>>(r.flags, {}).contact_added === true,
      );
      const chats = [];
      for (const row of contacts) {
        const flags = parseJson<Record<string, unknown>>(row.flags, {});
        const profile = generateNpcProfile(save.seed, row.npcId, guessDistrictId(row.npcId, flags));
        const msgs = await chatRowsOf(ctx, args.saveId, row.npcId);
        const last = msgs[msgs.length - 1];
        const lastReadId = typeof flags.chat_last_read_id === "number" ? flags.chat_last_read_id : 0;
        chats.push({
          npcId: row.npcId,
          name: profile.name,
          title: profile.title,
          avatarId: avatarIdOf(save.seed, row.npcId, profile.gender, profile.age, profile.appearanceScore),
          spriteId: spriteIdOf(save.seed, row.npcId, profile.gender, profile.age, profile.appearanceScore),
          bgId: bgIdOf(save.seed, row.npcId),
          lastText: last ? last.text : "已加微信，还没聊过",
          lastMinuteText: last ? formatDayTime(chatMinuteOf(last)) : "",
          unread: msgs.filter((m) => m.role === "npc" && m.id > lastReadId).length,
          _sort: last ? last.id : 0,
        });
      }
      chats.sort((a, b) => b._sort - a._sort);
      return { chats: chats.map(({ _sort, ...rest }) => rest) };
    },
  }),

  getChatMessages: defineAction({
    description: "微聊对话记录（按时间升序）；打开即标记已读。",
    request: z.object({ saveId: z.number().int().positive(), npcId: z.string().trim().min(1).max(80) }),
    response: z.object({
      // Wave 20 只增：对话 NPC 的立绘/头像（galgame 说话人立绘）
      npc: z.object({
        npcId: z.string(),
        name: z.string(),
        avatarId: z.string(),
        spriteId: z.string(),
      }),
      messages: z.array(
        z.object({
          id: z.number(),
          role: z.enum(["player", "npc"]),
          text: z.string(),
          minute: z.number(),
          timeText: z.string(),
          // Wave 20 只增：npc 消息的说话人立绘 id（player 消息为空串）
          spriteId: z.string(),
        }),
      ),
    }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const { save } = await loadSaveAndPlayer(ctx, args.saveId);
      const msgs = await chatRowsOf(ctx, args.saveId, args.npcId);
      const lastNpc = [...msgs].reverse().find((m) => m.role === "npc");
      if (lastNpc) {
        const [stateRow] = await db
          .select()
          .from(schema.npcStates)
          .where(and(eq(schema.npcStates.saveId, args.saveId), eq(schema.npcStates.npcId, args.npcId)))
          .limit(1);
        if (stateRow) {
          const flags = parseJson<Record<string, unknown>>(stateRow.flags, {});
          if (flags.chat_last_read_id !== lastNpc.id) {
            flags.chat_last_read_id = lastNpc.id;
            await db
              .update(schema.npcStates)
              .set({ flags: JSON.stringify(flags), updatedAt: nowMs() })
              .where(eq(schema.npcStates.id, stateRow.id));
          }
        }
      }
      const [npcStateRow] = await db
        .select()
        .from(schema.npcStates)
        .where(and(eq(schema.npcStates.saveId, args.saveId), eq(schema.npcStates.npcId, args.npcId)))
        .limit(1);
      const npcFlags = parseJson<Record<string, unknown>>(npcStateRow?.flags, {});
      const npcProfile = generateNpcProfile(save.seed, args.npcId, guessDistrictId(args.npcId, npcFlags));
      const npcSpriteId = spriteIdOf(save.seed, args.npcId, npcProfile.gender, npcProfile.age, npcProfile.appearanceScore);
      return {
        npc: {
          npcId: args.npcId,
          name: npcProfile.name,
          avatarId: avatarIdOf(save.seed, args.npcId, npcProfile.gender, npcProfile.age, npcProfile.appearanceScore),
          spriteId: npcSpriteId,
          bgId: bgIdOf(save.seed, args.npcId),
        },
        messages: msgs.slice(-100).map((m) => ({
          ...chatMessageView(m),
          spriteId: m.role === "npc" ? npcSpriteId : "",
        })),
      };
    },
  }),

  sendChatMessage: defineAction({
    description:
      "发一条微聊：须已加联系方式；服务端组装短版简报（角色卡/关系/轨迹语境/记忆）并入队 AI 回复（kind=narration、purpose=chat_reply、≤200 字、45 秒超时模板兜底）；自有 API 可用 claimAiJob(requestId) 直连优先，Muse 队列兜底。Wave50：微聊记记忆（回合完成写 npc_memories、简报分层可见）、不记好感（好感/信任不变，ops 提议丢弃）。",
    request: z.object({
      saveId: z.number().int().positive(),
      npcId: z.string().trim().min(1).max(80),
      text: z.string().trim().min(1).max(CHAT_PLAYER_TEXT_MAX),
    }),
    response: z.object({ messageId: z.number(), requestId: z.number() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const { save, player } = await loadSaveAndPlayer(ctx, args.saveId);
      const [stateRow] = await db
        .select()
        .from(schema.npcStates)
        .where(and(eq(schema.npcStates.saveId, args.saveId), eq(schema.npcStates.npcId, args.npcId)))
        .limit(1);
      const flags = parseJson<Record<string, unknown>>(stateRow?.flags, {});
      if (flags.contact_added !== true) {
        throw new Error("还没加联系方式。先当面聊聊、加个微信，再来微聊吧。");
      }
      const profile = generateNpcProfile(save.seed, args.npcId, guessDistrictId(args.npcId, flags));
      const history = await chatRowsOf(ctx, args.saveId, args.npcId);
      const [msgRow] = await db
        .insert(schema.messages)
        .values({
          saveId: args.saveId,
          npcId: args.npcId,
          channel: "chat",
          role: "player",
          text: args.text,
          round: history.length + 1,
          effectsJson: JSON.stringify({ minute: player.gameMinute }),
        })
        .returning();
      if (!msgRow) throw new Error("发送失败，请重试。");

      const memoryRows = await db
        .select()
        .from(schema.npcMemories)
        .where(and(eq(schema.npcMemories.saveId, args.saveId), eq(schema.npcMemories.npcId, args.npcId)))
        .orderBy(desc(schema.npcMemories.minute), desc(schema.npcMemories.id))
        .limit(5);
      const memorySummary = memoryRows.map((r) => r.text).join("；");
      const recent = history.slice(-8).map((m) => ({
        role: (m.role === "player" ? "player" : "npc") as "player" | "npc",
        text: m.text,
      }));
      // Wave47 微聊短版简报：与面对面共用组装器（角色卡+关系+轨迹语境+记忆）
      const chatDef = npcDefOf(args.npcId);
      const chatCard = chatDef
        ? characterCardOf(chatDef)
        : fallbackCardOf({ id: profile.id, name: profile.name, age: profile.age, gender: profile.gender, title: profile.title, tags: profile.tags });
      const instructions = buildChatBrief({
        card: chatCard,
        relation: {
          affection: stateRow?.affection ?? 0,
          trust: stateRow?.trust ?? 0,
          familiarity: stateRow?.familiarity ?? 0,
          contactAdded: true,
          giftedToday: flags.lastGiftDay === dayIndex(player.gameMinute),
          lastTalkDay: stateRow?.lastTalkDay ?? null,
        },
        absMinute: player.gameMinute,
        trajectory: trajectoryContextOf(chatDef, player.gameMinute),
        longMemories: memoryRows.map((r) => r.text),
        history: recent,
        playerName: player.name,
        playerText: args.text,
        maxReplyChars: CHAT_REPLY_MAX_CHARS,
      });
      const payload = {
        purpose: "chat_reply",
        saveId: args.saveId,
        npcId: args.npcId,
        messageId: msgRow.id,
        minute: player.gameMinute,
        npc: {
          npcId: profile.id,
          name: profile.name,
          title: profile.title,
          age: profile.age,
          gender: profile.gender,
          tags: profile.tags,
          minor: profile.age < 18,
        },
        relationship: {
          affection: stateRow?.affection ?? 0,
          trust: stateRow?.trust ?? 0,
          familiarity: stateRow?.familiarity ?? 0,
          contactAdded: true,
        },
        memorySummary,
        history: recent,
        playerText: args.text,
        card: chatCard,
        trajectory: trajectoryContextOf(chatDef, player.gameMinute),
        limits: { maxChars: CHAT_REPLY_MAX_CHARS, timeoutSec: CHAT_REPLY_TIMEOUT_SEC },
        instructions,
      };
      const [reqRow] = await db
        .insert(schema.aiRequests)
        .values({
          kind: "narration",
          saveId: args.saveId,
          payload: JSON.stringify(payload),
          status: "pending",
          idempotencyKey: `chat:${args.saveId}:${msgRow.id}`,
        })
        .returning();
      if (!reqRow) throw new Error("发送失败，请重试。");
      ctx.invalidateQueries();
      return { messageId: msgRow.id, requestId: reqRow.id };
    },
  }),

  getChatReply: defineAction({
    description: "轮询微聊回复：pending=对方正在输入；ready=AI 回复；template=超时/失败模板句（已落库）。",
    request: z.object({
      saveId: z.number().int().positive(),
      npcId: z.string().trim().min(1).max(80),
      messageId: z.number().int().positive(),
    }),
    response: z.object({
      status: z.enum(["pending", "ready", "template"]),
      reply: z.string().optional(),
    }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const { save, player } = await loadSaveAndPlayer(ctx, args.saveId);
      const rows = await chatRowsOf(ctx, args.saveId, args.npcId);
      const existing = chatReplyRowOf(rows, args.messageId);
      if (existing) {
        const eff = parseJson<Record<string, unknown>>(existing.effectsJson, {});
        return { status: eff.source === "template" ? ("template" as const) : ("ready" as const), reply: existing.text };
      }
      const playerMsg = rows.find((m) => m.id === args.messageId && m.role === "player");
      if (!playerMsg) throw new Error("找不到这条消息。");
      const [req] = await db
        .select()
        .from(schema.aiRequests)
        .where(eq(schema.aiRequests.idempotencyKey, `chat:${args.saveId}:${args.messageId}`))
        .limit(1);
      const timedOut = !req || nowMs() - req.createdAt > CHAT_REPLY_TIMEOUT_SEC * 1000;
      if (req?.status === "failed" || timedOut) {
        const row = await insertTemplateChatReply(ctx, save, player, args.npcId, args.messageId, playerMsg.text);
        ctx.invalidateQueries();
        return { status: "template" as const, reply: row.text };
      }
      return { status: "pending" as const };
    },
  }),

  getNotifications: defineAction({
    description: "通知列表：未读总数 + 最近 20 条（账单/贷款/治安/系统）。",
    request: z.object({ saveId: z.number().int().positive() }),
    response: z.object({
      unread: z.number(),
      items: z.array(
        z.object({
          id: z.number(),
          kind: z.string(),
          text: z.string(),
          target: z.string().nullable(),
          read: z.boolean(),
          createdAt: z.number(),
        }),
      ),
    }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      await loadSaveAndPlayer(ctx, args.saveId);
      const rows = await db
        .select()
        .from(schema.notifications)
        .where(eq(schema.notifications.saveId, args.saveId))
        .orderBy(desc(schema.notifications.id));
      return {
        unread: rows.filter((r) => r.read === 0).length,
        items: rows.slice(0, 20).map((r) => ({
          id: r.id,
          kind: r.kind,
          text: r.text,
          target: r.target,
          read: r.read !== 0,
          createdAt: r.createdAt,
        })),
      };
    },
  }),

  markNotificationsRead: defineAction({
    description: "标记通知已读：传 ids 只标这些，不传标全部未读。",
    request: z.object({
      saveId: z.number().int().positive(),
      ids: z.array(z.number().int().positive()).max(100).optional(),
    }),
    response: z.object({ ok: z.literal(true) }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      await loadSaveAndPlayer(ctx, args.saveId);
      if (args.ids && args.ids.length > 0) {
        await db
          .update(schema.notifications)
          .set({ read: 1 })
          .where(and(eq(schema.notifications.saveId, args.saveId), inArray(schema.notifications.id, args.ids)));
      } else {
        await db
          .update(schema.notifications)
          .set({ read: 1 })
          .where(and(eq(schema.notifications.saveId, args.saveId), eq(schema.notifications.read, 0)));
      }
      ctx.invalidateQueries();
      return { ok: true as const };
    },
  }),

  // -----------------------------------------------------------------------
  // 设置与存档管理（Wave 7）：成人模式开关 / 删档 / 导出摘要
  // -----------------------------------------------------------------------

  updateSettings: defineAction({
    description: "更新存档设置：adultMode 写 saves.adult_mode（客户端据此隐藏/限制成人向入口；服务端未成年硬限制不变）。",
    request: z.object({
      saveId: z.number().int().positive(),
      adultMode: z.boolean().optional(),
      /** Wave48 测试剧情开关（默认关；正式重点剧情内容后置） */
      plotTestEnabled: z.boolean().optional(),
    }),
    response: z.object({
      saveId: z.number(),
      settings: z.object({ adultMode: z.boolean(), plotTestEnabled: z.boolean() }),
    }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const { save, player } = await loadSaveAndPlayer(ctx, args.saveId);
      let adultMode = save.adultMode === 1;
      let plotTestEnabled = plotTestEnabledOf(player);
      if (args.plotTestEnabled !== undefined) {
        plotTestEnabled = args.plotTestEnabled;
        const db = ctx.db<typeof schema>();
        const flags = parseJson<Record<string, unknown>>(player.flags, {});
        flags.plotTestEnabled = plotTestEnabled;
        await db.update(schema.players)
          .set({ flags: JSON.stringify(flags) })
          .where(eq(schema.players.id, player.id));
        ctx.invalidateQueries();
      }
      if (args.adultMode !== undefined) {
        adultMode = args.adultMode;
        await db
          .update(schema.saves)
          .set({ adultMode: adultMode ? 1 : 0, updatedAt: nowMs() })
          .where(eq(schema.saves.id, args.saveId));
        ctx.invalidateQueries();
      }
      return { saveId: args.saveId, settings: { adultMode, plotTestEnabled } };
    },
  }),

  deleteSave: defineAction({
    description: "删除一个存档及其全部关联行（19 表逐表核查：assets 全局资产不删，story_turns 经会话关联清理）。不可恢复，客户端须二次确认。",
    request: z.object({ saveId: z.number().int().positive() }),
    response: z.object({
      ok: z.literal(true),
      saveId: z.number(),
      slot: z.number(),
      deletedCounts: z.record(z.string(), z.number()),
    }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const [save] = await db.select().from(schema.saves).where(eq(schema.saves.id, args.saveId)).limit(1);
      if (!save) throw new Error("存档不存在。");
      const deletedCounts: Record<string, number> = {};
      const countOf = async (rows: Array<{ id: unknown }>) => rows.length;
      // story_turns 无 save_id：先按本存档会话 id 清理，再删会话
      const sessionRows = await db
        .select({ id: schema.storySessions.id })
        .from(schema.storySessions)
        .where(eq(schema.storySessions.saveId, args.saveId));
      const sessionIds = sessionRows.map((r) => r.id);
      if (sessionIds.length > 0) {
        const turnRows = await db
          .select({ id: schema.storyTurns.id })
          .from(schema.storyTurns)
          .where(inArray(schema.storyTurns.sessionId, sessionIds));
        deletedCounts.story_turns = await countOf(turnRows);
        await db.delete(schema.storyTurns).where(inArray(schema.storyTurns.sessionId, sessionIds));
      } else {
        deletedCounts.story_turns = 0;
      }
      // 带 save_id 的关联表（顺序与 engine/settings.ts SAVE_SCOPED_TABLES 一致）
      const scoped = [
        ["ai_effect_ledger", schema.aiEffectLedger],
        ["npc_memories", schema.npcMemories],
        ["notifications", schema.notifications],
        ["event_log", schema.eventLog],
        ["bills", schema.bills],
        ["loans", schema.loans],
        ["vehicles", schema.vehicles],
        ["player_schedule", schema.playerSchedule],
        ["inventory", schema.inventory],
        ["messages", schema.messages],
        ["scene_states", schema.sceneStates],
        ["npc_states", schema.npcStates],
        ["ai_requests", schema.aiRequests],
        ["story_sessions", schema.storySessions],
        ["players", schema.players],
      ] as const;
      for (const [tableName, table] of scoped) {
        const rows = await db.select({ id: table.id }).from(table).where(eq(table.saveId, args.saveId));
        deletedCounts[tableName] = rows.length;
        await db.delete(table).where(eq(table.saveId, args.saveId));
      }
      await db.delete(schema.saves).where(eq(schema.saves.id, args.saveId));
      deletedCounts.saves = 1;
      ctx.invalidateQueries();
      return { ok: true as const, saveId: args.saveId, slot: save.slot, deletedCounts };
    },
  }),

  exportSave: defineAction({
    description: "导出存档 JSON 摘要（玩家/进度/钱包计数，不导出全量 NPC 与回合原文）。",
    request: z.object({ saveId: z.number().int().positive() }),
    response: z.object({
      filename: z.string(),
      summary: z.object({
        format: z.string(),
        version: z.number(),
        exportedAt: z.number(),
        save: z.object({
          saveId: z.number(),
          slot: z.number(),
          name: z.string(),
          seed: z.string(),
          adultMode: z.boolean(),
          createdAt: z.number(),
          updatedAt: z.number(),
        }),
        player: z.object({
          name: z.string(),
          gender: z.string(),
          age: z.number(),
          money: z.number(),
          energy: z.number(),
          satiety: z.number(),
          mood: z.number(),
          health: z.number(),
          reputation: z.number(),
        }),
        progress: z.object({
          gameMinute: z.number(),
          timeText: z.string(),
          currentSceneId: z.string(),
          currentSceneName: z.string(),
          homeSceneName: z.string(),
          metNpcCount: z.number(),
          contactCount: z.number(),
          visitedSceneCount: z.number(),
        }),
        wallet: z.object({
          money: z.number(),
          unpaidBillCount: z.number(),
          unpaidBillAmount: z.number(),
          activeLoanCount: z.number(),
          loanRemaining: z.number(),
          vehicleCount: z.number(),
          inventoryKinds: z.number(),
        }),
      }),
    }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const { save, player } = await loadSaveAndPlayer(ctx, args.saveId);
      const npcRows = await db.select().from(schema.npcStates).where(eq(schema.npcStates.saveId, args.saveId));
      const metRows = npcRows.filter((r) => r.met === 1);
      const contactCount = metRows.filter(
        (r) => parseJson<Record<string, unknown>>(r.flags, {}).contact_added === true,
      ).length;
      const visitedRows = await db
        .select({ id: schema.sceneStates.id })
        .from(schema.sceneStates)
        .where(and(eq(schema.sceneStates.saveId, args.saveId), eq(schema.sceneStates.visited, 1)));
      const billRows = await db.select().from(schema.bills).where(eq(schema.bills.saveId, args.saveId));
      const unpaid = billRows.filter((b) => b.status !== "paid");
      const loanRows = await db.select().from(schema.loans).where(eq(schema.loans.saveId, args.saveId));
      const activeLoans = loanRows.filter((l) => l.status === "active");
      const vehicleRows = await db
        .select({ id: schema.vehicles.id })
        .from(schema.vehicles)
        .where(eq(schema.vehicles.saveId, args.saveId));
      const invRows = await db
        .select({ id: schema.inventory.id })
        .from(schema.inventory)
        .where(eq(schema.inventory.saveId, args.saveId));
      const summary = buildExportSummary(
        {
          saveId: save.id,
          slot: save.slot,
          saveName: save.name,
          seed: save.seed,
          adultMode: save.adultMode === 1,
          createdAt: save.createdAt,
          updatedAt: save.updatedAt,
          playerName: player.name,
          gender: player.gender,
          age: player.age,
          money: player.money,
          energy: player.energy,
          satiety: player.satiety,
          mood: player.mood,
          health: player.health,
          reputation: player.reputation,
          gameMinute: player.gameMinute,
          timeText: formatDayTime(player.gameMinute),
          currentSceneId: player.currentSceneId,
          currentSceneName: sceneName(player.currentSceneId),
          homeSceneName: player.homeSceneId ? sceneName(player.homeSceneId) : "暂无住所",
          metNpcCount: metRows.length,
          contactCount,
          visitedSceneCount: visitedRows.length,
          vehicleCount: vehicleRows.length,
          unpaidBillCount: unpaid.length,
          unpaidBillAmount: unpaid.reduce((sum, b) => sum + b.amount, 0),
          activeLoanCount: activeLoans.length,
          loanRemaining: activeLoans.reduce((sum, l) => sum + l.remaining, 0),
          inventoryKinds: invRows.length,
        },
        nowMs(),
      );
      return { filename: `linjiang-save-slot${save.slot}.json`, summary };
    },
  }),

  // -----------------------------------------------------------------------
  // Wave 14 收入日结·技能树·求职·创业（职业库 36 技能/352 职业）
  // -----------------------------------------------------------------------

  getSkills: defineAction({
    description:
      "技能树总览：36 条技能的等级/当前级进度 exp/本级所需 expNext（满级 0）/称号/下一称号/职业数，附当前全职与创业状态。旧档无 flags.skills 时默认全 1 级。",
    request: z.object({ saveId: z.number().int().positive() }),
    response: z.object({
      skills: z.array(
        z.object({
          id: z.string(),
          name: z.string(),
          icon: z.string(),
          stat: z.string(),
          level: z.number(),
          exp: z.number(),
          expNext: z.number(),
          title: z.string(),
          nextTitle: z.string().nullable(),
          professionCount: z.number(),
        }),
      ),
      employment: employmentShape.nullable(),
      business: businessShape.nullable(),
    }),
    async handler(ctx, args) {
      const wc = await loadWorkContext(ctx, args.saveId);
      return {
        skills: SKILLS.map((skill) => {
          const st = wc.skills[skill.id]!;
          return {
            id: skill.id,
            name: skill.name,
            icon: skill.icon,
            stat: skill.stat,
            level: st.level,
            exp: st.exp,
            expNext: expSpanOf(st.level),
            title: skillTitleOf(skill.id, st.level),
            nextTitle: st.level >= 10 ? null : skillTitleOf(skill.id, st.level + 1),
            professionCount: professionsBySkill(skill.id).length,
          };
        }),
        employment: employmentView(wc.employment, wc.skills),
        business: businessView(wc.business, wc.skills),
      };
    },
  }),

  getEmployment: defineAction({
    description: "当前全职状态 + 现在能否上岗（在工作场景、今天未上过、精力饱食够）与提示。",
    request: z.object({ saveId: z.number().int().positive() }),
    response: z.object({
      employment: employmentShape.nullable(),
      canShift: z.boolean(),
      shiftHint: z.string(),
    }),
    async handler(ctx, args) {
      const wc = await loadWorkContext(ctx, args.saveId);
      const emp = wc.employment;
      if (!emp) return { employment: null, canShift: false, shiftHint: "还没有全职工作，去公司问岗、中介或 Boss 直聘找一份。" };
      const sceneName = SCENES[emp.sceneId]?.name ?? emp.sceneId;
      let canShift = true;
      let shiftHint = `在${sceneName}上岗，班次 8 小时，下班日结到账。`;
      if (wc.player.currentSceneId !== emp.sceneId) {
        canShift = false;
        shiftHint = `工作地点在${sceneName}，先过去再上岗。`;
      } else if (emp.lastWorkDay === wc.day) {
        canShift = false;
        shiftHint = "今天已经上过班了，明天再来。";
      } else if (wc.player.energy < 25 || wc.player.satiety < 15) {
        canShift = false;
        shiftHint = "精力或饱食太低，先吃饭休息再上岗。";
      } else if (!isWorkDay(wc.day)) {
        shiftHint = "今天是休息日，也可以自愿加班上岗（日结照发）。";
      }
      return { employment: employmentView(emp, wc.skills), canShift, shiftHint };
    },
  }),

  getJobBoard: defineAction({
    description:
      "当前场景可问的岗位（每日种子刷新 6 个）：站在公司/店铺/医院等工作场景挨个问；住宅、公园等无岗位场景 canAsk=false。eligible 为技能是否达标。",
    request: z.object({ saveId: z.number().int().positive() }),
    response: z.object({
      sceneId: z.string(),
      sceneName: z.string(),
      canAsk: z.boolean(),
      message: z.string(),
      jobs: z.array(jobShape),
    }),
    async handler(ctx, args) {
      const wc = await loadWorkContext(ctx, args.saveId);
      const scene = SCENES[wc.player.currentSceneId];
      if (!scene) {
        return { sceneId: wc.player.currentSceneId, sceneName: wc.player.currentSceneId, canAsk: false, message: "这里问不到工作。", jobs: [] };
      }
      const listings = sceneJobsForDay(wc.save.seed, wc.day, scene.id, scene.type, scene.districtId);
      const jobs = listings
        .map((l) => {
          const prof = professionOf(l.professionId);
          return prof ? jobView(wc, prof, { id: l.id, sceneId: scene.id, districtId: scene.districtId, channel: "scene", fee: 0 }) : null;
        })
        .filter((j): j is JobViewOut => j !== null);
      const canAsk = jobs.length > 0;
      return {
        sceneId: scene.id,
        sceneName: scene.name,
        canAsk,
        message: canAsk
          ? `${scene.name}今天在招这些岗位，点一个去问问（面试看技能门槛+魅力）。`
          : `${scene.name}没有在招的岗位，去公司、店铺、医院、写字楼等工作场所问问，或看中介/Boss直聘。`,
        jobs,
      };
    },
  }),

  askForJob: defineAction({
    description:
      "挨个公司问岗/应聘：professionId 不传则问当前场景第一个岗位。岗位须在当前场景今日招聘单、中介单（已解锁）或 Boss 单内，或与当前场景类型匹配。技能达标为硬门槛，面试成功率看魅力/五维/声誉/案底；同日同岗位掷骰恒定。未满 18 岁不能入职全职（16–17 岁只能兼职）。",
    request: z.object({
      saveId: z.number().int().positive(),
      professionId: z.string().trim().min(1).max(80).optional(),
    }),
    response: z.object({
      hired: z.boolean(),
      message: z.string(),
      interviewChance: z.number(),
      roll: z.number(),
      employment: employmentShape.nullable(),
      notifications: z.array(z.string()),
    }),
    async handler(ctx, args) {
      const wc = await loadWorkContext(ctx, args.saveId);
      const fail = (message: string, chance = 0, roll = 0) => ({
        hired: false,
        message,
        interviewChance: chance,
        roll,
        employment: employmentView(wc.employment, wc.skills),
        notifications: [] as string[],
      });
      if (wc.player.age < 16) return fail("未满 16 岁不能工作，先好好上学。");
      if (wc.player.age < 18) return fail("16–17 岁只能做兼职（startShift parttime），全职要等成年。");
      if (wc.employment) return fail("已经有全职工作了，先辞职（resignJob）再应聘新的。");
      if (wc.business) return fail("正在创业经营，先关店（closeBusiness）再找全职。");
      const scene = SCENES[wc.player.currentSceneId];
      const sceneListings = scene
        ? sceneJobsForDay(wc.save.seed, wc.day, scene.id, scene.type, scene.districtId)
        : [];
      let prof: ProfessionDef | null = args.professionId ? professionOf(args.professionId) : null;
      if (!prof && !args.professionId && sceneListings.length > 0) {
        prof = professionOf(sceneListings[0]!.professionId);
      }
      if (!prof) return fail("没有这个岗位。");
      // 渠道与工作落点：场景单 > 中介单（已解锁）> Boss 单 > 场景类型匹配直问
      let channel = "";
      let spot: { sceneId: string; districtId: string ;} | null = null;
      if (scene && sceneListings.some((l) => l.professionId === prof!.id)) {
        channel = "scene";
        spot = { sceneId: scene.id, districtId: scene.districtId };
      } else {
        const agencyUnlocked =
          (scene && isAgencyScene(scene.type)) || wc.flags.agencyPaidDay === wc.day;
        const agencyJob = agencyUnlocked ? agencyJobViews(wc).find((j) => j.professionId === prof!.id) : undefined;
        const bossJob = bossJobViews(wc).find((j) => j.professionId === prof!.id);
        if (agencyJob) {
          channel = "agency";
          spot = { sceneId: agencyJob.sceneId, districtId: agencyJob.districtId };
        } else if (bossJob) {
          channel = "boss";
          spot = { sceneId: bossJob.sceneId, districtId: bossJob.districtId };
        } else if (scene && professionMatchesSceneType(prof, scene.type)) {
          channel = "scene";
          spot = { sceneId: scene.id, districtId: scene.districtId };
        }
      }
      if (!spot) {
        return fail(`这里没有「${prof.name}」的岗位，去对应的工作场所问，或从中介/Boss直聘单里投递。`);
      }
      const result = runInterview(wc, prof, channel);
      if (!result.hired) return fail(result.message, result.chance, result.roll);
      wc.employment = {
        professionId: prof.id,
        sceneId: spot.sceneId,
        districtId: spot.districtId,
        channel,
        hiredDay: wc.day,
        absentStreak: 0,
        lastWorkDay: -1,
        shiftsDone: 0,
      };
      await saveWorkFlags(ctx, wc);
      const text = `入职${SCENES[spot.sceneId]?.name ?? spot.sceneId}的${prof.name}，周一至周五上岗，日结 ¥${prof.dailyPay[0]}–${prof.dailyPay[1]}。`;
      await notify(ctx, args.saveId, "work", text, "work");
      const db = ctx.db<typeof schema>();
      await db.insert(schema.eventLog).values({
        saveId: args.saveId,
        gameMinute: wc.player.gameMinute,
        type: "work_hired",
        text,
        dataJson: JSON.stringify({ professionId: prof.id, channel, sceneId: spot.sceneId }),
      });
      ctx.invalidateQueries();
      return {
        hired: true,
        message: result.message,
        interviewChance: result.chance,
        roll: result.roll,
        employment: employmentView(wc.employment, wc.skills),
        notifications: [text],
      };
    },
  }),

  getAgencyJobs: defineAction({
    description:
      "中介看单：站在中介类场景（写字楼/商业街/小区商铺/物业中心）免费看当日 8 单；不在中介场景时 pay=true 付 ¥80 解锁当日单（扣现金）。不付费且不在中介场景返回空单。",
    request: z.object({
      saveId: z.number().int().positive(),
      pay: z.boolean().optional(),
    }),
    response: z.object({
      fee: z.number(),
      paid: z.boolean(),
      message: z.string(),
      jobs: z.array(jobShape),
      money: z.number(),
    }),
    async handler(ctx, args) {
      const wc = await loadWorkContext(ctx, args.saveId);
      const scene = SCENES[wc.player.currentSceneId];
      const atAgency = scene ? isAgencyScene(scene.type) : false;
      let paid = wc.flags.agencyPaidDay === wc.day;
      let money = wc.player.money;
      if (!atAgency && !paid && args.pay) {
        if (money < AGENCY_FEE) throw new Error(`现金不够付中介费 ¥${AGENCY_FEE}。`);
        money -= AGENCY_FEE;
        paid = true;
        wc.flags.agencyPaidDay = wc.day;
        const db = ctx.db<typeof schema>();
        await db.update(schema.players).set({ money }).where(eq(schema.players.id, wc.player.id));
        await saveWorkFlags(ctx, wc);
        await db.insert(schema.eventLog).values({
          saveId: args.saveId,
          gameMinute: wc.player.gameMinute,
          type: "agency_fee",
          text: `付中介费 ¥${AGENCY_FEE} 看当日岗位单`,
          dataJson: JSON.stringify({ fee: AGENCY_FEE, delta: -AGENCY_FEE }),
        });
        ctx.invalidateQueries();
      }
      const unlocked = atAgency || paid;
      return {
        fee: AGENCY_FEE,
        paid,
        message: atAgency
          ? "中介把今天的单子推给你看（免费），看中哪个直接应聘。"
          : paid
            ? "已付费解锁今天的中介单，看中哪个直接应聘。"
            : `不在中介门店，付 ¥${AGENCY_FEE} 可解锁今天的中介单，或去写字楼/商业街的中介门店免费看。`,
        jobs: unlocked
          ? agencyJobViews(wc).map((j) => ({ ...j, fee: atAgency ? 0 : AGENCY_FEE }))
          : [],
        money,
      };
    },
  }),

  getBossJobs: defineAction({
    description: "Boss 直聘当日岗位：每日种子刷新 10 个（tier 1–5 各 2 个），投递走 applyBossJob。",
    request: z.object({ saveId: z.number().int().positive() }),
    response: z.object({ day: z.number(), jobs: z.array(jobShape) }),
    async handler(ctx, args) {
      const wc = await loadWorkContext(ctx, args.saveId);
      return { day: wc.day, jobs: bossJobViews(wc) };
    },
  }),

  applyBossJob: defineAction({
    description:
      "Boss 直聘投递：按 jobId 面试判定；没过但接近时可能收到面试邀约（invited=true，次日投递同岗位 +15 成功率，跨天通知提醒）。",
    request: z.object({
      saveId: z.number().int().positive(),
      jobId: z.string().trim().min(1).max(120),
    }),
    response: z.object({
      hired: z.boolean(),
      invited: z.boolean(),
      message: z.string(),
      employment: employmentShape.nullable(),
      notifications: z.array(z.string()),
    }),
    async handler(ctx, args) {
      const wc = await loadWorkContext(ctx, args.saveId);
      const fail = (message: string, invited = false) => ({
        hired: false,
        invited,
        message,
        employment: employmentView(wc.employment, wc.skills),
        notifications: [] as string[],
      });
      if (wc.player.age < 18) return fail("未满 18 岁不能入职全职，16–17 岁先做兼职。");
      if (wc.employment) return fail("已经有全职工作了，先辞职再投递。");
      if (wc.business) return fail("正在创业经营，先关店再找全职。");
      const job = bossJobViews(wc).find((j) => j.id === args.jobId);
      if (!job) return fail("这个岗位今天已经下架了，刷新看看新的。");
      const prof = professionOf(job.professionId)!;
      const invite = wc.flags.bossInvite as { professionId?: string; day?: number ;} | undefined;
      const inviteBonus =
        invite && invite.professionId === prof.id && typeof invite.day === "number" && wc.day === invite.day + 1
          ? 15
          : 0;
      const result = runInterview(wc, prof, "boss", inviteBonus);
      if (!result.hired) {
        // 接近通过 → 面试邀约（次日加成）
        if (result.chance > 0 && result.roll <= result.chance + 25 && inviteBonus === 0) {
          wc.flags.bossInvite = { professionId: prof.id, day: wc.day };
          await saveWorkFlags(ctx, wc);
          const text = `${prof.name}的 HR 发来面试邀约：明天再投递，面试成功率 +15。`;
          await notify(ctx, args.saveId, "work", text, "boss");
          ctx.invalidateQueries();
          return { ...fail(`${result.message} 不过 HR 发来了面试邀约，明天投递有加成。`, true), notifications: [text] };
        }
        return fail(result.message);
      }
      if (inviteBonus > 0) delete wc.flags.bossInvite;
      wc.employment = {
        professionId: prof.id,
        sceneId: job.sceneId,
        districtId: job.districtId,
        channel: "boss",
        hiredDay: wc.day,
        absentStreak: 0,
        lastWorkDay: -1,
        shiftsDone: 0,
      };
      await saveWorkFlags(ctx, wc);
      const text = `Boss直聘入职${job.sceneName}的${prof.name}，周一至周五上岗，日结 ¥${prof.dailyPay[0]}–${prof.dailyPay[1]}。`;
      await notify(ctx, args.saveId, "work", text, "work");
      const db = ctx.db<typeof schema>();
      await db.insert(schema.eventLog).values({
        saveId: args.saveId,
        gameMinute: wc.player.gameMinute,
        type: "work_hired",
        text,
        dataJson: JSON.stringify({ professionId: prof.id, channel: "boss", sceneId: job.sceneId }),
      });
      ctx.invalidateQueries();
      return {
        hired: true,
        invited: false,
        message: result.message,
        employment: employmentView(wc.employment, wc.skills),
        notifications: [text],
      };
    },
  }),

  getFeedPosts: defineAction({
    description:
      "小红书信息流：每日种子刷新 12 帖（招工/招租/合租/生活）。招工帖 professionId 可走 askForJob 应聘；招租/合租帖 listingId 是真实房源，可 viewRental 看房、signLease 签约。",
    request: z.object({ saveId: z.number().int().positive() }),
    response: z.object({
      day: z.number(),
      posts: z.array(
        z.object({
          id: z.string(),
          kind: z.enum(["job", "rent", "roommate", "life"]),
          title: z.string(),
          text: z.string(),
          districtId: z.string(),
          sceneName: z.string(),
          professionId: z.string(),
          price: z.number(),
          author: z.string(),
          listingId: z.string(),
        }),
      ),
    }),
    async handler(ctx, args) {
      const wc = await loadWorkContext(ctx, args.saveId);
      return { day: wc.day, posts: feedPostsForDay(wc.save.seed, wc.day) };
    },
  }),

  startShift: defineAction({
    description:
      "上一个班次并日结：mode=employment 全职 8 小时（须在工作场景、每天一次）；parttime 兼职 4 小时（professionId 指定可兼职职业、须在匹配场景、每天一次，工资约全职 55%）；business 创业经营 6 小时（须在生意场景，营收跨天日结、班次本身不发工资，涨熟练度与口碑）。工资=dailyPay 区间浮动×技能加成（每级+3%封顶30%）×伤势效率×表现。未成年：<16 不可工作，16–17 仅兼职且时长工资减半。精力/饱食消耗按时间衰减×1.25。",
    request: z.object({
      saveId: z.number().int().positive(),
      mode: z.enum(["employment", "parttime", "business"]),
      professionId: z.string().trim().min(1).max(80).optional(),
    }),
    response: z.object({
      message: z.string(),
      wage: z.number(),
      minutes: z.number(),
      timeText: z.string(),
      money: z.number(),
      skillGains: z.array(skillGainShape),
      notifications: z.array(z.string()),
    }),
    async handler(ctx, args) {
      const wc = await loadWorkContext(ctx, args.saveId);
      const scene = SCENES[wc.player.currentSceneId];
      if (wc.player.age < 16) throw new Error("未满 16 岁不能工作。");
      if (wc.player.energy < 25) throw new Error("精力太低，先睡觉休息再上岗。");
      if (wc.player.satiety < 15) throw new Error("饿得没力气，先吃饭再上岗。");

      let prof: ProfessionDef;
      let minutes: number;
      let ratio = 1;
      let mainExp: number;
      if (args.mode === "employment") {
        if (wc.player.age < 18) throw new Error("16–17 岁只能做兼职，全职要等成年。");
        if (!wc.employment) throw new Error("还没有全职工作，先去应聘。");
        if (wc.player.currentSceneId !== wc.employment.sceneId) {
          throw new Error(`工作地点在${SCENES[wc.employment.sceneId]?.name ?? wc.employment.sceneId}，先过去再上岗。`);
        }
        if (wc.employment.lastWorkDay === wc.day) throw new Error("今天已经上过班了。");
        prof = professionOf(wc.employment.professionId)!;
        minutes = 480;
        mainExp = 10;
      } else if (args.mode === "parttime") {
        const picked = args.professionId
          ? professionOf(args.professionId)
          : professionsForScene(scene?.type ?? "", scene?.districtId ?? "oldtown").find((p) => p.partTime) ?? null;
        if (!picked) throw new Error("这里没有可做的兼职，换个场景或指定职业。");
        if (!picked.partTime) throw new Error(`「${picked.name}」不招兼职，换个可兼职的职业。`);
        if (!scene || !professionMatchesSceneType(picked, scene.type)) {
          throw new Error(`「${picked.name}」的兼职不在这里做，去对应的工作场所。`);
        }
        if (wc.flags.lastParttimeDay === wc.day) throw new Error("今天已经做过兼职了。");
        prof = picked;
        minutes = wc.player.age < 18 ? 120 : 240;
        ratio = 0.55 * (minutes / 240);
        mainExp = wc.player.age < 18 ? 3 : 6;
      } else {
        if (wc.player.age < 18) throw new Error("未满 18 岁不能创业经营。");
        if (!wc.business) throw new Error("还没有创业项目，先去创业 App 开一个。");
        if (wc.player.currentSceneId !== wc.business.sceneId) {
          throw new Error(`生意在${SCENES[wc.business.sceneId]?.name ?? wc.business.sceneId}，先过去再经营。`);
        }
        if (wc.business.lastShiftDay === wc.day) throw new Error("今天已经经营过了，营收跨天日结。");
        prof = professionOf(wc.business.professionId)!;
        minutes = 360;
        ratio = 0;
        mainExp = 8;
      }

      const injury = injuryOfPlayer(wc.player);
      const level = skillLevelOf(wc.skills, prof.skill);
      const performance = shiftPerformance(
        wc.save.seed, wc.day, prof.id, statValueOf(wc, prof.skill), wc.stats.charm,
      );
      const festFactor = args.mode === "parttime" ? festivalWageFactor(wc.day) : 1;
      const wage =
        args.mode === "business"
          ? 0
          : Math.round(festFactor * shiftWage({
            prof,
            skillLevel: level,
            workFactor: injury?.workFactor ?? 1,
            performance,
            ratio,
            seed: wc.save.seed,
            day: wc.day,
            salt: args.mode,
          }));

      // 熟练度：主技能按班次、副技能 +3 折算，质量修正 ±30%（表现映射）
      const quality = 0.7 + (performance - 0.85) * 2;
      const skillGains = [gainSkillExp(wc, prof.skill, Math.round(mainExp * quality))];
      if (prof.subSkill) {
        skillGains.push(gainSkillExp(wc, prof.subSkill, Math.max(1, Math.round(3 * (minutes / 480) * quality))));
      }
      if (args.mode === "business") {
        if (prof.skill !== "management") skillGains.push(gainSkillExp(wc, "management", 4));
        wc.business = {
          ...wc.business!,
          lastShiftDay: wc.day,
          reputation: Math.min(100, wc.business!.reputation + 1),
        };
      }
      if (args.mode === "employment" && wc.employment) {
        wc.employment = {
          ...wc.employment,
          lastWorkDay: wc.day,
          absentStreak: 0,
          shiftsDone: wc.employment.shiftsDone + 1,
        };
      }
      if (args.mode === "parttime") wc.flags.lastParttimeDay = wc.day;
      wc.flags.skills = wc.skills;
      wc.flags.stats = wc.stats;
      if (wc.employment) wc.flags.employment = wc.employment;
      if (wc.business) wc.flags.business = wc.business;

      const decayed = applyTimeDecay(
        { satiety: wc.player.satiety, energy: wc.player.energy },
        minutes,
        { rateMultiplier: 1.25 },
      );
      const { player: fresh, rollover } = await commitTimeAdvance(
        ctx,
        args.saveId,
        wc.player,
        wc.player.gameMinute + minutes,
        {
          satiety: decayed.satiety,
          energy: decayed.energy,
          money: wc.player.money + wage,
          flags: JSON.stringify(wc.flags),
        },
      );
      const db = ctx.db<typeof schema>();
      const message =
        args.mode === "business"
          ? `经营了 ${minutes / 60} 小时，口碑微涨，营收今晚跨天日结。`
          : `${prof.name}班次结束（${minutes / 60} 小时${injury ? `，${injury.label}影响效率` : ""}），日结到账 ¥${wage}。`;
      await db.insert(schema.eventLog).values({
        saveId: args.saveId,
        gameMinute: fresh.gameMinute,
        type: "work_shift",
        text: message,
        dataJson: JSON.stringify({ mode: args.mode, professionId: prof.id, wage, minutes, delta: wage }),
      });
      const notifications = [...rollover.notifications];
      for (const g of skillGains) {
        if (g.leveledUp) notifications.push(`${g.name}升到 ${g.level} 级（${skillTitleOf(g.skillId, g.level)}）。`);
      }
      ctx.invalidateQueries();
      return {
        message,
        wage,
        minutes,
        timeText: formatDayTime(fresh.gameMinute),
        money: fresh.money,
        skillGains,
        notifications,
      };
    },
  }),

  resignJob: defineAction({
    description: "辞去全职工作（创业/换工作前置）。",
    request: z.object({ saveId: z.number().int().positive() }),
    response: z.object({ message: z.string(), notifications: z.array(z.string()) }),
    async handler(ctx, args) {
      const wc = await loadWorkContext(ctx, args.saveId);
      if (!wc.employment) return { message: "现在没有全职工作。", notifications: [] };
      const prof = professionOf(wc.employment.professionId);
      wc.employment = null;
      await saveWorkFlags(ctx, wc);
      const text = `已辞去${prof?.name ?? "全职"}工作。`;
      await notify(ctx, args.saveId, "work", text, "work");
      ctx.invalidateQueries();
      return { message: text, notifications: [text] };
    },
  }),

  getCourses: defineAction({
    description:
      "进修课程表：36 条技能各一门课（¥120、2 小时、熟练度 +18）。atUniversity 表示当前在大学城/教室/图书馆/职校，可直接 attendClass。",
    request: z.object({ saveId: z.number().int().positive() }),
    response: z.object({
      atUniversity: z.boolean(),
      courses: z.array(
        z.object({
          id: z.string(),
          name: z.string(),
          skillId: z.string(),
          skillName: z.string(),
          fee: z.number(),
          minutes: z.number(),
          expGain: z.number(),
        }),
      ),
      message: z.string(),
    }),
    async handler(ctx, args) {
      const wc = await loadWorkContext(ctx, args.saveId);
      const scene = SCENES[wc.player.currentSceneId];
      const atUniversity = isUniversityScene(scene);
      return {
        atUniversity,
        courses: SKILLS.map((skill) => ({
          id: `course_${skill.id}`,
          name: `${skill.name}进修课`,
          skillId: skill.id,
          skillName: skill.name,
          fee: 120,
          minutes: 120,
          expGain: 18,
        })),
        message: atUniversity
          ? "在学校里，选一门课就能上（¥120/2小时，熟练度+18）。"
          : "去大学城（教室/图书馆）或职业技术学校才能上课。",
      };
    },
  }),

  attendClass: defineAction({
    description: "上一节进修课：扣学费 ¥120、耗时 2 小时、对应技能熟练度 +18（升级照常给五维奖励）。",
    request: z.object({
      saveId: z.number().int().positive(),
      courseId: z.string().trim().min(1).max(80),
    }),
    response: z.object({
      message: z.string(),
      minutes: z.number(),
      timeText: z.string(),
      money: z.number(),
      skillGains: z.array(skillGainShape),
      notifications: z.array(z.string()),
    }),
    async handler(ctx, args) {
      const wc = await loadWorkContext(ctx, args.saveId);
      const scene = SCENES[wc.player.currentSceneId];
      if (!isUniversityScene(scene)) throw new Error("去大学城（教室/图书馆）或职业技术学校才能上课。");
      const skillId = args.courseId.replace(/^course_/, "");
      const skill = skillOf(skillId);
      if (!skill) throw new Error("没有这门课。");
      const fee = 120;
      const minutes = 120;
      if (wc.player.money < fee) throw new Error(`现金不够交学费 ¥${fee}。`);
      if (wc.player.energy < 15) throw new Error("精力太低，先休息再上课。");
      const studyExp = Math.round(18 * (1 + furnitureBonuses(normalizeFurniture(wc.flags.furniture)).studyFactor));
      const skillGains = [gainSkillExp(wc, skill.id, studyExp)];
      wc.flags.skills = wc.skills;
      wc.flags.stats = wc.stats;
      const decayed = applyTimeDecay({ satiety: wc.player.satiety, energy: wc.player.energy }, minutes);
      const { player: fresh, rollover } = await commitTimeAdvance(
        ctx,
        args.saveId,
        wc.player,
        wc.player.gameMinute + minutes,
        {
          satiety: decayed.satiety,
          energy: decayed.energy,
          money: wc.player.money - fee,
          flags: JSON.stringify(wc.flags),
        },
      );
      const db = ctx.db<typeof schema>();
      const message = `上了${skill.name}进修课，熟练度 +${studyExp}${studyExp > 18 ? "（家具学习加成）" : ""}（${skill.name} ${skillGains[0]!.level} 级）。`;
      await db.insert(schema.eventLog).values({
        saveId: args.saveId,
        gameMinute: fresh.gameMinute,
        type: "attend_class",
        text: message,
        dataJson: JSON.stringify({ skillId: skill.id, fee, delta: -fee }),
      });
      const notifications = [...rollover.notifications];
      if (skillGains[0]!.leveledUp) {
        notifications.push(`${skill.name}升到 ${skillGains[0]!.level} 级（${skillTitleOf(skill.id, skillGains[0]!.level)}）。`);
      }
      ctx.invalidateQueries();
      return {
        message,
        minutes,
        timeText: formatDayTime(fresh.gameMinute),
        money: fresh.money,
        skillGains,
        notifications,
      };
    },
  }),

  getBusiness: defineAction({
    description:
      "创业总览：当前生意 + 可选项目（传 skillId 看该技能树全部职业项目；不传给每条技能树一个入门项目）+ 技能等级速览 + 可购买创业物资 shopItems。项目 requirements 逐项标明是否满足与去哪补；租金/装修/证照/办公室首月租计入启动金、启动时一并支付。",
    request: z.object({
      saveId: z.number().int().positive(),
      skillId: z.string().trim().min(1).max(80).optional(),
    }),
    response: z.object({
      business: businessShape.nullable(),
      projects: z.array(projectShape),
      skills: z.array(
        z.object({
          id: z.string(),
          name: z.string(),
          icon: z.string(),
          level: z.number(),
          title: z.string(),
        }),
      ),
      shopItems: z.array(
        z.object({
          itemId: z.string(),
          name: z.string(),
          price: z.number(),
          owned: z.boolean(),
          hint: z.string(),
        }),
      ),
    }),
    async handler(ctx, args) {
      const wc = await loadWorkContext(ctx, args.saveId);
      const profs = args.skillId
        ? professionsBySkill(args.skillId)
        : SKILLS.map((s) => professionsBySkill(s.id).sort((a, b) => a.tier - b.tier)[0]!).filter(Boolean);
      const projects = [];
      let owned = new Set<string>();
      let preloaded: { owned: Set<string>; vehicleKinds: string[] } | undefined;
      for (const prof of profs) {
        const bctx = await businessContextOf(ctx, wc, prof, preloaded);
        owned = bctx.owned;
        preloaded = { owned: bctx.owned, vehicleKinds: bctx.vehicleKinds };
        projects.push(projectView(wc, prof, bctx));
      }
      return {
        business: businessView(wc.business, wc.skills),
        projects,
        skills: SKILLS.map((skill) => ({
          id: skill.id,
          name: skill.name,
          icon: skill.icon,
          level: skillLevelOf(wc.skills, skill.id),
          title: skillTitleOf(skill.id, skillLevelOf(wc.skills, skill.id)),
        })),
        shopItems: Object.values(WORK_ITEMS).map((item) => ({
          itemId: item.itemId,
          name: item.name,
          price: item.price,
          owned: owned.has(item.itemId),
          hint: item.hint,
        })),
      };
    },
  }),

  startBusiness: defineAction({
    description:
      "启动创业项目：校验全部前置条件（年龄/技能/管理经营/实物/启动金），有全职在职则拒绝（先 resignJob）。启动金一次扣清（含场地租金首月/装修/证照/办公室首月租）；生意落点为当前匹配场景或该职业偏好片区的匹配场景。营收跨天日结，连续亏损 7 天或现金为负且亏损倒闭。",
    request: z.object({
      saveId: z.number().int().positive(),
      professionId: z.string().trim().min(1).max(80),
    }),
    response: z.object({
      message: z.string(),
      business: businessShape,
      money: z.number(),
      notifications: z.array(z.string()),
    }),
    async handler(ctx, args) {
      const wc = await loadWorkContext(ctx, args.saveId);
      const prof = professionOf(args.professionId);
      if (!prof) throw new Error("没有这个创业项目。");
      if (wc.business) throw new Error("已经有生意在经营，先关店（closeBusiness）再开新的。");
      const bctx = await businessContextOf(ctx, wc, prof);
      const project = businessProjectOf(prof, bctx);
      if (!project.eligible) {
        const unmet = project.requirements.filter((r) => !r.met);
        throw new Error(`前置条件未满足：${unmet.map((r) => `${r.label}（${r.hint}）`).join("；")}`);
      }
      const scene = SCENES[wc.player.currentSceneId];
      const spot =
        scene && professionMatchesSceneType(prof, scene.type)
          ? { sceneId: scene.id, districtId: scene.districtId }
          : sceneForProfession(wc.save.seed, prof, `biz-${wc.day}`);
      const startupCost = project.startupCost;
      if (wc.player.money < startupCost) {
        throw new Error(`现金不够：启动金 ¥${startupCost}，你只有 ¥${wc.player.money}。`);
      }
      const money = wc.player.money - startupCost;
      if (project.requirements.some((r) => r.key === "office")) wc.flags.businessOffice = true;
      wc.business = {
        professionId: prof.id,
        sceneId: spot.sceneId,
        districtId: spot.districtId,
        scale: 1,
        branches: 0,
        categories: 1,
        online: false,
        reputation: 50,
        employees: [],
        startedDay: wc.day,
        lastRevenue: 0,
        lastProfit: 0,
        lossStreak: 0,
        totalProfit: 0,
        status: "active",
      };
      const db = ctx.db<typeof schema>();
      await db.update(schema.players).set({ money }).where(eq(schema.players.id, wc.player.id));
      wc.player = { ...wc.player, money };
      await saveWorkFlags(ctx, wc);
      const message = `在${SCENES[spot.sceneId]?.name ?? spot.sceneId}开起了${prof.name}生意，启动金 ¥${startupCost} 已付清（含租金/装修/证照），营收从明天起跨天日结。`;
      await notify(ctx, args.saveId, "business", message, "business");
      await db.insert(schema.eventLog).values({
        saveId: args.saveId,
        gameMinute: wc.player.gameMinute,
        type: "business_start",
        text: message,
        dataJson: JSON.stringify({ professionId: prof.id, startupCost, delta: -startupCost }),
      });
      ctx.invalidateQueries();
      return { message, business: businessView(wc.business, wc.skills)!, money, notifications: [message] };
    },
  }),

  hireEmployee: defineAction({
    description:
      "招聘一名员工（居民池真人 NPC，存 flags.business.employees，工资跨天日结支出；员工在生意场景的「附近的人」里真实在场）。招聘费 ¥300，上限=规模×2+分店×2。",
    request: z.object({ saveId: z.number().int().positive() }),
    response: z.object({
      message: z.string(),
      business: businessShape,
      money: z.number(),
      notifications: z.array(z.string()),
    }),
    async handler(ctx, args) {
      const wc = await loadWorkContext(ctx, args.saveId);
      if (!wc.business) throw new Error("还没有生意，先创业再招人。");
      const biz = wc.business;
      const cap = biz.scale * 2 + biz.branches * 2;
      if (biz.employees.length >= cap) throw new Error(`员工已满（${cap} 人），扩规模或开分店再招。`);
      const fee = 300;
      if (wc.player.money < fee) throw new Error(`现金不够付招聘费 ¥${fee}。`);
      const prof = professionOf(biz.professionId)!;
      // 员工按同技能树低一档职业雇（工资日结支出）
      const empProf =
        professionsBySkill(prof.skill)
          .filter((p) => p.tier === Math.max(1, prof.tier - 1))
          .sort((a, b) => a.dailyPay[0] - b.dailyPay[0])[0] ?? prof;
      let hired: BusinessState["employees"][number] | null = null;
      for (let attempt = 0; attempt < 20 && !hired; attempt += 1) {
        const npcId = `npc_emp_${wc.save.id}_${biz.startedDay}_${biz.employees.length}_${attempt}_${mix32(wc.save.seed, "hire", wc.day, attempt) % 100000}`;
        if (biz.employees.some((e) => e.npcId === npcId)) continue;
        const profile = generateNpcProfile(wc.save.seed, npcId, biz.districtId);
        if (profile.age < 18 || /学生/.test(profile.title)) continue;
        const skillLevel = 1 + (mix32(wc.save.seed, "hire-level", npcId) % 5);
        const dailyWage = Math.round(
          empProf.dailyPay[0] + (mix32(wc.save.seed, "hire-wage", npcId) % 100) / 100 * (empProf.dailyPay[1] - empProf.dailyPay[0]) * 0.6,
        );
        hired = { npcId, name: profile.name, professionId: empProf.id, dailyWage, skillLevel };
      }
      if (!hired) throw new Error("今天没招到合适的人，明天再试。");
      wc.business = { ...biz, employees: [...biz.employees, hired] };
      const money = wc.player.money - fee;
      const db = ctx.db<typeof schema>();
      await db.update(schema.players).set({ money }).where(eq(schema.players.id, wc.player.id));
      wc.player = { ...wc.player, money };
      await saveWorkFlags(ctx, wc);
      const message = `招到了${hired.name}（${empProf.name}，${skillTitleOf(empProf.skill, hired.skillLevel)}），日薪 ¥${hired.dailyWage} 跨天结算，会在店里在场。`;
      await notify(ctx, args.saveId, "business", message, "business");
      await db.insert(schema.eventLog).values({
        saveId: args.saveId,
        gameMinute: wc.player.gameMinute,
        type: "business_hire",
        text: message,
        dataJson: JSON.stringify({ npcId: hired.npcId, dailyWage: hired.dailyWage, delta: -fee }),
      });
      ctx.invalidateQueries();
      return { message, business: businessView(wc.business, wc.skills)!, money, notifications: [message] };
    },
  }),

  expandBusiness: defineAction({
    description:
      "创业发展：kind=scale 扩规模（上限5）/branch 开分店（上限3）/category 上新品类（上限4）/online 开线上渠道（一次）。成本见 getBusiness 的 expandCosts，扩后营收上限与固定成本同步上升。",
    request: z.object({
      saveId: z.number().int().positive(),
      kind: z.enum(["scale", "branch", "category", "online"]),
    }),
    response: z.object({
      message: z.string(),
      business: businessShape,
      money: z.number(),
      notifications: z.array(z.string()),
    }),
    async handler(ctx, args) {
      const wc = await loadWorkContext(ctx, args.saveId);
      if (!wc.business) throw new Error("还没有生意。");
      const prof = professionOf(wc.business.professionId)!;
      const cost = expandCostOf(prof, wc.business, args.kind);
      if (cost === null) {
        throw new Error(
          args.kind === "online" ? "线上渠道已经开通了。" : "这一项已经扩到上限了。",
        );
      }
      if (wc.player.money < cost) throw new Error(`现金不够：需要 ¥${cost}。`);
      const biz = { ...wc.business };
      const label =
        args.kind === "scale"
          ? `扩到${SCALE_NAMES[biz.scale + 1] ?? `规模${biz.scale + 1}`}`
          : args.kind === "branch"
            ? `开了第 ${biz.branches + 1} 家分店`
            : args.kind === "category"
              ? `上了新品类（共 ${biz.categories + 1} 个）`
              : "开通线上渠道";
      if (args.kind === "scale") biz.scale += 1;
      if (args.kind === "branch") biz.branches += 1;
      if (args.kind === "category") biz.categories += 1;
      if (args.kind === "online") biz.online = true;
      wc.business = biz;
      const money = wc.player.money - cost;
      const db = ctx.db<typeof schema>();
      await db.update(schema.players).set({ money }).where(eq(schema.players.id, wc.player.id));
      wc.player = { ...wc.player, money };
      await saveWorkFlags(ctx, wc);
      const message = `${prof.name}生意${label}，花费 ¥${cost}。`;
      await notify(ctx, args.saveId, "business", message, "business");
      await db.insert(schema.eventLog).values({
        saveId: args.saveId,
        gameMinute: wc.player.gameMinute,
        type: "business_expand",
        text: message,
        dataJson: JSON.stringify({ kind: args.kind, cost, delta: -cost }),
      });
      ctx.invalidateQueries();
      return { message, business: businessView(wc.business, wc.skills)!, money, notifications: [message] };
    },
  }),

  closeBusiness: defineAction({
    description: "主动关店清算：按启动金 30% 折现回收，员工遣散。",
    request: z.object({ saveId: z.number().int().positive() }),
    response: z.object({
      message: z.string(),
      money: z.number(),
      notifications: z.array(z.string()),
    }),
    async handler(ctx, args) {
      const wc = await loadWorkContext(ctx, args.saveId);
      if (!wc.business) return { message: "现在没有生意。", money: wc.player.money, notifications: [] };
      const prof = professionOf(wc.business.professionId)!;
      const bctx = await businessContextOf(ctx, wc, prof);
      const salvage = Math.round(businessProjectOf(prof, bctx).startupCost * 0.3);
      const money = wc.player.money + salvage;
      wc.business = null;
      const db = ctx.db<typeof schema>();
      await db.update(schema.players).set({ money }).where(eq(schema.players.id, wc.player.id));
      wc.player = { ...wc.player, money };
      await saveWorkFlags(ctx, wc);
      const message = `${prof.name}生意已关店清算，回收 ¥${salvage}，员工遣散。`;
      await notify(ctx, args.saveId, "business", message, "business");
      await db.insert(schema.eventLog).values({
        saveId: args.saveId,
        gameMinute: wc.player.gameMinute,
        type: "business_closed",
        text: message,
        dataJson: JSON.stringify({ professionId: prof.id, salvage, delta: salvage }),
      });
      ctx.invalidateQueries();
      return { message, money, notifications: [message] };
    },
  }),

  buyItem: defineAction({
    description:
      "通用购买创业物资：电脑 ¥4500（商场/商业街）/电动三轮车 ¥3200（商业街/停车场车行）/摆摊设备 ¥1800/经营设备 ¥6000（商场/五金）。须在对应售卖场景，扣现金入背包。",
    request: z.object({
      saveId: z.number().int().positive(),
      itemId: z.string().trim().min(1).max(80),
    }),
    response: z.object({
      message: z.string(),
      money: z.number(),
      itemId: z.string(),
      name: z.string(),
      notifications: z.array(z.string()),
    }),
    async handler(ctx, args) {
      const wc = await loadWorkContext(ctx, args.saveId);
      const def = WORK_ITEMS[args.itemId];
      if (!def) throw new Error("没有这种物资。");
      const scene = SCENES[wc.player.currentSceneId];
      if (!scene || !def.shopSceneTypes.includes(scene.type)) {
        throw new Error(`这里买不到${def.name}。${def.hint}`);
      }
      assertSceneFunction(scene, "shop", wc.player.gameMinute);
      if (wc.player.money < def.price) throw new Error(`现金不够：${def.name}要 ¥${def.price}。`);
      const db = ctx.db<typeof schema>();
      await db.insert(schema.inventory).values({
        saveId: args.saveId,
        itemId: def.itemId,
        qty: 1,
        metaJson: JSON.stringify({ source: "shop" }),
      });
      const money = wc.player.money - def.price;
      await db.update(schema.players).set({ money }).where(eq(schema.players.id, wc.player.id));
      const message = `买下了${def.name}（¥${def.price}），已入背包。`;
      await db.insert(schema.eventLog).values({
        saveId: args.saveId,
        gameMinute: wc.player.gameMinute,
        type: "buy_item",
        text: message,
        dataJson: JSON.stringify({ itemId: def.itemId, price: def.price, delta: -def.price }),
      });
      ctx.invalidateQueries();
      return { message, money, itemId: def.itemId, name: def.name, notifications: [] };
    },
  }),

  importPhoneAsset: defineAction({
    description:
      "导入一张 Wave 14 手机资产（壁纸/App 图标，Muse 内置生图）：assetId 必须在 phoneAssetManifest 清单内，dataBase64 解码后字节数与 sha256 必须与清单一致才落 ctx.blobs 并登记 assets（source=muse）；重复导入同图幂等覆盖、不涨 version。清单外 key 或校验不符直接报错，绝不落库。清单当前为空，父流程填真实清单后生效。",
    request: z.object({
      assetId: z.string().trim().min(1).max(120),
      dataBase64: z.string().min(1).max(2_000_000),
    }),
    response: z.object({
      assetId: z.string(),
      status: z.literal("ready"),
      source: z.literal("muse"),
      version: z.number(),
      bytes: z.number(),
    }),
    async handler(ctx, args): Promise<{
      assetId: string;
      status: "ready";
      source: "muse";
      version: number;
      bytes: number;
    }> {
      const entry = PHONE_ASSET_MANIFEST[args.assetId];
      if (!entry) throw new Error(`手机资产不在清单内：${args.assetId}`);
      const bytes = Buffer.from(args.dataBase64, "base64");
      if (bytes.length !== entry.bytes) {
        throw new Error(`手机资产字节数不符：${args.assetId} 收到 ${bytes.length}，清单 ${entry.bytes}`);
      }
      const digest = await crypto.subtle.digest("SHA-256", bytes);
      const sha = [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
      if (sha !== entry.sha256) {
        throw new Error(`手机资产 sha256 不符：${args.assetId}`);
      }
      const row = await storeImageAsset(ctx, {
        assetId: entry.key,
        source: entry.source,
        mime: entry.mime,
        previewBase64: args.dataBase64,
        width: entry.width,
        height: entry.height,
        prompt: null,
        bumpVersion: false,
      });
      ctx.invalidateQueries();
      return {
        assetId: entry.key,
        status: "ready" as const,
        source: entry.source,
        version: row.version,
        bytes: bytes.length,
      };
    },
  }),

  importAppIconAsset: defineAction({
    description:
      "导入一张手机 App 新图标（Wave 34，18 个 icon_<appid> 含壁纸 App）：assetId 必须在 appiconManifest 清单内，字节数与 sha256 校验一致才落库；重复导入幂等、不涨 version。缺图时前端回退旧图标。",
    request: z.object({
      assetId: z.string().trim().min(1).max(120),
      dataBase64: z.string().min(1).max(2_000_000),
    }),
    response: z.object({
      assetId: z.string(),
      status: z.literal("ready"),
      source: z.literal("muse"),
      version: z.number(),
      bytes: z.number(),
    }),
    async handler(ctx, args): Promise<{
      assetId: string;
      status: "ready";
      source: "muse";
      version: number;
      bytes: number;
    }> {
      const entry = APPICON_ASSET_MANIFEST[args.assetId];
      if (!entry) throw new Error(`App 图标不在清单内：${args.assetId}`);
      const bytes = Buffer.from(args.dataBase64, "base64");
      if (bytes.length !== entry.bytes) {
        throw new Error(`App 图标字节数不符：${args.assetId} 收到 ${bytes.length}，清单 ${entry.bytes}`);
      }
      const digest = await crypto.subtle.digest("SHA-256", bytes);
      const sha = [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
      if (sha !== entry.sha256) throw new Error(`App 图标 sha256 不符：${args.assetId}`);
      const row = await storeImageAsset(ctx, {
        assetId: entry.key,
        source: entry.source,
        mime: entry.mime,
        previewBase64: args.dataBase64,
        width: entry.width,
        height: entry.height,
        prompt: entry.label ?? null,
        bumpVersion: false,
      });
      ctx.invalidateQueries();
      return { assetId: entry.key, status: "ready" as const, source: entry.source, version: row.version, bytes: bytes.length };
    },
  }),

  // -----------------------------------------------------------------------
  // 治安日结：每日推进侦办（弱警力规则：小案不查，大案才占名额）
  // -----------------------------------------------------------------------

  getRentals: defineAction({
    description:
      "租房房源：channel=agency 中介单（站在中介类场景免费看 12 套，不在则 pay=true 付 ¥80 解锁当日）；channel=feed 小红书招租合租帖房源 5 套；channel=all 全市房源池（按月租升序前 30）。房源按小区生成、每周刷新，含户型面积月租押金合租舍友房东与房门路线。",
    request: z.object({
      saveId: z.number().int().positive(),
      channel: z.enum(["agency", "feed", "all"]).default("agency"),
      pay: z.boolean().optional(),
    }),
    response: z.object({
      channel: z.string(),
      fee: z.number(),
      paid: z.boolean(),
      message: z.string(),
      money: z.number(),
      listings: z.array(listingShape),
    }),
    async handler(ctx, args) {
      const { save, player } = await loadSaveAndPlayer(ctx, args.saveId);
      const day = dayIndex(player.gameMinute);
      const scene = SCENES[player.currentSceneId];
      let money = player.money;
      let paid = false;
      let listings: RentalListing[] = [];
      let message = "";
      if (args.channel === "feed") {
        listings = feedListings(save.seed, day);
        message = "小红书今日招租/合租帖房源，点看房去房门实地看。";
        paid = true;
      } else if (args.channel === "all") {
        listings = allListings(save.seed, day).sort((a, b) => a.monthlyRent - b.monthlyRent).slice(0, 30);
        message = "全市房源池（月租升序前 30）。";
        paid = true;
      } else {
        const atAgency = scene ? isAgencyScene(scene.type) : false;
        const flags = parseJson<Record<string, unknown>>(player.flags, {});
        paid = atAgency || flags.rentAgencyPaidDay === day;
        if (!paid && args.pay) {
          if (money < AGENCY_FEE) throw new Error(`现金不够付中介费 ¥${AGENCY_FEE}。`);
          money -= AGENCY_FEE;
          paid = true;
          flags.rentAgencyPaidDay = day;
          const db = ctx.db<typeof schema>();
          await db.update(schema.players).set({ money, flags: JSON.stringify(flags) }).where(eq(schema.players.id, player.id));
          await db.insert(schema.eventLog).values({
            saveId: args.saveId, gameMinute: player.gameMinute, type: "agency_fee",
            text: `付中介费 ¥${AGENCY_FEE} 看租房单`,
            dataJson: JSON.stringify({ fee: AGENCY_FEE, delta: -AGENCY_FEE }),
          });
          ctx.invalidateQueries();
        }
        listings = paid ? agencyListings(save.seed, day, scene?.districtId ?? "oldtown") : [];
        message = atAgency
          ? "中介把附近小区的房源单推给你（免费），看中哪套去看房。"
          : paid
            ? "已付费解锁今天的中介房源单。"
            : `不在中介门店，付 ¥${AGENCY_FEE} 解锁中介房源单，或去商业街/物业中心免费看，也可刷小红书招租帖。`;
      }
      return { channel: args.channel, fee: AGENCY_FEE, paid, message, money, listings: listings.map(listingView) };
    },
  }),

  viewRental: defineAction({
    description:
      "看房：沿嵌套地图路线（小区门口→楼栋→楼层→房门）前往房源房门场景，耗时按片区距离结算，返回房源详情与路线。签约须站在房门前。",
    request: z.object({ saveId: z.number().int().positive(), listingId: z.string().trim().min(1).max(120) }),
    response: z.object({
      listing: listingShape,
      route: z.array(z.string()),
      minutes: z.number(),
      timeText: z.string(),
      message: z.string(),
      notifications: z.array(z.string()),
    }),
    async handler(ctx, args) {
      const { save, player: rawPlayer } = await loadSaveAndPlayer(ctx, args.saveId);
      const player = await ensureHome(ctx, rawPlayer);
      const day = dayIndex(player.gameMinute);
      const listing = listingById(save.seed, day, args.listingId);
      if (!listing) throw new Error("这套房源已下架（房源每周刷新），换一套看看。");
      const fromDistrict = SCENES[player.currentSceneId]?.districtId ?? "oldtown";
      const minutes = player.currentSceneId === listing.doorSceneId
        ? 0
        : fromDistrict === listing.districtId ? 25 : 55;
      const decayed = applyTimeDecay({ satiety: player.satiety, energy: player.energy }, minutes);
      const { player: fresh, rollover } = await commitTimeAdvance(ctx, args.saveId, player, player.gameMinute + minutes, {
        currentSceneId: listing.doorSceneId,
        satiety: decayed.satiety,
        energy: decayed.energy,
      });
      const db = ctx.db<typeof schema>();
      const [seenRow] = await db.select().from(schema.sceneStates)
        .where(and(eq(schema.sceneStates.saveId, args.saveId), eq(schema.sceneStates.sceneId, listing.doorSceneId))).limit(1);
      if (seenRow) {
        await db.update(schema.sceneStates).set({ visited: 1, lastEnteredAt: nowMs() }).where(eq(schema.sceneStates.id, seenRow.id));
      } else {
        await db.insert(schema.sceneStates).values({
          saveId: args.saveId, sceneId: listing.doorSceneId, visited: 1, lastEnteredAt: nowMs(),
        });
      }
      await db.insert(schema.eventLog).values({
        saveId: args.saveId, gameMinute: fresh.gameMinute, type: "rent_view",
        text: `看房 ${listing.compoundName}${listing.doorName}（${listing.layout} ¥${listing.monthlyRent}/月）`,
        dataJson: JSON.stringify({ listingId: listing.id }),
      });
      ctx.invalidateQueries();
      return {
        listing: listingView(listing),
        route: listing.route,
        minutes,
        timeText: formatDayTime(fresh.gameMinute),
        message: `到了${listing.doorName}门口：${listing.layout} ${listing.area}㎡，月租 ¥${listing.monthlyRent}，押一付一首付 ¥${leaseUpfront(listing, 1)}${listing.roommate ? `，合租室友${listing.roommate.name}（${listing.roommate.job}）` : ""}。家具：${listing.furniture.join("、")}。满意就签约入住。`,
        notifications: rollover.notifications,
      };
    },
  }),

  signLease: defineAction({
    description:
      "签约入住：须成年（≥18）且站在房源房门前；months=1 押一付一 / 3 押一付三，扣首付后切 home 到房门、生成租约（房租每 30 天账单、水电分摊）、房东加微聊。已有租约则先退旧房（押金结算）+搬家费 ¥200+2 小时。",
    request: z.object({
      saveId: z.number().int().positive(),
      listingId: z.string().trim().min(1).max(120),
      months: z.union([z.literal(1), z.literal(3)]).default(1),
    }),
    response: z.object({
      message: z.string(),
      money: z.number(),
      home: homeViewShape,
      notifications: z.array(z.string()),
    }),
    async handler(ctx, args) {
      const { save, player: rawPlayer } = await loadSaveAndPlayer(ctx, args.saveId);
      const player = await ensureHome(ctx, rawPlayer);
      if (player.age < 18) throw new Error("未满 18 岁不能独立签约租房。");
      const day = dayIndex(player.gameMinute);
      const listing = listingById(save.seed, day, args.listingId);
      if (!listing) throw new Error("这套房源已下架（房源每周刷新）。");
      if (player.currentSceneId !== listing.doorSceneId) {
        throw new Error(`签约前先去看房，站在${listing.doorName}门口再签。`);
      }
      const flags = parseJson<Record<string, unknown>>(player.flags, {});
      const oldLease = normalizeLease(flags.lease);
      let money = player.money;
      let minutes = 30;
      const notes: string[] = [];
      if (oldLease) {
        if (oldLease.doorSceneId === listing.doorSceneId) throw new Error("你已经住在这套房里了。");
        const settle = depositSettlement(save.seed, oldLease, day);
        money += settle.refund - 200;
        minutes += 120;
        notes.push(`退旧房${oldLease.doorName}：${settle.note}搬家费 ¥200。`);
      }
      const upfront = leaseUpfront(listing, args.months);
      if (money < upfront) {
        throw new Error(`现金不够首付：押一付${args.months === 1 ? "一" : "三"}需 ¥${upfront}（押金 ¥${listing.deposit}+月租 ¥${listing.monthlyRent}×${args.months}），你有 ¥${money}。先打工日结攒钱或看合租单间。`);
      }
      money -= upfront;
      const lease: LeaseState = {
        listingId: listing.id,
        compoundId: listing.compoundId,
        compoundName: listing.compoundName,
        districtId: listing.districtId,
        doorSceneId: listing.doorSceneId,
        doorName: listing.doorName,
        layout: listing.layout,
        area: listing.area,
        monthlyRent: listing.monthlyRent,
        deposit: listing.deposit,
        shared: listing.shared,
        utilitiesMonthly: listing.utilitiesMonthly,
        furniture: listing.furniture,
        landlordName: listing.landlordName,
        landlordNpcId: listing.landlordNpcId,
        roommate: listing.roommate,
        signedDay: day,
        nextRentDay: day + 30 * args.months,
        paidMonths: args.months,
        warnedDay: null,
      };
      flags.lease = lease;
      flags.housingState = "rented";
      delete flags.roommateConflict;
      const decayed = applyTimeDecay({ satiety: player.satiety, energy: player.energy }, minutes);
      const { player: fresh, rollover } = await commitTimeAdvance(ctx, args.saveId, player, player.gameMinute + minutes, {
        money,
        homeSceneId: listing.doorSceneId,
        housingId: listing.id,
        flags: JSON.stringify(flags),
        satiety: decayed.satiety,
        energy: decayed.energy,
      });
      const db = ctx.db<typeof schema>();
      // 房东（+合租舍友）建联系人并微聊打招呼
      await ensureRentContact(ctx, args.saveId, listing.landlordNpcId);
      await db.insert(schema.messages).values({
        saveId: args.saveId, npcId: listing.landlordNpcId, channel: "chat", role: "npc",
        text: `我是房东${listing.landlordName}，${listing.doorName}租给你了，月租 ¥${listing.monthlyRent}，下次交租 ${formatDate(lease.nextRentDay)}。水电别浪费，有事微聊。`,
        effectsJson: JSON.stringify({ minute: fresh.gameMinute }),
      });
      if (listing.roommate) {
        await ensureRentContact(ctx, args.saveId, listing.roommate.npcId);
        await db.insert(schema.messages).values({
          saveId: args.saveId, npcId: listing.roommate.npcId, channel: "chat", role: "npc",
          text: `你好，我是室友${listing.roommate.name}，做${listing.roommate.job}的。公共区域轮流打扫，晚上十一点后小点声，合作愉快！`,
          effectsJson: JSON.stringify({ minute: fresh.gameMinute }),
        });
      }
      await db.insert(schema.eventLog).values({
        saveId: args.saveId, gameMinute: fresh.gameMinute, type: "rent_sign",
        text: `签约入住 ${listing.compoundName}${listing.doorName}（${listing.layout} ¥${listing.monthlyRent}/月，首付 ¥${upfront}）`,
        dataJson: JSON.stringify({ listingId: listing.id, upfront, delta: -upfront }),
      });
      await notify(ctx, args.saveId, "rent", `已安家：${listing.compoundName}${listing.doorName}，下次交租 ${formatDate(lease.nextRentDay)} ¥${listing.monthlyRent}。`, "status");
      ctx.invalidateQueries();
      return {
        message: `${notes.join("")}签约成功，拎包入住${listing.doorName}（家具：${listing.furniture.join("、")}）。首付 ¥${upfront}，下次交租 ${formatDate(lease.nextRentDay)}。`,
        money: fresh.money,
        home: homeViewOf(fresh),
        notifications: rollover.notifications,
      };
    },
  }),

  endLease: defineAction({
    description: "退租：押金按损坏判定结算退还，搬出回无房状态（耗时 1 小时）。老档合租小屋不可退（无租约）。",
    request: z.object({ saveId: z.number().int().positive() }),
    response: z.object({
      message: z.string(),
      refund: z.number(),
      damage: z.number(),
      money: z.number(),
      home: homeViewShape,
      notifications: z.array(z.string()),
    }),
    async handler(ctx, args) {
      const { save, player } = await loadSaveAndPlayer(ctx, args.saveId);
      const flags = parseJson<Record<string, unknown>>(player.flags, {});
      const lease = normalizeLease(flags.lease);
      if (!lease) throw new Error("你现在没有租约可退。");
      const day = dayIndex(player.gameMinute);
      const settle = depositSettlement(save.seed, lease, day);
      delete flags.lease;
      delete flags.roommateConflict;
      flags.housingState = "homeless";
      const decayed = applyTimeDecay({ satiety: player.satiety, energy: player.energy }, 60);
      const { player: fresh, rollover } = await commitTimeAdvance(ctx, args.saveId, player, player.gameMinute + 60, {
        money: player.money + settle.refund,
        homeSceneId: null,
        housingId: null,
        flags: JSON.stringify(flags),
        satiety: decayed.satiety,
        energy: decayed.energy,
      });
      const db = ctx.db<typeof schema>();
      await db.insert(schema.eventLog).values({
        saveId: args.saveId, gameMinute: fresh.gameMinute, type: "rent_end",
        text: `退租 ${lease.doorName}，押金退回 ¥${settle.refund}${settle.damage ? `（扣损 ¥${settle.damage}）` : ""}`,
        dataJson: JSON.stringify({ refund: settle.refund, damage: settle.damage, delta: settle.refund }),
      });
      ctx.invalidateQueries();
      return {
        message: `已退租${lease.doorName}。${settle.note}现在暂无住所，可睡网吧/宾馆/长椅，或尽快再租房。`,
        refund: settle.refund,
        damage: settle.damage,
        money: fresh.money,
        home: homeViewOf(fresh),
        notifications: rollover.notifications,
      };
    },
  }),

  getHome: defineAction({
    description:
      "住房总览：当前住所/租约详情/合租舍友与冲突/无房睡眠选项/新档引导链（找工作→攒首付→租房）/最便宜首付。",
    request: z.object({ saveId: z.number().int().positive() }),
    response: z.object({
      home: homeViewShape,
      guide: z.array(z.object({ key: z.string(), label: z.string(), done: z.boolean() })),
      cheapestUpfront: z.number(),
      homelessOptions: z.array(
        z.object({
          kind: z.string(), label: z.string(), cost: z.number(), energy: z.number(),
          moodDelta: z.number(), healthDelta: z.number(), riskChance: z.number(),
        }),
      ),
    }),
    async handler(ctx, args) {
      const { save, player: rawPlayer } = await loadSaveAndPlayer(ctx, args.saveId);
      const player = await ensureHome(ctx, rawPlayer);
      const day = dayIndex(player.gameMinute);
      const flags = parseJson<Record<string, unknown>>(player.flags, {});
      const hasIncome = Boolean(flags.employment || flags.business);
      const cheapest = cheapestUpfront(save.seed, day);
      const districtId = SCENES[player.currentSceneId]?.districtId ?? "oldtown";
      return {
        home: homeViewOf(player),
        guide: guideSteps({ hasIncome, money: player.money, cheapestUpfront: cheapest, hasHome: Boolean(player.homeSceneId) }),
        cheapestUpfront: cheapest,
        homelessOptions: homelessSleepOptions(districtId).map((o) => ({
          kind: o.kind, label: o.label, cost: o.cost, energy: o.energy,
          moodDelta: o.moodDelta, healthDelta: o.healthDelta, riskChance: o.riskChance,
        })),
      };
    },
  }),

  sleepHomeless: defineAction({
    description:
      "无房睡眠：kind=internet_cafe 网吧包夜 ¥35（精力68，8%被摸零钱）/ hotel 宾馆 ¥100–260（精力96）/ bench 公园长椅免费（精力42，15%被保安叫醒）。须站在对应场景（网咖/宾馆/公园），睡到次日 07:00。有房请用 sleep 回家睡。",
    request: z.object({
      saveId: z.number().int().positive(),
      kind: z.enum(["internet_cafe", "hotel", "bench"]),
    }),
    response: z.object({
      message: z.string(),
      cost: z.number(),
      cashLoss: z.number(),
      timeText: z.string(),
      money: z.number(),
      energy: z.number(),
      notifications: z.array(z.string()),
    }),
    async handler(ctx, args) {
      const { save, player: rawPlayer } = await loadSaveAndPlayer(ctx, args.saveId);
      const player = await ensureHome(ctx, rawPlayer);
      if (player.homeSceneId) throw new Error("你有住处，回家睡觉更舒服（用睡眠按钮）。");
      const scene = SCENES[player.currentSceneId];
      const needType = args.kind === "bench" ? "park" : args.kind;
      if (!scene || scene.type !== needType) {
        throw new Error(
          args.kind === "internet_cafe" ? "先去一家网咖再包夜。"
            : args.kind === "hotel" ? "先去一家宾馆/酒店再开房。"
              : "先去公园找条长椅。",
        );
      }
      const option = homelessSleepOptions(scene.districtId).find((o) => o.kind === args.kind)!;
      if (player.money < option.cost) throw new Error(`现金不够：${option.label}需 ¥${option.cost}，你有 ¥${player.money}。长椅免费。`);
      const day = dayIndex(player.gameMinute);
      const outcome = homelessSleepOutcome(save.seed, day, option, player.money - option.cost);
      const plan = sleepPlan(player.gameMinute);
      const recovered = applySleepRecovery({
        satiety: player.satiety, energy: player.energy, mood: player.mood, health: player.health,
      });
      const injury = injuryOfPlayer(player);
      const energyCap = injury ? Math.round(outcome.energy * injury.energyRecoveryFactor) : outcome.energy;
      const { player: fresh, rollover } = await commitTimeAdvance(ctx, args.saveId, player, plan.wakeMinute, {
        money: player.money - option.cost - outcome.cashLoss,
        energy: Math.min(recovered.energy, energyCap),
        satiety: recovered.satiety,
        mood: clampStat(player.mood + outcome.moodDelta),
        health: clampStat(player.health + outcome.healthDelta),
      });
      const db = ctx.db<typeof schema>();
      await db.insert(schema.eventLog).values({
        saveId: args.saveId, gameMinute: plan.wakeMinute, type: "sleep_homeless",
        text: `${option.label}睡了一晚，花费 ¥${option.cost}${outcome.eventText ? `，${outcome.eventText}` : ""}`,
        dataJson: JSON.stringify({ kind: args.kind, cost: option.cost, cashLoss: outcome.cashLoss, delta: -option.cost - outcome.cashLoss }),
      });
      ctx.invalidateQueries();
      return {
        message: `${option.label}睡到${formatDayTime(plan.wakeMinute)}，精力恢复到 ${fresh.energy}。${outcome.eventText}早点租房安家吧。`,
        cost: option.cost,
        cashLoss: outcome.cashLoss,
        timeText: formatDayTime(fresh.gameMinute),
        money: fresh.money,
        energy: fresh.energy,
        notifications: rollover.notifications,
      };
    },
  }),

  resolveRoommateConflict: defineAction({
    description:
      "处理合租冲突：choice=pay 请舍友吃夜宵赔礼 ¥60（好感+6）/ talk 沟通约定（魅力判定，好感±）/ ignore 不管（好感-5，心情-3）。",
    request: z.object({
      saveId: z.number().int().positive(),
      choice: z.enum(["pay", "talk", "ignore"]),
    }),
    response: z.object({ message: z.string(), money: z.number(), affection: z.number() }),
    async handler(ctx, args) {
      const { save, player } = await loadSaveAndPlayer(ctx, args.saveId);
      const flags = parseJson<Record<string, unknown>>(player.flags, {});
      const lease = normalizeLease(flags.lease);
      const conflict = flags.roommateConflict as { kind: string; label: string; day: number; resolved: boolean } | undefined;
      if (!lease?.roommate || !conflict || conflict.resolved) throw new Error("现在没有待处理的合租冲突。");
      const db = ctx.db<typeof schema>();
      const [row] = await db.select().from(schema.npcStates)
        .where(and(eq(schema.npcStates.saveId, args.saveId), eq(schema.npcStates.npcId, lease.roommate.npcId))).limit(1);
      let affection = row?.affection ?? 0;
      let money = player.money;
      let mood = player.mood;
      let message = "";
      if (args.choice === "pay") {
        if (money < 60) throw new Error("现金不够请夜宵 ¥60。");
        money -= 60;
        affection += 6;
        message = `请${lease.roommate.name}吃了顿夜宵，话说开了，关系缓和。`;
      } else if (args.choice === "talk") {
        const ok = seededRandom(save.seed, "roommate-talk", conflict.day) < 0.35 + player.charm / 200;
        affection += ok ? 3 : -3;
        message = ok
          ? `和${lease.roommate.name}好好聊了聊，约法三章，之后注意。`
          : `聊得不太愉快，${lease.roommate.name}觉得你小题大做。`;
      } else {
        affection -= 5;
        mood = clampStat(mood - 3);
        message = `忍了。${lease.roommate.name}变本加厉，你心里憋着火。`;
      }
      conflict.resolved = true;
      flags.roommateConflict = conflict;
      await db.update(schema.players).set({ money, mood, flags: JSON.stringify(flags) }).where(eq(schema.players.id, player.id));
      if (row) {
        await db.update(schema.npcStates).set({ affection, updatedAt: nowMs() }).where(eq(schema.npcStates.id, row.id));
      }
      ctx.invalidateQueries();
      return { message, money, affection };
    },
  }),

  getHousesForSale: defineAction({
      description:
      "在售房源：全市小区出售房（户型/面积/单价/总价/首付30%/60·120·240期房贷月供），每30天刷新，可按片区筛选、总价升序前30。含当前自有房与卖房估价。",
      request: z.object({
          saveId: z.number().int().positive(),
          districtId: z.string().trim().max(40).optional(),
        }),
      response: z.object({
          money: z.number(),
          houses: z.array(houseShape),
          owned: homeViewShape.shape.owned,
          sellQuote: z.object({
              marketPrice: z.number(), fee: z.number(), furnitureCredit: z.number(),
              loanRemaining: z.number(), netProceeds: z.number(), swingPct: z.number(),
            }).nullable(),
          furniture: z.array(z.object({
                id: z.string(), name: z.string(), price: z.number(), desc: z.string(), owned: z.boolean(),
              })),
        }),
      async handler(ctx, args) {
        const { save, player} = await loadSaveAndPlayer(ctx, args.saveId);
        const day = dayIndex(player.gameMinute);
        const flags = parseJson<Record<string, unknown>>(player.flags, {});
        const owned = normalizeOwnedHome(flags.ownedHome);
        const furnitureIds = normalizeFurniture(flags.furniture);
        let sellQuote = null;
        if (owned) {
          const db = ctx.db<typeof schema>();
          const loanRows = owned.loanId
          ? await db.select().from(schema.loans).where(eq(schema.loans.id, owned.loanId)).limit(1)
          : [];
          const loanRemaining = loanRows[0]?.status === "active"? loanRows[0].remaining: 0;
          const q = houseSellQuote(save.seed, owned, day, furnitureBonuses(furnitureIds).value);
          sellQuote = {
            marketPrice: q.marketPrice, fee: q.fee, furnitureCredit: q.furnitureCredit,
            loanRemaining,
            netProceeds: q.marketPrice - q.fee + q.furnitureCredit - loanRemaining,
            swingPct: Math.round(q.swing * 100),
          };
        }
        const houses = housesForSale(save.seed, day)
        .filter((h) =>!args.districtId || h.districtId === args.districtId)
        .sort((a, b) => a.totalPrice - b.totalPrice)
        .slice(0, 30);
        return {
          money: player.money,
          houses: houses.map(houseView),
          owned: homeViewOf(player).owned,
          sellQuote,
          furniture: FURNITURE_ITEMS.map((f) => ({
                id: f.id, name: f.name, price: f.price, desc: f.desc, owned: furnitureIds.includes(f.id),
              })),
        };
      },
    }),

  viewHouse: defineAction({
      description: "看在售房：沿嵌套地图路线前往房门场景，返回房源详情。买房须站在房门前。",
      request: z.object({ saveId: z.number().int().positive(), listingId: z.string().trim().min(1).max(120)}),
      response: z.object({
          house: houseShape, route: z.array(z.string()), minutes: z.number(),
          timeText: z.string(), message: z.string(), notifications: z.array(z.string()),
        }),
      async handler(ctx, args) {
        const { save, player: rawPlayer} = await loadSaveAndPlayer(ctx, args.saveId);
        const player = await ensureHome(ctx, rawPlayer);
        const day = dayIndex(player.gameMinute);
        const house = houseById(save.seed, day, args.listingId);
        if (!house) throw new Error("这套房已售出或下架（房源每30天刷新），换一套看看。");
        const fromDistrict = SCENES[player.currentSceneId]?.districtId?? "oldtown";
        const minutes = player.currentSceneId === house.doorSceneId? 0: fromDistrict === house.districtId? 25: 55;
        const decayed = applyTimeDecay({ satiety: player.satiety, energy: player.energy}, minutes);
        const { player: fresh, rollover} = await commitTimeAdvance(ctx, args.saveId, player, player.gameMinute + minutes, {
            currentSceneId: house.doorSceneId, satiety: decayed.satiety, energy: decayed.energy,
          });
        const db = ctx.db<typeof schema>();
        await db.insert(schema.eventLog).values({
            saveId: args.saveId, gameMinute: fresh.gameMinute, type: "house_view",
            text: `看在售房 ${house.compoundName}${house.doorName}（${house.layout} ${house.area}㎡ 总价 ¥${house.totalPrice}）`,
            dataJson: JSON.stringify({ listingId: house.id}),
          });
        ctx.invalidateQueries();
        return {
          house: houseView(house), route: house.route, minutes,
          timeText: formatDayTime(fresh.gameMinute),
          message: `到了${house.doorName}门口：${house.layout} ${house.area}㎡，单价 ¥${house.pricePerSqm}/㎡，总价 ¥${house.totalPrice}。首付三成 ¥${house.downPayment}，房贷120期月供 ¥${mortgageMonthly(house.totalPrice, 120)}。满意就买下安家。`,
          notifications: rollover.notifications,
        };
      },
    }),

  buyHouse: defineAction({
      description:
      "买房安家：须成年且站在房门前；months 不传=全款，60/120/240=首付三成+房贷（年利率5%，月供账单 kind=mortgage 每30天）。已有租约先退租结算押金+搬家费；已有自有房须先卖。入住切 home，水电按面积账单。",
      request: z.object({
          saveId: z.number().int().positive(),
          listingId: z.string().trim().min(1).max(120),
          months: z.union([z.literal(60), z.literal(120), z.literal(240)]).optional(),
        }),
      response: z.object({
          message: z.string(), money: z.number(), paidNow: z.number(),
          monthlyPayment: z.number(), home: homeViewShape, notifications: z.array(z.string()),
        }),
      async handler(ctx, args) {
        const { save, player: rawPlayer} = await loadSaveAndPlayer(ctx, args.saveId);
        const player = await ensureHome(ctx, rawPlayer);
        if (player.age < 18) throw new Error("未满 18 岁不能买房。");
        const day = dayIndex(player.gameMinute);
        const house = houseById(save.seed, day, args.listingId);
        if (!house) throw new Error("这套房已售出或下架（房源每30天刷新）。");
        if (player.currentSceneId!== house.doorSceneId) {
          throw new Error(`买房前先去看房，站在${house.doorName}门口再买。`);
        }
        const flags = parseJson<Record<string, unknown>>(player.flags, {});
        if (normalizeOwnedHome(flags.ownedHome)) throw new Error("你已经有自有房了，先卖掉再换房。");
        let money = player.money;
        let minutes = 60;
        const notes: string[] = [];
        const oldLease = normalizeLease(flags.lease);
        if (oldLease) {
          const settle = depositSettlement(save.seed, oldLease, day);
          money += settle.refund - 200;
          minutes += 120;
          notes.push(`退租${oldLease.doorName}：${settle.note}搬家费 ¥200。`);
          delete flags.lease;
          delete flags.roommateConflict;
        }
        const paidNow = args.months? house.downPayment: house.totalPrice;
        if (money < paidNow) {
          throw new Error(
            `现金不够${args.months? "首付": "全款"}：需 ¥${paidNow}，你有 ¥${money}。${args.months? "攒攒再来，或看便宜片区的房。": "可以选房贷首付三成。"}`,
          );
        }
        money -= paidNow;
        const db = ctx.db<typeof schema>();
        let loanId: number | null = null;
        let monthly = 0;
        if (args.months) {
          const principal = house.totalPrice - house.downPayment;
          monthly = mortgageMonthly(house.totalPrice, args.months);
          const [inserted] = await db.insert(schema.loans).values({
              saveId: args.saveId, kind: "mortgage", principal, remaining: principal,
              annualRate: MORTGAGE_ANNUAL_RATE, months: args.months,
              monthlyPayment: monthly, dueDay: day, status: "active",
            }).returning();
          loanId = inserted?.id?? null;
        }
        const owned: OwnedHomeState = {
          listingId: house.id, compoundId: house.compoundId, compoundName: house.compoundName,
          districtId: house.districtId, doorSceneId: house.doorSceneId, doorName: house.doorName,
          layout: house.layout, area: house.area, buyPrice: house.totalPrice, buyDay: day,
          loanId, utilitiesMonthly: house.utilitiesMonthly,
        };
        flags.ownedHome = owned;
        flags.housingState = "owned";
        const decayed = applyTimeDecay({ satiety: player.satiety, energy: player.energy}, minutes);
        const { player: fresh, rollover} = await commitTimeAdvance(ctx, args.saveId, player, player.gameMinute + minutes, {
            money, homeSceneId: house.doorSceneId, housingId: house.id,
            flags: JSON.stringify(flags), satiety: decayed.satiety, energy: decayed.energy,
            mood: clampStat(player.mood + 10),
          });
        await db.insert(schema.eventLog).values({
            saveId: args.saveId, gameMinute: fresh.gameMinute, type: "house_buy",
            text: `买房 ${house.compoundName}${house.doorName}（${house.layout} 总价 ¥${house.totalPrice}${args.months? `，首付 ¥${paidNow}，房贷${args.months}期月供 ¥${monthly}`: "，全款"}）`,
            dataJson: JSON.stringify({ listingId: house.id, paidNow, monthly, delta: -paidNow}),
          });
        await notify(ctx, args.saveId, "house", `恭喜安家：${house.compoundName}${house.doorName}是你的了。添置家具能提升睡眠/学习/锻炼收益。`, "status");
        ctx.invalidateQueries();
        return {
          message: `${notes.join("")}买下${house.compoundName}${house.doorName}（${house.layout} ${house.area}㎡），${args.months? `首付 ¥${paidNow}，房贷月供 ¥${monthly} 每30天自动扣账`: `全款 ¥${paidNow}`}。从今天起，这里就是家。`,
          money: fresh.money, paidNow, monthlyPayment: monthly,
          home: homeViewOf(fresh), notifications: rollover.notifications,
        };
      },
    }),

  sellHouse: defineAction({
      description:
      "卖房结算：按当前房价波动估价（-12%~+18%），扣2%中介费，家具折价五成随房卖，房贷余额一次性结清，净得入账；搬出回无房。净得为负须现金补足。",
      request: z.object({ saveId: z.number().int().positive()}),
      response: z.object({
          message: z.string(), money: z.number(), marketPrice: z.number(),
          netProceeds: z.number(), home: homeViewShape, notifications: z.array(z.string()),
        }),
      async handler(ctx, args) {
        const { save, player} = await loadSaveAndPlayer(ctx, args.saveId);
        const flags = parseJson<Record<string, unknown>>(player.flags, {});
        const owned = normalizeOwnedHome(flags.ownedHome);
        if (!owned) throw new Error("你还没有自有房可卖。");
        const day = dayIndex(player.gameMinute);
        const db = ctx.db<typeof schema>();
        const loanRows = owned.loanId
        ? await db.select().from(schema.loans).where(eq(schema.loans.id, owned.loanId)).limit(1)
        : [];
        const loan = loanRows[0];
        const loanRemaining = loan?.status === "active"? loan.remaining: 0;
        const furnitureIds = normalizeFurniture(flags.furniture);
        const q = houseSellQuote(save.seed, owned, day, furnitureBonuses(furnitureIds).value);
        const net = q.marketPrice - q.fee + q.furnitureCredit - loanRemaining;
        if (player.money + net < 0) {
          throw new Error(`卖房净得 ¥${net}（估价 ¥${q.marketPrice}-中介费 ¥${q.fee}+家具折价 ¥${q.furnitureCredit}-房贷余额 ¥${loanRemaining}），现金不够补差额，先攒钱或继续还贷。`);
        }
        if (loan && loan.status === "active") {
          await db.update(schema.loans).set({ remaining: 0, status: "paid"}).where(eq(schema.loans.id, loan.id));
        }
        delete flags.ownedHome;
        delete flags.furniture;
        flags.housingState = "homeless";
        const decayed = applyTimeDecay({ satiety: player.satiety, energy: player.energy}, 120);
        const { player: fresh, rollover} = await commitTimeAdvance(ctx, args.saveId, player, player.gameMinute + 120, {
            money: player.money + net, homeSceneId: null, housingId: null,
            flags: JSON.stringify(flags), satiety: decayed.satiety, energy: decayed.energy,
          });
        await db.insert(schema.eventLog).values({
            saveId: args.saveId, gameMinute: fresh.gameMinute, type: "house_sell",
            text: `卖房 ${owned.compoundName}${owned.doorName}（估价 ¥${q.marketPrice}，净得 ¥${net}）`,
            dataJson: JSON.stringify({ marketPrice: q.marketPrice, net, delta: net}),
          });
        ctx.invalidateQueries();
        return {
          message: `卖掉${owned.doorName}：估价 ¥${q.marketPrice}（房价波动 ${q.swing >= 0? "+": ""}${Math.round(q.swing * 100)}%），中介费 ¥${q.fee}${q.furnitureCredit? `，家具折价 ¥${q.furnitureCredit}`: ""}${loanRemaining? `，结清房贷 ¥${loanRemaining}`: ""}，净得 ¥${net}。暂无住所，尽快租房或再买房。`,
          money: fresh.money, marketPrice: q.marketPrice, netProceeds: net,
          home: homeViewOf(fresh), notifications: rollover.notifications,
        };
      },
    }),

  buyFurniture: defineAction({
      description:
      "添置家具数值件（须有住所且在家）：床提升睡眠精力、书桌/电脑台提升学习、健身角提升锻炼并可在家锻炼、沙发/厨电/电视/绿植提升心情。每件限购一次，卖房时折价五成。",
      request: z.object({ saveId: z.number().int().positive(), itemId: z.string().trim().min(1).max(40)}),
      response: z.object({ message: z.string(), money: z.number(), furniture: z.array(z.string())}),
      async handler(ctx, args) {
        const { player: rawPlayer} = await loadSaveAndPlayer(ctx, args.saveId);
        const player = await ensureHome(ctx, rawPlayer);
        const def = furnitureOf(args.itemId);
        if (!def) throw new Error("没有这件家具。");
        if (!player.homeSceneId) throw new Error("先有住所（租房或买房）再添置家具。");
        if (player.currentSceneId!== player.homeSceneId) throw new Error("回家再添置家具，送货上门安装。");
        const flags = parseJson<Record<string, unknown>>(player.flags, {});
        const owned = normalizeFurniture(flags.furniture);
        if (owned.includes(def.id)) throw new Error(`家里已经有${def.name}了。`);
        if (player.money < def.price) throw new Error(`现金不够：${def.name} ¥${def.price}，你有 ¥${player.money}。`);
        owned.push(def.id);
        flags.furniture = owned;
        const db = ctx.db<typeof schema>();
        await db.update(schema.players)
        .set({ money: player.money - def.price, flags: JSON.stringify(flags)})
        .where(eq(schema.players.id, player.id));
        await db.insert(schema.eventLog).values({
            saveId: args.saveId, gameMinute: player.gameMinute, type: "furniture_buy",
            text: `添置家具 ${def.name} ¥${def.price}`,
            dataJson: JSON.stringify({ itemId: def.id, delta: -def.price}),
          });
        ctx.invalidateQueries();
        return {
          message: `${def.name}送到家装好了（${def.desc}）。`,
          money: player.money - def.price, furniture: owned,
        };
      },
    }),

  getGoals: defineAction({
      description:
      "长期目标面板：存款/住房/车辆/声誉/技能/创业/朋友里程碑进度，达成自动领取奖励（幂等）。含今日节日与下一个节日。",
      request: z.object({ saveId: z.number().int().positive()}),
      response: z.object({
          goals: z.array(goalShape),
          claimedNow: z.array(z.string()),
          rewardTotal: z.number(),
          money: z.number(),
          festival: z.object({
              name: z.string(), ambience: z.string(), wageFactor: z.number(),
            }).nullable(),
          nextFestival: z.object({ name: z.string(), inDays: z.number()}),
          dateText: z.string(),
        }),
      async handler(ctx, args) {
        const { player: rawPlayer } = await loadSaveAndPlayer(ctx, args.saveId);
        const player = await ensureHome(ctx, rawPlayer);
        const day = dayIndex(player.gameMinute);
        const flags = parseJson<Record<string, unknown>>(player.flags, {});
        const claimed = Array.isArray(flags.goalsClaimed)
        ? flags.goalsClaimed.filter((x): x is string => typeof x === "string")
        : [];
        const input = await goalInputOf(ctx, args.saveId, player);
        let goals = evaluateGoals(input, claimed);
        const newly = goals.filter((g) => g.done &&!g.claimed);
        let money = player.money;
        let rewardTotal = 0;
        if (newly.length > 0) {
          rewardTotal = newly.reduce((s, g) => s + g.reward, 0);
          money += rewardTotal;
          flags.goalsClaimed = [...claimed,...newly.map((g) => g.id)];
          const db = ctx.db<typeof schema>();
          await db.update(schema.players)
          .set({ money, flags: JSON.stringify(flags)})
          .where(eq(schema.players.id, player.id));
          for (const g of newly) {
            await notify(ctx, args.saveId, "goal", `${g.name}（${g.desc}），奖励 ¥${g.reward} 已到账。`, "status");
            await db.insert(schema.eventLog).values({
                saveId: args.saveId, gameMinute: player.gameMinute, type: "goal_claimed",
                text: `达成目标 ${g.name}，奖励 ¥${g.reward}`,
                dataJson: JSON.stringify({ goalId: g.id, reward: g.reward, delta: g.reward}),
              });
          }
          goals = evaluateGoals({...input, money}, flags.goalsClaimed as string[]);
          ctx.invalidateQueries();
        }
        const fest = festivalOfDay(day);
        const next = nextFestival(day + (fest? 1: 0));
        return {
          goals,
          claimedNow: newly.map((g) => g.name),
          rewardTotal,
          money,
          festival: fest? { name: fest.name, ambience: fest.ambience, wageFactor: fest.wageFactor}: null,
          nextFestival: { name: next.festival.name, inDays: next.inDays + (fest? 1: 0)},
          dateText: formatDate(day),
        };
      },
    }),

  getNpcDetail: defineAction({
    description:
      "人物详情（Wave 36）：基本信息、关系好感信任、职业、今日作息时段与常去地点（日程推导）、住处线索、记忆事件（送礼当面进行，详情页无送礼入口）。",
    request: z.object({
      saveId: z.number().int().positive(),
      npcId: z.string().trim().min(1).max(80),
    }),
    response: z.object({
      npcId: z.string(), name: z.string(), title: z.string(), age: z.number(), gender: z.string(),
      tags: z.array(z.string()), districtId: z.string(),
      spriteId: z.string(), bgId: z.string(),
      glow: z.enum(["green", "blue", "gold"]).nullable(),
      affection: z.number(), trust: z.number(), stageLabel: z.string(),
      contactAdded: z.boolean(), birthdayInDays: z.number(),
      giftedToday: z.boolean(),
      profession: z.string().nullable(), skillTitle: z.string().nullable(), skillLevel: z.number().nullable(),
      homeLabel: z.string(), knownClues: z.array(z.string()),
      nowSceneName: z.string().nullable(),
      schedule: z.array(z.object({ timeLabel: z.string(), sceneName: z.string() })),
      trajectory: z.array(z.object({
        fromLabel: z.string(), toLabel: z.string(), sceneId: z.string(),
        sceneName: z.string(), current: z.boolean(),
      })).nullable(),
      hangouts: z.array(z.string()),
      memories: z.array(z.object({ minute: z.number(), text: z.string() })),
      /** Wave48 剧情框架：阶段名+模糊线索+待确认抉择（无剧情/未成年为 null） */
      plot: plotViewShape,
    }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const { save, player } = await loadSaveAndPlayer(ctx, args.saveId);
      const [row] = await db.select().from(schema.npcStates)
        .where(and(eq(schema.npcStates.saveId, args.saveId), eq(schema.npcStates.npcId, args.npcId))).limit(1);
      if (!row || row.met !== 1) throw new Error("还没认识这个人。");
      const flags = parseJson<Record<string, unknown>>(row.flags, {});
      const districtId = guessDistrictId(args.npcId, flags);
      const profile = generateNpcProfile(save.seed, args.npcId, districtId);
      const known = parseJson<unknown[]>(row.knownInfo, []).filter((v): v is string => typeof v === "string");
      const npcProf = npcProfessionOf(save.seed, args.npcId, districtId, profile.age, profile.title);
      const day = dayIndex(player.gameMinute);
      // Wave45 行踪：仅重点 NPC（18-30岁女性容貌70+）已遇见时显示时段+地点；
      // 普通人无行踪（trajectory=null，schedule 空，nowSceneName 不暴露）。
      const rosterDef = npcDefOf(args.npcId);
      const plotRuntime = await loadPlotRuntime(ctx, player, args.npcId);
      const trajectory = rosterDef
        ? trajectoryViewOf(
            rosterDef, true, weekdayOf(player.gameMinute), minuteOfDay(player.gameMinute),
            plotRuntime ? currentOverrideOf(plotRuntime.def, plotRuntime.state) : undefined,
          )
        : null;
      const schedule = (trajectory ?? []).map((row) => ({
        timeLabel: `${row.fromLabel}-${row.toLabel}`,
        sceneName: row.sceneName,
      }));
      const nowSceneName = trajectory?.find((row) => row.current)?.sceneName ?? null;
      const hangouts = rosterDef
        ? [...new Set(rosterDef.hangoutSceneIds.map((id) => SCENES[id]?.name).filter((v): v is string => !!v))]
        : [];
      const memoryRows = await db.select().from(schema.npcMemories)
        .where(and(eq(schema.npcMemories.saveId, args.saveId), eq(schema.npcMemories.npcId, args.npcId)))
        .orderBy(desc(schema.npcMemories.minute), desc(schema.npcMemories.id))
        .limit(10);
      return {
        npcId: args.npcId, name: profile.name, title: profile.title, age: profile.age, gender: profile.gender,
        tags: profile.tags, districtId,
        spriteId: spriteIdOf(save.seed, args.npcId, profile.gender, profile.age, profile.appearanceScore),
        bgId: bgIdOf(save.seed, args.npcId),
        glow: glowOf(profile.gender, profile.age, profile.appearanceScore),
        affection: row.affection, trust: row.trust,
        stageLabel: STAGE_LABELS[relationStageOf(row.affection, profile.age)],
        contactAdded: flags.contact_added === true,
        birthdayInDays: daysUntilBirthday(save.seed, args.npcId, day),
        giftedToday: flags.lastGiftDay === day,
        profession: npcProf?.profession ?? null,
        skillTitle: npcProf?.skillTitle ?? null,
        skillLevel: npcProf?.skillLevel ?? null,
        homeLabel: profile.homeLabel,
        knownClues: known.length > 0 ? known.slice(0, 4) : [`身份：${profile.title}`, `住处线索：${profile.homeLabel}`],
        nowSceneName,
        schedule,
        trajectory,
        hangouts,
        memories: memoryRows.map((m) => ({ minute: m.minute, text: m.text })),
        plot: plotRuntime ? plotViewOf(plotRuntime.def, plotRuntime.state) : null,
      };
    },
  }),

  getPersonPage: defineAction({
    description:
      "人物页（Wave46）：人物交互只剩对话+送礼。返回基本信息、是否已认识、今日是否已送礼（送礼按钮灰色「今日已送」）与重点人物行踪。NPC 须在当前场景。",
    request: z.object({
      saveId: z.number().int().positive(),
      npcId: z.string().trim().min(1).max(80),
    }),
    response: z.object({
      npcId: z.string(), name: z.string(), title: z.string(), age: z.number(),
      met: z.boolean(), giftedToday: z.boolean(),
      trajectory: z.array(z.object({
        fromLabel: z.string(), toLabel: z.string(), sceneId: z.string(),
        sceneName: z.string(), current: z.boolean(),
      })).nullable(),
      /** Wave48 剧情框架：阶段名+模糊线索+待确认抉择（无剧情/未成年/未遇见为 null） */
      plot: plotViewShape,
    }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const { save, player } = await loadSaveAndPlayer(ctx, args.saveId);
      const presence = getScenePresence(save.seed, player.currentSceneId, player.gameMinute);
      presence.people = await applyPlotOverridesToPeople(
        ctx, save, player, player.currentSceneId, player.gameMinute, presence.people,
      );
      const person = presence.people.find((x) => x.npcId === args.npcId);
      if (!person) throw new Error("这个人不在这里。");
      const [metRow] = await db.select().from(schema.npcStates)
        .where(and(eq(schema.npcStates.saveId, args.saveId), eq(schema.npcStates.npcId, args.npcId))).limit(1);
      const rosterDef = npcDefOf(args.npcId);
      const plotRuntime = metRow?.met === 1 ? await loadPlotRuntime(ctx, player, args.npcId) : null;
      const trajectory = rosterDef
        ? trajectoryViewOf(
            rosterDef, metRow?.met === 1, weekdayOf(player.gameMinute), minuteOfDay(player.gameMinute),
            plotRuntime ? currentOverrideOf(plotRuntime.def, plotRuntime.state) : undefined,
          )
        : null;
      return {
        npcId: args.npcId, name: person.name, title: person.title, age: person.age,
        met: metRow?.met === 1,
        giftedToday: parseJson<Record<string, unknown>>(metRow?.flags, {}).lastGiftDay === dayIndex(player.gameMinute),
        trajectory,
        plot: plotRuntime ? plotViewOf(plotRuntime.def, plotRuntime.state) : null,
      };
    },
  }),

  getSceneActions: defineAction({
    description:
      "地点功能按钮（Wave46+Wave50）：当前场景提供的购物/点餐/看病/登记/存取款/借书，逐项返回可用性——营业时段内且岗位 NPC 在场才可用（店员不在场关门、医生不在场挂不了号、保安不在场登记不了、柜员不在场办不了存取款、馆员不在场借不了书）；名单未配岗位的场景按无人值守自助可用。",
    request: z.object({ saveId: z.number().int().positive() }),
    response: z.object({
      sceneId: z.string(),
      sceneName: z.string(),
      actions: z.array(z.object({
        kind: z.enum(["shop", "order", "heal", "register", "bank", "library"]),
        label: z.string(),
        available: z.boolean(),
        reason: z.string(),
        staffName: z.string().nullable(),
      })),
    }),
    async handler(ctx, args) {
      const { player } = await loadSaveAndPlayer(ctx, args.saveId);
      const scene = SCENES[player.currentSceneId];
      return {
        sceneId: player.currentSceneId,
        sceneName: scene?.name ?? "",
        actions: sceneFunctionsOf(scene, player.gameMinute),
      };
    },
  }),

  registerAtScene: defineAction({
    description:
      "地点登记（Wave46）：在小区/校门/写字楼大堂/厂区/物流园门口登记，保安/门卫/前台在场才可登记，发放当日通行证。",
    request: z.object({ saveId: z.number().int().positive() }),
    response: z.object({ message: z.string(), passLabel: z.string() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const { player } = await loadSaveAndPlayer(ctx, args.saveId);
      const scene = SCENES[player.currentSceneId];
      assertSceneFunction(scene, "register", player.gameMinute);
      const rule = scene ? ACCESS_RULES[scene.type] : undefined;
      const scope: PassScope | undefined = rule?.gateScope ?? rule?.scope;
      if (!scope || !scene) throw new Error("这里不用登记。");
      const flags = parseJson<Record<string, unknown>>(player.flags, {});
      const passes = parseJson<Record<string, number>>(JSON.stringify(flags.accessPasses ?? {}), {});
      passes[passKey(scope, placeIdOfScene(scene.id) ?? scene.id)] = dayIndex(player.gameMinute);
      flags.accessPasses = passes;
      const passLabel = PASS_SCOPE_LABELS[scope];
      const message = `登记了来意，${passLabel}已生效（今天有效）。`;
      await db.update(schema.players)
        .set({ flags: JSON.stringify(flags) })
        .where(eq(schema.players.id, player.id));
      await db.insert(schema.eventLog).values({
        saveId: args.saveId, gameMinute: player.gameMinute, type: "scene_register",
        text: message, dataJson: JSON.stringify({ sceneId: scene.id, scope }),
      });
      ctx.invalidateQueries();
      return { message, passLabel };
    },
  }),

  healAtScene: defineAction({
    description:
      "地点看病（Wave46）：医院/卫生服务中心医生在场才可看；有伤势按伤级收费治疗，无伤势健康不满收费调理，满血免费提示。",
    request: z.object({ saveId: z.number().int().positive() }),
    response: z.object({
      message: z.string(), money: z.number(), health: z.number(),
      gameMinute: z.number(), timeText: z.string(), notifications: z.array(z.string()),
    }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const { player } = await loadSaveAndPlayer(ctx, args.saveId);
      const scene = SCENES[player.currentSceneId];
      assertSceneFunction(scene, "heal", player.gameMinute);
      const injury = injuryOfPlayer(player);
      if (injury) {
        if (player.money < injury.treatCost) throw new Error(`治疗费 ¥${injury.treatCost}，现金不够。`);
        const flags = parseJson<Record<string, unknown>>(player.flags, {});
        delete flags.injury;
        if (Array.isArray(flags.injuries)) {
          flags.injuries = (flags.injuries as string[]).filter((x) => x !== injury.label);
        }
        const decayed = applyTimeDecay({ satiety: player.satiety, energy: player.energy }, injury.treatMinutes);
        const heal = injury.grade === "fracture" ? 40 : injury.grade === "serious" ? 25 : 12;
        const { player: fresh, rollover } = await commitTimeAdvance(
          ctx, args.saveId, player, player.gameMinute + injury.treatMinutes,
          {
            money: player.money - injury.treatCost,
            satiety: decayed.satiety,
            energy: Math.max(0, decayed.energy - 5),
            health: clampStat(player.health + heal),
            flags: JSON.stringify(flags),
          },
        );
        await db.insert(schema.eventLog).values({
          saveId: args.saveId, gameMinute: fresh.gameMinute, type: "treat_injury",
          text: `在${scene?.name ?? "医院"}治疗${injury.label}，花费 ¥${injury.treatCost}`,
          dataJson: JSON.stringify({ grade: injury.grade, cost: injury.treatCost, delta: -injury.treatCost }),
        });
        ctx.invalidateQueries();
        return {
          message: `${injury.label}治好了，花了 ¥${injury.treatCost}，身体松快多了。`,
          money: fresh.money, health: fresh.health,
          gameMinute: fresh.gameMinute, timeText: formatDayTime(fresh.gameMinute),
          notifications: rollover.notifications,
        };
      }
      if (player.health >= 100) {
        return {
          message: "医生看了看：你身体没什么问题，不用花钱。",
          money: player.money, health: player.health,
          gameMinute: player.gameMinute, timeText: formatDayTime(player.gameMinute),
          notifications: [],
        };
      }
      const cost = Math.min(200, Math.max(30, (100 - player.health) * 2));
      if (player.money < cost) throw new Error(`诊疗费 ¥${cost}，现金不够。`);
      const money = player.money - cost;
      await db.update(schema.players)
        .set({ money, health: 100 })
        .where(eq(schema.players.id, player.id));
      await db.insert(schema.eventLog).values({
        saveId: args.saveId, gameMinute: player.gameMinute, type: "heal",
        text: `在${scene?.name ?? "医院"}看病调理，花费 ¥${cost}`,
        dataJson: JSON.stringify({ cost, delta: -cost }),
      });
      ctx.invalidateQueries();
      return {
        message: `医生给你开了药调理，花费 ¥${cost}，健康恢复。`,
        money, health: 100,
        gameMinute: player.gameMinute, timeText: formatDayTime(player.gameMinute),
        notifications: [],
      };
    },
  }),

  getBankAccount: defineAction({
    description:
      "银行存款面板（Wave50）：当前银行场景的存取款可用性（营业时段+柜员在场门控）、现金、存款余额、年利率与最近流水。余额/流水存 player.flags.bank，利息跨天日结。",
    request: z.object({ saveId: z.number().int().positive() }),
    response: z.object({
      sceneName: z.string(),
      available: z.boolean(),
      reason: z.string(),
      staffName: z.string().nullable(),
      money: z.number(),
      balance: z.number(),
      annualRate: z.number(),
      txns: z.array(z.object({
        day: z.number(), kind: z.enum(["deposit", "withdraw", "interest"]),
        amount: z.number(), balanceAfter: z.number(), label: z.string(), dateText: z.string(),
      })),
    }),
    async handler(ctx, args) {
      const { player } = await loadSaveAndPlayer(ctx, args.saveId);
      const scene = SCENES[player.currentSceneId];
      const gate = sceneFunctionGate(scene, "bank", player.gameMinute);
      const bank = normalizeBankState(parseJson<Record<string, unknown>>(player.flags, {}).bank);
      return {
        sceneName: scene?.name ?? "",
        available: gate.available,
        reason: gate.reason,
        staffName: gate.staffName,
        money: player.money,
        balance: bank.balance,
        annualRate: BANK_ANNUAL_RATE,
        txns: [...bank.txns].reverse().slice(0, 20).map((t) => ({ ...t, dateText: formatDate(t.day) })),
      };
    },
  }),

  bankDeposit: defineAction({
    description:
      "银行存入（Wave50）：须在银行场景且柜员在场（服务端复核门控）；现金转存款余额并记流水，利息从存入当天起按年利率 2% 日结。",
    request: z.object({
      saveId: z.number().int().positive(),
      amount: z.number().int().positive().max(10_000_000),
    }),
    response: z.object({ message: z.string(), money: z.number(), balance: z.number() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const { player } = await loadSaveAndPlayer(ctx, args.saveId);
      const scene = SCENES[player.currentSceneId];
      assertSceneFunction(scene, "bank", player.gameMinute);
      const flags = parseJson<Record<string, unknown>>(player.flags, {});
      const result = bankDeposit(
        normalizeBankState(flags.bank), args.amount, player.money,
        dayIndex(player.gameMinute), player.gameMinute,
      );
      flags.bank = result.state;
      const money = player.money + result.cashDelta;
      await db.update(schema.players)
        .set({ money, flags: JSON.stringify(flags) })
        .where(eq(schema.players.id, player.id));
      await db.insert(schema.eventLog).values({
        saveId: args.saveId, gameMinute: player.gameMinute, type: "bank_deposit",
        text: `在${scene?.name ?? "银行"}存入 ¥${args.amount}，存款余额 ¥${result.state.balance}`,
        dataJson: JSON.stringify({ amount: args.amount, balance: result.state.balance, delta: -args.amount }),
      });
      ctx.invalidateQueries();
      return { message: result.message, money, balance: result.state.balance };
    },
  }),

  bankWithdraw: defineAction({
    description:
      "银行取出（Wave50）：须在银行场景且柜员在场（服务端复核门控）；存款余额转现金并记流水，不超过余额。",
    request: z.object({
      saveId: z.number().int().positive(),
      amount: z.number().int().positive().max(10_000_000),
    }),
    response: z.object({ message: z.string(), money: z.number(), balance: z.number() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const { player } = await loadSaveAndPlayer(ctx, args.saveId);
      const scene = SCENES[player.currentSceneId];
      assertSceneFunction(scene, "bank", player.gameMinute);
      const flags = parseJson<Record<string, unknown>>(player.flags, {});
      const result = bankWithdraw(
        normalizeBankState(flags.bank), args.amount,
        dayIndex(player.gameMinute), player.gameMinute,
      );
      flags.bank = result.state;
      const money = player.money + result.cashDelta;
      await db.update(schema.players)
        .set({ money, flags: JSON.stringify(flags) })
        .where(eq(schema.players.id, player.id));
      await db.insert(schema.eventLog).values({
        saveId: args.saveId, gameMinute: player.gameMinute, type: "bank_withdraw",
        text: `在${scene?.name ?? "银行"}取出 ¥${args.amount}，存款余额 ¥${result.state.balance}`,
        dataJson: JSON.stringify({ amount: args.amount, balance: result.state.balance, delta: args.amount }),
      });
      ctx.invalidateQueries();
      return { message: result.message, money, balance: result.state.balance };
    },
  }),

  getLibraryPanel: defineAction({
    description:
      "图书馆借书面板（Wave50）：当前图书馆场景的借还可用性（开放时段+馆员在场门控）、馆藏书目（借出标记）、我的借阅清单（借期/到期/逾期罚款预估）。",
    request: z.object({ saveId: z.number().int().positive() }),
    response: z.object({
      sceneName: z.string(),
      available: z.boolean(),
      reason: z.string(),
      staffName: z.string().nullable(),
      loanDays: z.number(),
      maxActive: z.number(),
      finePerDay: z.number(),
      books: z.array(z.object({
        id: z.string(), title: z.string(), category: z.string(), author: z.string(), borrowed: z.boolean(),
      })),
      loans: z.array(z.object({
        id: z.string(), bookId: z.string(), title: z.string(), category: z.string(),
        borrowDateText: z.string(), dueDateText: z.string(), overdueDays: z.number(),
        fineNow: z.number(), status: z.enum(["active", "returned"]), fine: z.number(),
        returnDateText: z.string().nullable(), sceneName: z.string(),
      })),
    }),
    async handler(ctx, args) {
      const { player } = await loadSaveAndPlayer(ctx, args.saveId);
      const scene = SCENES[player.currentSceneId];
      const gate = sceneFunctionGate(scene, "library", player.gameMinute);
      const library = normalizeLibraryState(parseJson<Record<string, unknown>>(player.flags, {}).library);
      const today = dayIndex(player.gameMinute);
      const borrowedIds = new Set(activeLoans(library).map((l) => l.bookId));
      return {
        sceneName: scene?.name ?? "",
        available: gate.available,
        reason: gate.reason,
        staffName: gate.staffName,
        loanDays: LIBRARY_LOAN_DAYS,
        maxActive: LIBRARY_MAX_ACTIVE,
        finePerDay: LIBRARY_FINE_PER_DAY,
        books: LIBRARY_BOOKS.map((b) => ({ ...b, borrowed: borrowedIds.has(b.id) })),
        loans: [...library.loans].reverse().slice(0, 20).map((l) => {
          const now = l.status === "active" ? overdueFine(l.dueDay, today) : { overdueDays: 0, fine: 0 };
          return {
            id: l.id, bookId: l.bookId, title: l.title, category: l.category,
            borrowDateText: formatDate(l.borrowDay), dueDateText: formatDate(l.dueDay),
            overdueDays: now.overdueDays, fineNow: now.fine,
            status: l.status, fine: l.fine,
            returnDateText: l.returnDay === null ? null : formatDate(l.returnDay),
            sceneName: l.sceneName,
          };
        }),
      };
    },
  }),

  borrowBook: defineAction({
    description:
      "图书馆借书（Wave50）：须在图书馆场景且馆员在场（服务端复核门控）；借期 14 天、同时最多 3 本、同一本不可重复借；借阅记录进借阅清单，书同时进背包（借阅图书）。",
    request: z.object({
      saveId: z.number().int().positive(),
      bookId: z.string().trim().min(1).max(60),
    }),
    response: z.object({
      message: z.string(), loanId: z.string(), title: z.string(), dueDateText: z.string(),
    }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const { player } = await loadSaveAndPlayer(ctx, args.saveId);
      const scene = SCENES[player.currentSceneId];
      assertSceneFunction(scene, "library", player.gameMinute);
      const flags = parseJson<Record<string, unknown>>(player.flags, {});
      const result = borrowBookRule(
        normalizeLibraryState(flags.library), args.bookId,
        dayIndex(player.gameMinute), player.currentSceneId, scene?.name ?? "图书馆",
      );
      flags.library = result.state;
      await db.update(schema.players)
        .set({ flags: JSON.stringify(flags) })
        .where(eq(schema.players.id, player.id));
      await db.insert(schema.inventory).values({
        saveId: args.saveId,
        itemId: "item_library_book",
        qty: 1,
        metaJson: JSON.stringify({
          loanId: result.loan.id, bookId: result.loan.bookId,
          title: result.loan.title, dueDay: result.loan.dueDay,
        }),
      });
      await db.insert(schema.eventLog).values({
        saveId: args.saveId, gameMinute: player.gameMinute, type: "library_borrow",
        text: `在${scene?.name ?? "图书馆"}借出《${result.loan.title}》，${formatDate(result.loan.dueDay)} 到期`,
        dataJson: JSON.stringify({ loanId: result.loan.id, bookId: result.loan.bookId, dueDay: result.loan.dueDay }),
      });
      ctx.invalidateQueries();
      return {
        message: result.message, loanId: result.loan.id,
        title: result.loan.title, dueDateText: formatDate(result.loan.dueDay),
      };
    },
  }),

  returnBook: defineAction({
    description:
      "图书馆还书（Wave50）：须在图书馆场景且馆员在场（服务端复核门控）；按期无罚款，逾期每天 ¥1（封顶 ¥50）——现金够直接扣，不够生成罚款账单到钱包补缴；背包借阅图书同步移除。",
    request: z.object({
      saveId: z.number().int().positive(),
      loanId: z.string().trim().min(1).max(60),
    }),
    response: z.object({
      message: z.string(), money: z.number(), fine: z.number(),
      overdueDays: z.number(), fineBilled: z.boolean(),
    }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const { player } = await loadSaveAndPlayer(ctx, args.saveId);
      const scene = SCENES[player.currentSceneId];
      assertSceneFunction(scene, "library", player.gameMinute);
      const flags = parseJson<Record<string, unknown>>(player.flags, {});
      const today = dayIndex(player.gameMinute);
      const result = returnBookRule(normalizeLibraryState(flags.library), args.loanId, today);
      flags.library = result.state;
      let money = player.money;
      let fineBilled = false;
      if (result.fine > 0) {
        if (money >= result.fine) {
          money -= result.fine;
        } else {
          fineBilled = true;
          await db.insert(schema.bills).values({
            saveId: args.saveId, kind: "fine", amount: result.fine,
            dueGameDay: today, status: "pending", autoPay: 1,
          });
        }
      }
      await db.update(schema.players)
        .set({ money, flags: JSON.stringify(flags) })
        .where(eq(schema.players.id, player.id));
      const invRows = await db.select().from(schema.inventory)
        .where(and(eq(schema.inventory.saveId, args.saveId), eq(schema.inventory.itemId, "item_library_book")));
      const invRow = invRows.find(
        (r) => r.qty > 0 && parseJson<Record<string, unknown>>(r.metaJson, {}).loanId === args.loanId,
      );
      if (invRow) {
        await db.update(schema.inventory).set({ qty: invRow.qty - 1 }).where(eq(schema.inventory.id, invRow.id));
      }
      await db.insert(schema.eventLog).values({
        saveId: args.saveId, gameMinute: player.gameMinute, type: "library_fine",
        text: result.fine > 0
          ? `在${scene?.name ?? "图书馆"}归还《${result.loan.title}》，逾期 ${result.overdueDays} 天罚款 ¥${result.fine}${fineBilled ? "（现金不足，已生成罚款账单）" : ""}`
          : `在${scene?.name ?? "图书馆"}归还《${result.loan.title}》，按期无罚款`,
        dataJson: JSON.stringify({
          loanId: result.loan.id, bookId: result.loan.bookId,
          overdueDays: result.overdueDays, fine: result.fine, fineBilled,
          delta: fineBilled ? 0 : -result.fine,
        }),
      });
      ctx.invalidateQueries();
      return {
        message: fineBilled
          ? `${result.message}现金不足，罚款已生成账单，去钱包补缴。`
          : result.message,
        money, fine: result.fine, overdueDays: result.overdueDays, fineBilled,
      };
    },
  }),

  getSceneShop: defineAction({
    description:
      "场景格子商店（Wave 39）：当前场景可买物品全集——装备/食物/礼物物资，含价格与属性，客户端格子 UI 展示，购买走 buyEquipment/eatMeal/buyItem。",
    request: z.object({ saveId: z.number().int().positive() }),
    response: z.object({
      sceneName: z.string(),
      money: z.number(),
      /** Wave46 门控：店员/厨师不在场时 available=false，购买结算同样拒绝 */
      available: z.boolean(),
      reason: z.string(),
      items: z.array(z.object({
        itemId: z.string(), name: z.string(), price: z.number(),
        kind: z.enum(["equipment", "food", "item"]),
        attrText: z.string(), icon: z.string(),
      })),
    }),
    async handler(ctx, args) {
      const { player } = await loadSaveAndPlayer(ctx, args.saveId);
      const scene = SCENES[player.currentSceneId];
      const items: Array<{ itemId: string; name: string; price: number; kind: "equipment" | "food" | "item"; attrText: string; icon: string }> = [];
      for (const d of equipmentStockAt(scene?.type ?? "", scene?.districtId ?? "oldtown")) {
        items.push({ itemId: d.id, name: d.name, price: d.price, kind: "equipment", attrText: Object.entries(d.bonus).map(([k, v]) => `${k}+${v}`).join(" ") || d.desc, icon: "装" });
      }
      for (const f of foodsAtScene(player.currentSceneId, scene?.type)) {
        items.push({
          itemId: f.itemId, name: f.name, price: f.price, kind: "food",
          attrText: `饱食+${f.satiety}${f.mood ? ` 心情+${f.mood}` : ""}`, icon: "食",
        });
      }
      for (const def of Object.values(WORK_ITEMS)) {
        if (scene && def.shopSceneTypes.includes(scene.type)) {
          items.push({
            itemId: def.itemId, name: def.name, price: def.price, kind: "item",
            attrText: def.itemId.startsWith("item_gift_") ? "礼物·当面送" : "物资", icon: def.itemId.startsWith("item_gift_") ? "礼" : "物",
          });
        }
      }
      const kinds = sceneFunctionKinds(scene?.type ?? "");
      const gate = kinds.length > 0
        ? kinds.map((k) => sceneFunctionGate(scene, k, player.gameMinute)).find((g) => g.available)
          ?? sceneFunctionGate(scene, kinds[0]!, player.gameMinute)
        : { available: false, reason: "这里没有可买的东西。" };
      return { sceneName: scene?.name ?? "", money: player.money, available: gate.available, reason: gate.reason, items };
    },
  }),

  getRelationships: defineAction({
      description:
      "关系总览：已认识 NPC 的好感阶段（初识/认识/朋友/好友/暧昧/恋人，未成年封顶朋友）、生日倒计时、纪念日与礼物目录。送礼走 giveGift。",
      request: z.object({ saveId: z.number().int().positive()}),
      response: z.object({
          people: z.array(z.object({
                npcId: z.string(), name: z.string(), age: z.number(), gender: z.string(),
                affection: z.number(), trust: z.number(), stage: z.string(), stageLabel: z.string(),
                birthdayInDays: z.number(), contactAdded: z.boolean(),
              })),
          gifts: z.array(z.object({
                id: z.string(), name: z.string(), price: z.number(), desc: z.string(), minorOk: z.boolean(),
              })),
        }),
      async handler(ctx, args) {
        const db = ctx.db<typeof schema>();
        const { save, player} = await loadSaveAndPlayer(ctx, args.saveId);
        const day = dayIndex(player.gameMinute);
        const rows = await db.select().from(schema.npcStates)
        .where(and(eq(schema.npcStates.saveId, args.saveId), eq(schema.npcStates.met, 1)))
        .orderBy(desc(schema.npcStates.affection))
        .limit(50);
        return {
          people: rows.map((row) => {
              const flags = parseJson<Record<string, unknown>>(row.flags, {});
              const profile = generateNpcProfile(save.seed, row.npcId, guessDistrictId(row.npcId, flags));
              const stage = relationStageOf(row.affection, profile.age);
              return {
                npcId: row.npcId, name: profile.name, age: profile.age, gender: profile.gender,
                affection: row.affection, trust: row.trust,
                stage, stageLabel: STAGE_LABELS[stage],
                birthdayInDays: daysUntilBirthday(save.seed, row.npcId, day),
                contactAdded: flags.contact_added === true,
              };
            }),
          gifts: GIFTS.map((g) => ({
                id: g.id, name: g.name, price: g.price, desc: g.desc, minorOk: g.minorOk,
              })),
        };
      },
    }),


  confirmPlotChoice: defineAction({
    description:
      "剧情关键抉择确认卡（Wave48）：条件达标后挂起的待确认阶段，玩家选定后服务端复核条件与成人门槛（双方成年+成人模式+自愿推进）才推进；复核不过不推进。AI 无此通道，不能自行推进阶段。",
    request: z.object({
      saveId: z.number().int().positive(),
      npcId: z.string().trim().min(1).max(80),
      optionId: z.string().trim().min(1).max(80),
    }),
    response: z.object({
      advanced: z.boolean(),
      message: z.string(),
      plot: plotViewShape,
    }),
    async handler(ctx, args) {
      const { save, player } = await loadSaveAndPlayer(ctx, args.saveId);
      const runtime = await loadPlotRuntime(ctx, player, args.npcId);
      if (!runtime) throw new Error("这个人没有进行中的剧情。");
      const evalCtx = await buildPlotEvalContext(ctx, save, player, runtime);
      const result = confirmPlotChoiceRule(
        runtime.def, runtime.state, evalCtx, args.optionId, dayIndex(player.gameMinute),
      );
      if (!result.advancedTo) {
        return {
          advanced: false,
          message: "现在还不能做这个决定。",
          plot: plotViewOf(runtime.def, runtime.state),
        };
      }
      const notice = await persistPlotAdvance(ctx, player, runtime, result, result.option?.flag);
      runtime.state = result.state;
      return {
        advanced: true,
        message: notice ?? `与${runtime.npcDef.name}的关系有了新进展：${result.advancedTo.title}。`,
        plot: plotViewOf(runtime.def, runtime.state),
      };
    },
  }),

  giveGift: defineAction({
      description:
      "当面送礼：礼物须先买入背包（item_gift_<giftId>），且 NPC 须在玩家当前场景当面送出，消耗背包礼物不扣款；送对偏好翻倍，生日当天额外+5，每天每人限一次。未成年只收普通礼物且关系封顶朋友。App 内无送礼入口。",
      request: z.object({
          saveId: z.number().int().positive(),
          npcId: z.string().trim().min(1).max(80),
          giftId: z.string().trim().min(1).max(40),
        }),
      response: z.object({
          message: z.string(), money: z.number(), affection: z.number(),
          stageLabel: z.string(), milestone: z.string(), giftedToday: z.boolean(),
          /** Wave48 剧情推进提示（无推进为 null） */
          plotNotice: z.string().nullable(),
        }),
      async handler(ctx, args) {
        const db = ctx.db<typeof schema>();
        const { save, player} = await loadSaveAndPlayer(ctx, args.saveId);
        const gift = giftOf(args.giftId);
        if (!gift) throw new Error("没有这件礼物。");
        const [row] = await db.select().from(schema.npcStates)
        .where(and(eq(schema.npcStates.saveId, args.saveId), eq(schema.npcStates.npcId, args.npcId))).limit(1);
        if (!row || row.met!== 1) throw new Error("还没认识这个人，先去聊聊再送礼。");
        const npcFlags = parseJson<Record<string, unknown>>(row.flags, {});
        const profile = generateNpcProfile(save.seed, args.npcId, guessDistrictId(args.npcId, npcFlags));
        if (profile.age < 18 &&!gift.minorOk) {
          throw new Error(`未成年只适合送普通礼物（零食/书/玩偶），${gift.name}不合适。`);
        }
        const day = dayIndex(player.gameMinute);
        if (npcFlags.lastGiftDay === day) throw new Error(`今天已经给${profile.name}送过礼物了，明天再说。`);
        // Wave 37 当面送：NPC 须在玩家当前场景（Wave48 含剧情轨迹覆写调整）
        const presence = getScenePresence(save.seed, player.currentSceneId, player.gameMinute);
        presence.people = await applyPlotOverridesToPeople(
          ctx, save, player, player.currentSceneId, player.gameMinute, presence.people,
        );
        if (!presence.people.some((person) => person.npcId === args.npcId)) {
          throw new Error(`${profile.name}不在这里，送礼要当面送。`);
        }
        const giftItemId = `item_gift_${gift.id}`;
        const invRows = await db.select().from(schema.inventory)
          .where(and(eq(schema.inventory.saveId, args.saveId), eq(schema.inventory.itemId, giftItemId)));
        const invRow = invRows.find((r) => r.qty > 0);
        if (!invRow) throw new Error(`背包里没有${gift.name}，先去商场/超市买入背包再当面送。`);
        const result = giftAffection(save.seed, args.npcId, gift, day);
        const prevStage = relationStageOf(row.affection, profile.age);
        let affection = row.affection + result.affection;
        let trust = row.trust + (result.favorite? 2: 1);
        const stage = relationStageOf(affection, profile.age);
        let milestone = "";
        if (stageRank(stage) > stageRank(prevStage)) {
          const event = milestoneEvent(save.seed, args.npcId, profile.name, stage);
          if (event) {
            affection += event.affectionBonus;
            trust += event.trustBonus;
            milestone = event.text;
          }
        }
        // Wave46：好感/信任统一钳制 0–100
        affection = Math.max(0, Math.min(100, affection));
        trust = Math.max(0, Math.min(100, trust));
        npcFlags.lastGiftDay = day;
        await db.update(schema.npcStates)
        .set({ affection, trust, flags: JSON.stringify(npcFlags), updatedAt: nowMs()})
        .where(eq(schema.npcStates.id, row.id));
        const flags = parseJson<Record<string, unknown>>(player.flags, {});
        const relStages = flags.relStages && typeof flags.relStages === "object"
        ? {...(flags.relStages as Record<string, string>)}: {};
        relStages[args.npcId] = relationStageOf(affection, profile.age);
        flags.relStages = relStages;
        await db.update(schema.inventory).set({ qty: invRow.qty - 1 }).where(eq(schema.inventory.id, invRow.id));
        await db.update(schema.players)
        .set({ flags: JSON.stringify(flags)})
        .where(eq(schema.players.id, player.id));
        await db.insert(schema.eventLog).values({
            saveId: args.saveId, gameMinute: player.gameMinute, type: "gift",
            text: `送${profile.name}${gift.name}，好感 +${result.affection}${result.birthday? "（生日）": ""}${result.favorite? "（正中喜好）": ""}`,
            dataJson: JSON.stringify({ npcId: args.npcId, giftId: gift.id, delta: 0 }),
          });
        if (milestone) {
          await notify(ctx, args.saveId, "relationship", `${milestone}`, "roster");
        }
        // Wave48 剧情框架：送礼触发点求值（gift，好感已落账）
        const plotCheck = await checkPlotTrigger(ctx, args.saveId, args.npcId, "gift");
        ctx.invalidateQueries();
        const finalStage = relationStageOf(affection, profile.age);
        return {
          message: `${profile.name}收下${gift.name}，${result.favorite? "眼睛一下子亮了，正是她/他喜欢的": "笑着道了谢"}${result.birthday? "，生日快乐的祝福让气氛格外好": ""}。好感 +${result.affection}，现在是${STAGE_LABELS[finalStage]}。`,
          money: player.money,
          affection,
          stageLabel: STAGE_LABELS[finalStage],
          milestone,
          giftedToday: true,
          plotNotice: plotCheck.notice,
        };
      },
    }),

} satisfies ActionsModule;

/** 自由扮演底部的快捷短语（只是快捷入口，输入框永远支持自由输入） */
function buildSuggestions(state: StoryState): string[] {
  const npcsHere = Object.values(state.npcs).filter((n) => n.loc === state.player.loc);
  const out: string[] = [];
  const target = npcsHere[0];
  if (target) {
    const ta = target.gender === "f" ? "她" : "他";
    out.push("聊两句", `问${ta}在忙什么`, `夸${ta}一下`);
    if (target.age >= 18) out.push("可以加个微信吗", `请${ta}喝杯奶茶`);
    if (!target.condition.conscious) out.push(`等${ta}醒来`);
  }
  return [...new Set(out)].slice(0, 9);
}
export type Actions = typeof Actions;
