// 临江日常 · 服务端 actions（Muse 空间形态：React 页面 ↔ actions ↔ SQLite/Drizzle）
//
// 分工（结构保证）：
// - 规则引擎（server/src/engine/story）负责判定、掷骰、数值、位置、记忆事实、治安；
// - AI 只做两件事：① 结算后把本回合写成 Galgame 分页文字（narration / purpose=story_turn）；
//   ② 可选写一句 ≤60 字的记忆短句（必须通过事实校验）。AI 不能改任何数值或状态。
// - AI 接入只用固定三接口：enqueue（内部入队）/ getPendingAiRequests（Muse 轮询认领）/ submitAiResult（Muse 写回）。
//   120 秒超时或校验不通过 → 页面继续显示模板页，离线可玩。
// - 剧情每一步都站在真实地图锚点（content/world.ts）上；exitStory 时玩家落回最近的真实场景。

import { defineAction, z, type ActionsModule, type Ctx } from "@hatch/space-sdk";
import { and, asc, desc, eq, inArray } from "drizzle-orm";
import * as schema from "./schema.ts";
import { Rng } from "./engine/rng.ts";
import { dayIndex, formatDayTime } from "./engine/time.ts";
import { ANCHORS, SCENES } from "./content/world.ts";
import { ITEMS } from "./content/items.ts";
import { BILL_LABELS, PLAYER_HOME_SCENE_ID, PLAYER_HOUSING_ID, STARTING_MONEY, WAIT_OPTIONS } from "./content/balance.ts";
import { foodOf, foodsAtScene } from "./content/food.ts";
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
import { avatarIdOf, generateNpcProfile, type NpcProfile } from "./engine/npc/profile.ts";
import { getScenePresence, glowOf } from "./engine/npc/presence.ts";
import { districtLabel, travelOptionsFrom, walkMinutes } from "./engine/movement.ts";
import { buildExportSummary } from "./engine/settings.ts";
import { DISTRICTS, MAP_LANDMARKS, MAP_TILE_COUNT, districtOf, hotspotsOf, sceneCountOf } from "./content/map.ts";
import { SEED_ASSETS } from "./content/seedAssets.ts";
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
  HARD_VERBS,
  memoryKindOfSocial,
  sanitizeSocial,
  SOFT_KIND_LABEL,
  validateFreeTurnResult,
  type HardProposal,
} from "./engine/story/freeform.ts";
import { formatMemoriesForPrompt, validateMemorySentence } from "./engine/story/memory.ts";
import {
  buildChatInstructions,
  CHAT_PLAYER_TEXT_MAX,
  CHAT_REPLY_MAX_CHARS,
  CHAT_REPLY_TIMEOUT_SEC,
  templateChatReply,
  validateChatReplyResult,
} from "./engine/chat.ts";
import {
  runDueFollowUps,
  scheduleCrimeFollowUps,
  type CrimeFollowUp,
} from "./engine/story/followups.ts";
import {
  advancePoliceDay,
  assessCrime,
  DISTRICT_POLICE,
  getPoliceProfile,
  type CaseFile,
  type CaseStatus,
  type SeverityTier,
} from "./engine/story/police.ts";
import type {
  CrimeDraft,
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

const HARD_VERB_SET = new Set<string>(HARD_VERBS);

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
  // Wave 5：剧情推进时间后处理到期的受害者醒来/被发现后续
  await runDueFollowUps(ctx, saveId, state.minute);
}

function npcConditionFlags(state: StoryState, npcId: string): Record<string, unknown> {
  const npc = state.npcs[npcId];
  if (!npc) return {};
  return {
    story: {
      loc: npc.loc,
      anchorName: state.anchors[npc.loc]?.name ?? npc.loc,
      conscious: npc.condition.conscious,
      restrained: npc.condition.restrained,
      hidden: npc.condition.hidden,
      wakeAtMinute: npc.condition.wakeAtMinute,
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
      condition: {
        conscious: n.condition.conscious,
        restrained: n.condition.restrained,
        hidden: n.condition.hidden,
        wakeAtMinute: n.condition.wakeAtMinute,
      },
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

async function loadSaveAndPlayer(ctx: Ctx, saveId: number) {
  const db = ctx.db<typeof schema>();
  const [save] = await db.select().from(schema.saves).where(eq(schema.saves.id, saveId)).limit(1);
  if (!save) throw new Error("存档不存在。");
  const [player] = await db.select().from(schema.players).where(eq(schema.players.saveId, saveId)).limit(1);
  if (!player) throw new Error("存档里没有主角数据。");
  return { save, player };
}

type SaveRow = typeof schema.saves.$inferSelect;
type PlayerRow = typeof schema.players.$inferSelect;
type BillRow = typeof schema.bills.$inferSelect;

/** 旧存档 home_scene_id 为空时回填玩家住处（Wave 1） */
async function ensureHome(ctx: Ctx, player: PlayerRow): Promise<PlayerRow> {
  if (player.homeSceneId && SCENES[player.homeSceneId]) return player;
  const db = ctx.db<typeof schema>();
  const housingId = player.housingId ?? PLAYER_HOUSING_ID;
  await db
    .update(schema.players)
    .set({ homeSceneId: PLAYER_HOME_SCENE_ID, housingId })
    .where(eq(schema.players.id, player.id));
  return { ...player, homeSceneId: PLAYER_HOME_SCENE_ID, housingId };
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
    dueText: `第${row.dueGameDay + 1}天到期`,
    status: row.status,
    autoPay: row.autoPay !== 0,
  };
}

async function billsSummaryOf(ctx: Ctx, save: SaveRow, currentDay: number) {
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
    nextDueAmount: billScheduleForDay(save.seed, 0, nextDueDay).reduce((s, b) => s + b.amount, 0),
  };
}

async function notify(ctx: Ctx, saveId: number, kind: string, text: string, target: string | null = null) {
  const db = ctx.db<typeof schema>();
  await db.insert(schema.notifications).values({ saveId, kind, target, text });
}

/** 治安日结一日的落库（settlePoliceDay 与跨天 rollover 共用） */
async function settlePoliceForDay(ctx: Ctx, save: SaveRow, day: number, logMinute: number) {
  const db = ctx.db<typeof schema>();
  const rows = await db
    .select()
    .from(schema.policeCases)
    .where(
      and(
        eq(schema.policeCases.saveId, save.id),
        inArray(schema.policeCases.status, ["registered", "active", "taskforce"]),
      ),
    );
  if (rows.length === 0) return { processed: 0, newlySolved: [] as Array<{ id: string; label: string; note: string }>, notices: [] as string[] };
  const before = new Map(rows.map((r) => [r.id, r]));
  const result = advancePoliceDay(rows.map(rowToCaseFile), DISTRICT_POLICE, save.seed, day);
  for (const c of result.cases) {
    const old = before.get(c.id);
    if (!old) continue;
    const nextSolvedAt = c.solvedAtMinute ?? null;
    const changed =
      old.status !== c.status ||
      old.accepted !== (c.accepted ? 1 : 0) ||
      old.evidence !== c.evidence ||
      old.progress !== c.progress ||
      old.assignedToday !== (c.assignedToday ? 1 : 0) ||
      old.lastUpdatedMinute !== c.lastUpdatedMinute ||
      old.solvedAtMinute !== nextSolvedAt ||
      old.note !== c.note;
    if (!changed) continue;
    await db
      .update(schema.policeCases)
      .set({
        status: c.status,
        accepted: c.accepted ? 1 : 0,
        evidence: c.evidence,
        progress: c.progress,
        assignedToday: c.assignedToday ? 1 : 0,
        lastUpdatedMinute: c.lastUpdatedMinute,
        solvedAtMinute: nextSolvedAt,
        note: c.note,
      })
      .where(eq(schema.policeCases.id, c.id));
  }
  // Wave 5：悬案（closed）通知 + 破案通缉标记（本游戏案件嫌疑均指向玩家）
  const notices = [...result.notices];
  for (const c of result.cases) {
    const old = before.get(c.id);
    if (old && old.status !== "closed" && c.status === "closed") {
      notices.push(`【警务通报】${c.crime.label} 线索中断，案件暂时搁置（悬案）。`);
    }
  }
  if (result.newlySolved.length > 0) {
    const [playerRow] = await db.select().from(schema.players).where(eq(schema.players.saveId, save.id)).limit(1);
    if (playerRow) {
      const pflags = parseJson<Record<string, unknown>>(playerRow.flags, {});
      const solved = result.newlySolved[result.newlySolved.length - 1]!;
      pflags.wanted = { caseId: solved.id, sinceMinute: logMinute, level: solved.tier };
      await db.update(schema.players).set({ flags: JSON.stringify(pflags) }).where(eq(schema.players.id, playerRow.id));
      notices.push("警方已锁定嫌疑人，你被通缉了。");
    }
  }
  for (const notice of notices) {
    await notify(ctx, save.id, "police", notice, "police");
    await db.insert(schema.eventLog).values({
      saveId: save.id,
      gameMinute: logMinute,
      type: "police_notice",
      text: notice,
      dataJson: JSON.stringify({ day }),
    });
  }
  return {
    processed: result.cases.length,
    newlySolved: result.newlySolved.map((c) => ({ id: c.id, label: c.crime.label, note: c.note })),
    notices,
  };
}

export interface RolloverResult {
  bills: Array<{ kind: string; amount: number; paid: boolean }>;
  notifications: string[];
  reputationDelta: number;
}

/**
 * 跨天统一入口（Wave 1）：每跨过一个 0 点，对每个新 day 依次
 * 生成账期账单并自动扣/逾期 → 逾期声誉罚 → 治安日结 → 清 talkCountToday → 写通知。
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

    // 账期账单（房租/水电/话费）：同 kind 同日已生成过则不重复
    for (const draft of billScheduleForDay(save.seed, 0, day)) {
      const existing = billRows.find((r) => r.kind === draft.kind && r.dueGameDay === day);
      if (existing && existing.status === "paid") continue;
      if (existing && existing.status === "overdue") continue;
      await generateBill(draft.kind, draft.amount, existing?.id);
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

    // 治安日结
    const police = await settlePoliceForDay(ctx, save, day, minuteAfter);
    out.notifications.push(...police.notices);
  }

  // 新的一天：清当日对话计数
  await db
    .update(schema.npcStates)
    .set({ talkCountToday: 0, updatedAt: nowMs() })
    .where(eq(schema.npcStates.saveId, saveId));

  if (money !== player.money || reputation !== player.reputation) {
    await db.update(schema.players).set({ money, reputation }).where(eq(schema.players.id, player.id));
  }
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
  // Wave 5：同日推进跨过醒来/发现时刻也要触发后续链
  rollover.notifications.push(...(await runDueFollowUps(ctx, saveId, minuteAfter)));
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
  ctx.invalidateQueries();
  return { target, fresh, rollover, vehicleAfter };
}

/** 名册补档案时猜片区（npc_states 不存片区；作者/固定角色档案自带 districtId） */
function guessDistrictId(npcId: string, flags: Record<string, unknown>): string {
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

function storyCaseId(baseId: string, turnId: number): string {
  return `${baseId}__t${turnId}`;
}

function rowToCaseFile(row: typeof schema.policeCases.$inferSelect): CaseFile {
  const crime = parseJson<CrimeDraft>(row.crimeJson, {
    id: row.id,
    kind: "other",
    label: row.label,
    districtId: row.districtId,
    sceneId: "",
    anchorId: "",
    weapon: false,
    injuries: "none",
    stolenAmount: 0,
    timeMinute: row.createdAtMinute,
    notes: [],
  });
  const file: CaseFile = {
    id: row.id,
    crime,
    districtId: row.districtId,
    severity: row.severity,
    tier: row.tier as SeverityTier,
    reported: row.reported !== 0,
    reportedBy: (row.reportedBy ?? null) as CaseFile["reportedBy"],
    accepted: row.accepted !== 0,
    status: row.status as CaseStatus,
    evidence: row.evidence,
    progress: row.progress,
    assignedToday: row.assignedToday !== 0,
    createdAtMinute: row.createdAtMinute,
    lastUpdatedMinute: row.lastUpdatedMinute,
    note: row.note,
  };
  if (row.solvedAtMinute !== null) file.solvedAtMinute = row.solvedAtMinute;
  return file;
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
  input: { saveId: number; npcId: string; replyTo: number; text: string; minute: number; source: "ai" | "template"; requestId?: number },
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
const conditionShape = z.object({
  conscious: z.boolean(),
  restrained: z.boolean(),
  hidden: z.boolean(),
  wakeAtMinute: z.number().nullable(),
});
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

export const Actions = {
  // -----------------------------------------------------------------------
  // 存档 / 世界入口
  // -----------------------------------------------------------------------

  createSave: defineAction({
    description: "新建存档与主角（第 1 天 08:00，起点老城·站前商业街）。",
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
          homeSceneId: PLAYER_HOME_SCENE_ID,
          housingId: PLAYER_HOUSING_ID,
        })
        .returning();
      if (!player) throw new Error("创建主角失败。");
      await db.insert(schema.sceneStates).values({
        saveId: save.id,
        sceneId: startSceneId,
        visited: 1,
        lastEnteredAt: nowMs(),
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
    description: "读取一个存档的主角概况、当前场景、存量治安案件数，供主界面显示。Wave 1 扩展 hungry/exhausted、home、billsSummary。",
    request: z.object({ saveId: z.number().int().positive() }),
    response: z.object({
      save: z.object({ saveId: z.number(), name: z.string(), seed: z.string(), slot: z.number(), adultMode: z.boolean() }),
      settings: z.object({ adultMode: z.boolean() }),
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
        hungry: z.boolean(),
        exhausted: z.boolean(),
        wanted: z.boolean(),
      }),
      unreadNotifications: z.number(),
      police: z.object({ activeCases: z.number(), solvedCases: z.number() }),
      home: z.object({ homeSceneId: z.string(), homeSceneName: z.string() }),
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
      const flags = parseJson<Record<string, unknown>>(player.flags, {});
      const injuries = Array.isArray(flags.injuries) ? (flags.injuries as string[]) : [];
      const policeRows = await db.select().from(schema.policeCases).where(eq(schema.policeCases.saveId, args.saveId));
      const activeCases = policeRows.filter((r) => ["registered", "active", "taskforce"].includes(r.status)).length;
      const solvedCases = policeRows.filter((r) => r.status === "solved").length;
      const homeSceneId = player.homeSceneId ?? PLAYER_HOME_SCENE_ID;
      const notifRows = await db
        .select({ read: schema.notifications.read })
        .from(schema.notifications)
        .where(eq(schema.notifications.saveId, args.saveId));
      return {
        save: { saveId: save.id, name: save.name, seed: save.seed, slot: save.slot, adultMode: save.adultMode === 1 },
        settings: { adultMode: save.adultMode === 1 },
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
          ...needFlags(player.satiety, player.energy),
          wanted: Boolean(flags.wanted),
        },
        unreadNotifications: notifRows.filter((r) => r.read === 0).length,
        police: { activeCases, solvedCases },
        home: { homeSceneId, homeSceneName: sceneName(homeSceneId) },
        billsSummary: await billsSummaryOf(ctx, save, dayIndex(player.gameMinute)),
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
          role: z.string(),
          pinned: z.boolean(),
          met: z.boolean(),
          affection: z.number(),
          familiarity: z.number(),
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
      const stateRows = await db
        .select()
        .from(schema.npcStates)
        .where(eq(schema.npcStates.saveId, args.saveId));
      const stateByNpc = new Map(stateRows.map((row) => [row.npcId, row]));
      const people = presence.people.map((person) => {
        const st = stateByNpc.get(person.npcId);
        return {
          ...person,
          met: st ? st.met !== 0 : false,
          affection: st?.affection ?? 0,
          familiarity: st?.familiarity ?? 0,
        };
      });
      return {
        sceneId,
        sceneName: scene.name,
        sceneType: scene.type,
        timeText: formatDayTime(player.gameMinute),
        capacity: presence.capacity,
        candidateCount: presence.presentCandidates,
        fixedCount: presence.fixedCount,
        overflow: presence.overflow,
        people,
      };
    },
  }),

  listTravelOptions: defineAction({
    description:
      "场景页「去哪儿」快捷列表：返回从当前场景出发最近的 36 个可步行前往场景（同片区优先、耗时短的优先）与目的地总数；全量 439 个目的地经片区地图热点进入，任意场景可用 listTransportPlans 查五种交通。",
    request: z.object({ saveId: z.number().int().positive() }),
    response: z.object({
      currentSceneId: z.string(),
      currentSceneName: z.string(),
      totalOptions: z.number(),
      options: z.array(
        z.object({
          sceneId: z.string(),
          name: z.string(),
          districtName: z.string(),
          minutes: z.number(),
          sameDistrict: z.boolean(),
          visited: z.boolean(),
        }),
      ),
    }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const { player } = await loadSaveAndPlayer(ctx, args.saveId);
      const current = SCENES[player.currentSceneId];
      const rows = await db
        .select({ sceneId: schema.sceneStates.sceneId, visited: schema.sceneStates.visited })
        .from(schema.sceneStates)
        .where(eq(schema.sceneStates.saveId, args.saveId));
      const visitedSet = new Set(rows.filter((r) => r.visited !== 0).map((r) => r.sceneId));
      const allOptions = travelOptionsFrom(player.currentSceneId);
      const options = allOptions.slice(0, 36).map((o) => ({
        sceneId: o.sceneId,
        name: o.name,
        districtName: o.districtName,
        minutes: o.minutes,
        sameDistrict: o.sameDistrict,
        visited: visitedSet.has(o.sceneId),
      }));
      return {
        currentSceneId: player.currentSceneId,
        currentSceneName: current?.name ?? player.currentSceneId,
        totalOptions: allOptions.length,
        options,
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
      const minutes = walkMinutes(player.currentSceneId, target.id);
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
      const { vehicleRows } = await loadVehiclesAndLoans(ctx, args.saveId);
      const result = transportPlans(player.currentSceneId, target.id, {
        gameMinute: player.gameMinute,
        money: player.money,
        ebikeBattery: bestVehicleOfKind(vehicleRows, "ebike")?.batteryOrFuel ?? null,
        carFuel: bestVehicleOfKind(vehicleRows, "car")?.batteryOrFuel ?? null,
      });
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
    description: "在家（合租小屋）或宿舍睡觉：睡到下一个 07:00，恢复精力/心情/健康，触发跨天账单与治安结算。",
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
      const atHome = player.currentSceneId === player.homeSceneId;
      const atDorm = scene?.type === "dormitory";
      if (!atHome && !atDorm) {
        throw new Error(`只能在家里或宿舍睡觉。先回${sceneName(player.homeSceneId ?? PLAYER_HOME_SCENE_ID)}吧。`);
      }
      const plan = sleepPlan(player.gameMinute);
      const recovered = applySleepRecovery({
        satiety: player.satiety,
        energy: player.energy,
        mood: player.mood,
        health: player.health,
      });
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
    description: "钱包：现金、账单（含逾期）、最近流水（event_log）、贷款概览。",
    request: z.object({ saveId: z.number().int().positive() }),
    response: z.object({
      money: z.number(),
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
            inArray(schema.eventLog.type, ["eat", "travel", "bill_paid", "bill_overdue", "purchase", "sleep"]),
          ),
        )
        .orderBy(desc(schema.eventLog.id))
        .limit(50);
      const loanRows = await db.select().from(schema.loans).where(eq(schema.loans.saveId, args.saveId));
      return {
        money: player.money,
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
            return {
              itemId: r.itemId,
              name: def?.name ?? food?.name ?? r.itemId,
              desc: def?.desc ?? (food ? `可食用：饱食 +${food.satiety}` : "一件随身物品。"),
              type: def?.type ?? (food ? "food" : "misc"),
              qty: r.qty,
              usable: !!food,
              meta: parseJson<Record<string, unknown>>(r.metaJson, {}),
            };
          }),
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
          affection: z.number(),
          trust: z.number(),
          met: z.boolean(),
          contactAdded: z.boolean(),
          knownClues: z.array(z.string()),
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
          avatarId: avatarIdOf(save.seed, row.npcId, profile.gender, profile.age),
          affection: row.affection,
          trust: row.trust,
          met: true,
          contactAdded: flags.contact_added === true,
          knownClues,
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

  // -----------------------------------------------------------------------
  // 地图（Wave 3）：城市大地图 + 片区热点；前往复用 listTransportPlans/travelWith
  // -----------------------------------------------------------------------

  getCityMap: defineAction({
    description: "城市大地图：7 片区徽标（坐标/颜色/是否开放/场景数/玩家所在片区）+ 2 地标，拼图 9 块。",
    request: z.object({ saveId: z.number().int().positive() }),
    response: z.object({
      districts: z.array(
        z.object({
          id: z.string(),
          name: z.string(),
          x: z.number(),
          y: z.number(),
          color: z.string(),
          tile: z.number(),
          available: z.boolean(),
          sceneCount: z.number(),
          current: z.boolean(),
        }),
      ),
      landmarks: z.array(z.object({ name: z.string(), x: z.number(), y: z.number() })),
      playerDistrictId: z.string(),
      tileCount: z.number(),
    }),
    async handler(ctx, args) {
      const { player } = await loadSaveAndPlayer(ctx, args.saveId);
      const playerDistrictId = SCENES[player.currentSceneId]?.districtId ?? "oldtown";
      return {
        districts: DISTRICTS.map((d) => ({
          id: d.id,
          name: d.name,
          x: d.x,
          y: d.y,
          color: d.color,
          tile: d.tile,
          available: d.available,
          sceneCount: sceneCountOf(d.id),
          current: d.id === playerDistrictId,
        })),
        landmarks: MAP_LANDMARKS.map((l) => ({ ...l })),
        playerDistrictId,
        tileCount: MAP_TILE_COUNT,
      };
    },
  }),

  getDistrictMap: defineAction({
    description: "片区地图：七片区全部开放，返回该片区全部场景热点（坐标/类型/主要热点标记/是否到访/是否当前所在），前端默认只显示主要热点并可按类型筛选。",
    request: z.object({
      saveId: z.number().int().positive(),
      districtId: z.string().trim().min(1).max(40),
    }),
    response: z.object({
      district: z.object({
        id: z.string(),
        name: z.string(),
        color: z.string(),
        available: z.boolean(),
      }),
      hotspots: z.array(
        z.object({
          sceneId: z.string(),
          name: z.string(),
          x: z.number(),
          y: z.number(),
          type: z.string(),
          major: z.boolean(),
          visited: z.boolean(),
          current: z.boolean(),
        }),
      ),
    }),
    async handler(ctx, args) {
      const district = districtOf(args.districtId);
      if (!district) throw new Error("片区不存在。");
      const db = ctx.db<typeof schema>();
      const { player } = await loadSaveAndPlayer(ctx, args.saveId);
      if (!district.available) {
        return {
          district: { id: district.id, name: district.name, color: district.color, available: false },
          hotspots: [],
        };
      }
      const rows = await db
        .select({ sceneId: schema.sceneStates.sceneId, visited: schema.sceneStates.visited })
        .from(schema.sceneStates)
        .where(eq(schema.sceneStates.saveId, args.saveId));
      const visitedSet = new Set(rows.filter((r) => r.visited !== 0).map((r) => r.sceneId));
      const hotspots = hotspotsOf(district.id)
        .filter((h) => SCENES[h.sceneId])
        .map((h) => {
          const scene = SCENES[h.sceneId]!;
          return {
            sceneId: scene.id,
            name: scene.name,
            x: h.x,
            y: h.y,
            type: scene.type,
            major: h.major,
            visited: visitedSet.has(scene.id) || scene.id === player.currentSceneId,
            current: scene.id === player.currentSceneId,
          };
        });
      return {
        district: { id: district.id, name: district.name, color: district.color, available: true },
        hotspots,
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
                avatarId: avatarIdOf(save.seed, npc.id, npc.gender, npc.age),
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
          avatarId: avatarIdOf(save.seed, targetNpc.id, targetNpc.gender, targetNpc.age),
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
            avatarId: avatarIdOf(saveRow?.seed ?? "", npc.id, npc.gender, npc.age),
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
      "自由扮演主入口：玩家随便输入一句话。命中本地硬动作（威胁/打人/抢钱/翻找/跟随/控制/藏匿/搬动/递物/用物）→ 直接返回行动确认卡（秒出、不建回合）；其余一切输入一律建回合并入队 AI 自由演出（AI 理解并写 1–5 页 + social/hard 提议），AI 离线时用兜底短页而不是“没听明白”。",
    request: z.object({
      sessionId: z.string().trim().min(1).max(80),
      text: z.string().trim().min(1).max(500),
    }),
    response: z.object({
      mode: z.enum(["hard_confirm", "ai_pending"]),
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

      // 1) 本地硬动作 → 秒出确认卡（不建回合、不消耗 AI）
      const parsed = parseIntent(args.text, state);
      if (parsed.ok && parsed.intent && HARD_VERB_SET.has(parsed.intent.verb)) {
        const preview = previewAction(state, parsed.intent);
        if (preview.legal) {
          const nextState: SessionState = {
            ...state,
            pending: { text: args.text, intent: parsed.intent, proposedAtMinute: state.minute },
          };
          await db
            .update(schema.storySessions)
            .set({ stateJson: JSON.stringify(nextState), updatedAt: nowMs() })
            .where(eq(schema.storySessions.id, args.sessionId));
          return {
            mode: "hard_confirm" as const,
            sessionId: args.sessionId,
            turnId: null,
            turnNo: null,
            playerText: args.text,
            pages: [],
            pagesSource: "template",
            aiRequestId: null,
            timeoutSec: STORY_TURN_TIMEOUT_SEC,
            timeText: formatDayTime(state.minute),
            minute: state.minute,
            pendingAction: proposalOf(args.text, parsed.intent, preview),
            suggestions,
          };
        }
      }

      // 2) 其余输入一律交给 AI 自由演出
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
      const recentRows = await db
        .select()
        .from(schema.storyTurns)
        .where(eq(schema.storyTurns.sessionId, args.sessionId))
        .orderBy(desc(schema.storyTurns.turnNo))
        .limit(4);
      const recentTurns = recentRows
        .filter((t) => t.id !== turnRow.id)
        .reverse()
        .map((t) => {
          const aiP = parseJson<string[]>(t.aiPagesJson, []);
          const tp = parseJson<string[]>(t.templatePagesJson, []);
          const arr = t.pagesSource === "ai" && aiP.length > 0 ? aiP : tp;
          const last = arr[arr.length - 1] ?? "";
          return { player: t.playerText.slice(0, 120), npc: last.slice(0, 90) };
        });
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
      const payload = buildFreeTurnPayload({
        saveId: session.saveId,
        sessionId: args.sessionId,
        turnId: turnRow.id,
        turnNo,
        playerName: player.name,
        npc,
        relationship: relation,
        sceneName: sceneName(curAnchor?.sceneId ?? session.sceneId),
        anchorName: curAnchor?.name ?? anchorName(state.player.loc),
        timeText: formatDayTime(state.minute),
        nearby,
        memories: formatMemoriesForPrompt(memoryRecords, 5),
        recentTurns,
        playerText: args.text,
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
      "页面启用自有 API 时认领某回合的 AI 任务：仅当请求仍为 pending 时原子认领并返回 payload/instructions；页面直连自有 API 后用 submitAiResult 写回。走 Muse 钩子时无需调用。",
    request: z.object({
      sessionId: z.string().trim().min(1).max(80),
      turnId: z.number().int().positive(),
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
      const [turn] = await db
        .select()
        .from(schema.storyTurns)
        .where(and(eq(schema.storyTurns.id, args.turnId), eq(schema.storyTurns.sessionId, args.sessionId)))
        .limit(1);
      if (!turn) return { available: false, status: "no_turn", requestId: null, idempotencyKey: null };
      const key = `story_turn:${args.sessionId}:${turn.turnNo}`;
      const [req] = await db
        .select()
        .from(schema.aiRequests)
        .where(eq(schema.aiRequests.idempotencyKey, key))
        .limit(1);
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
      police: z.object({ reported: z.boolean(), accepted: z.boolean(), note: z.string() }).optional(),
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

      // 3) 治安：犯罪草稿交 assessCrime（弱警力规则），有人报警才建卷宗
      let policeInfo: { reported: boolean; accepted: boolean; note: string } | undefined;
      let createdCaseId: string | null = null;
      if (resolution.crime) {
        const profile = getPoliceProfile(resolution.crime.districtId);
        const disposition = assessCrime(resolution.crime, profile, save.seed);
        policeInfo = {
          reported: disposition.reported,
          accepted: disposition.accepted,
          note: disposition.note,
        };
        if (disposition.caseFile) {
          const cf = disposition.caseFile;
          let caseId = storyCaseId(cf.id, turnRow.id);
          const [dupe] = await db
            .select({ id: schema.policeCases.id })
            .from(schema.policeCases)
            .where(eq(schema.policeCases.id, caseId))
            .limit(1);
          if (dupe) caseId = `${caseId}_${randomId("x")}`;
          createdCaseId = caseId;
          await db.insert(schema.policeCases).values({
            id: caseId,
            saveId: session.saveId,
            districtId: cf.districtId,
            kind: resolution.crime.kind,
            label: resolution.crime.label,
            severity: cf.severity,
            tier: cf.tier,
            status: cf.status,
            reported: cf.reported ? 1 : 0,
            reportedBy: cf.reportedBy ?? null,
            accepted: cf.accepted ? 1 : 0,
            evidence: cf.evidence,
            progress: cf.progress,
            assignedToday: cf.assignedToday ? 1 : 0,
            crimeJson: JSON.stringify(resolution.crime),
            createdAtMinute: cf.createdAtMinute,
            lastUpdatedMinute: cf.lastUpdatedMinute,
            solvedAtMinute: cf.solvedAtMinute ?? null,
            note: cf.note,
          });
        }
        await db.insert(schema.eventLog).values({
          saveId: session.saveId,
          gameMinute: nextState.minute,
          type: disposition.caseFile ? "police_case" : "crime_unreported",
          text: disposition.note,
          dataJson: JSON.stringify({
            crimeKind: resolution.crime.kind,
            label: resolution.crime.label,
            reported: disposition.reported,
            accepted: disposition.accepted,
            status: disposition.status,
            caseId: disposition.caseFile?.id ?? null,
          }),
        });
      }

      // 3.5) Wave 5 犯罪后续链排程：受害者昏迷/被藏匿 → 醒来/被发现事项记入 flags.followUps
      {
        const victimId = resolution.crime?.victimNpcId ?? session.npcId;
        const victim = nextState.npcs[victimId];
        if (victim && (victim.condition.wakeAtMinute !== null || victim.condition.hidden)) {
          const anchor = nextState.anchors[victim.loc];
          const scheduled = scheduleCrimeFollowUps({
            saveId: session.saveId,
            seed: save.seed,
            npcId: victim.id,
            victimName: victim.name,
            sceneId: anchor?.sceneId ?? nextSceneId,
            anchorName: anchor?.name ?? "",
            districtId: resolution.crime?.districtId ?? session.districtId,
            wakeAtMinute: victim.condition.wakeAtMinute,
            hidden: victim.condition.hidden,
            crime: resolution.crime ?? null,
            caseId: createdCaseId,
            nowMinute: nextState.minute,
          });
          if (scheduled.length > 0) {
            const [stateRow] = await db
              .select()
              .from(schema.npcStates)
              .where(and(eq(schema.npcStates.saveId, session.saveId), eq(schema.npcStates.npcId, victim.id)))
              .limit(1);
            const oldFlags = parseJson<Record<string, unknown>>(stateRow?.flags, {});
            const existing = Array.isArray(oldFlags.followUps) ? (oldFlags.followUps as CrimeFollowUp[]) : [];
            const merged = [
              ...existing.filter((f) => !scheduled.some((n) => n.id === f.id)),
              ...scheduled,
            ];
            await syncNpcState(ctx, session.saveId, victim.id, {
              met: true,
              flags: { followUps: merged },
            });
          }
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
        police: policeInfo,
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

      return { ...base, status, pages, expired, aiFailed, waitedSec, freeTurn, pendingAction, notice };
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
        restrained: z.boolean(),
        hidden: z.boolean(),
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
            restrained: npc?.condition.restrained ?? false,
            hidden: npc?.condition.hidden ?? false,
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
          restrained: npc?.condition.restrained ?? false,
          hidden: npc?.condition.hidden ?? false,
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
        const validated = validateFreeTurnResult(args.result);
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

        if (validated.ops?.hard) {
          const h: HardProposal = validated.ops.hard;
          const intent: StoryIntent = { verb: h.verb, raw: turnRow.playerText, targetNpcId: npcState.id };
          if (h.weapon) {
            const tool = Object.values(state.objects).find(
              (o) => o.carriedBy === "player" && o.tags.includes("武器"),
            );
            if (tool) intent.toolObjectId = tool.id;
          }
          if (h.destAnchorId && state.anchors[h.destAnchorId]) intent.destAnchorId = h.destAnchorId;
          const preview = previewAction(state, intent);
          if (preview.legal) {
            state.pending = {
              text: turnRow.playerText,
              intent,
              proposedAtMinute: state.minute,
              sourceTurnId: turnRow.id,
            };
            pendingForTurn = turnRow.id;
            await db
              .update(schema.storySessions)
              .set({ stateJson: JSON.stringify(state), updatedAt: nowMs() })
              .where(eq(schema.storySessions.id, sessionRow.id));
            notice = `需要你确认：${preview.summary ?? h.note ?? "这个行动"}`;
          } else {
            notice = preview.reason ?? "这个行动现在做不了。";
          }
          appliedMeta.hard = {
            verb: h.verb,
            legal: preview.legal,
            summary: preview.summary ?? "",
            chance: preview.chance ?? null,
            reason: preview.reason ?? null,
          };
          if (pages.length === 0) {
            pages = preview.legal
              ? [`（你正要有所动作，${npcState.name}下意识地绷紧了身体，目光落在你的手上。）`]
              : [`（${npcState.name}看了看你，似乎没太明白你想做什么。）`];
          }
        } else if (validated.ops?.social) {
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
          avatarId: avatarIdOf(save.seed, row.npcId, profile.gender, profile.age),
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
      messages: z.array(
        z.object({
          id: z.number(),
          role: z.enum(["player", "npc"]),
          text: z.string(),
          minute: z.number(),
          timeText: z.string(),
        }),
      ),
    }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      await loadSaveAndPlayer(ctx, args.saveId);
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
      return { messages: msgs.slice(-100).map(chatMessageView) };
    },
  }),

  sendChatMessage: defineAction({
    description:
      "发一条微聊：须已加联系方式；写入玩家消息并入队 AI 回复（kind=narration、purpose=chat_reply、≤200 字、45 秒超时模板兜底）。",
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
      const instructions = buildChatInstructions({
        name: profile.name,
        title: profile.title,
        age: profile.age,
        gender: profile.gender,
        tags: profile.tags,
        affection: stateRow?.affection ?? 0,
        trust: stateRow?.trust ?? 0,
        familiarity: stateRow?.familiarity ?? 0,
        memorySummary,
        history: recent,
        playerText: args.text,
        playerName: player.name,
        timeText: formatDayTime(player.gameMinute),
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
    }),
    response: z.object({
      saveId: z.number(),
      settings: z.object({ adultMode: z.boolean() }),
    }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const { save } = await loadSaveAndPlayer(ctx, args.saveId);
      let adultMode = save.adultMode === 1;
      if (args.adultMode !== undefined) {
        adultMode = args.adultMode;
        await db
          .update(schema.saves)
          .set({ adultMode: adultMode ? 1 : 0, updatedAt: nowMs() })
          .where(eq(schema.saves.id, args.saveId));
        ctx.invalidateQueries();
      }
      return { saveId: args.saveId, settings: { adultMode } };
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
        ["police_cases", schema.policeCases],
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
          wanted: z.boolean(),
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
      const flags = parseJson<Record<string, unknown>>(player.flags, {});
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
          homeSceneName: sceneName(player.homeSceneId ?? PLAYER_HOME_SCENE_ID),
          metNpcCount: metRows.length,
          contactCount,
          visitedSceneCount: visitedRows.length,
          vehicleCount: vehicleRows.length,
          unpaidBillCount: unpaid.length,
          unpaidBillAmount: unpaid.reduce((sum, b) => sum + b.amount, 0),
          activeLoanCount: activeLoans.length,
          loanRemaining: activeLoans.reduce((sum, l) => sum + l.remaining, 0),
          inventoryKinds: invRows.length,
          wanted: Boolean(flags.wanted),
        },
        nowMs(),
      );
      return { filename: `linjiang-save-slot${save.slot}.json`, summary };
    },
  }),

  // -----------------------------------------------------------------------
  // 治安日结：每日推进侦办（弱警力规则：小案不查，大案才占名额）
  // -----------------------------------------------------------------------

  settlePoliceDay: defineAction({
    description:
      "每日治安结算：对已受理/侦办中的案件按片区警力名额推进（专案组必办、普通案件按名额轮转、超窗口成悬案）；破案写入通知。跨天时 rollover 也会自动调用同一逻辑。",
    request: z.object({
      saveId: z.number().int().positive(),
      day: z.number().int().min(0).optional(),
    }),
    response: z.object({
      day: z.number(),
      processed: z.number(),
      newlySolved: z.array(z.object({ id: z.string(), label: z.string(), note: z.string() })),
      notices: z.array(z.string()),
    }),
    async handler(ctx, args) {
      const { save, player } = await loadSaveAndPlayer(ctx, args.saveId);
      const day = args.day ?? dayIndex(player.gameMinute);
      const result = await settlePoliceForDay(ctx, save, day, player.gameMinute);
      ctx.invalidateQueries();
      return { day, ...result };
    },
  }),
} satisfies ActionsModule;

/** 自由扮演底部的快捷短语（只是快捷入口，输入框永远支持自由输入） */
function buildSuggestions(state: StoryState): string[] {
  const anchor = state.anchors[state.player.loc];
  const npcsHere = Object.values(state.npcs).filter((n) => n.loc === state.player.loc && !n.condition.hidden);
  const out: string[] = [];
  const target = npcsHere[0];
  if (target) {
    const ta = target.gender === "f" ? "她" : "他";
    out.push("聊两句", `问${ta}在忙什么`, `夸${ta}一下`);
    if (target.age >= 18) out.push("可以加个微信吗", `请${ta}喝杯奶茶`);
    if (target.condition.conscious) {
      out.push(`威胁${target.name}`, `打晕${target.name}`, `抢${target.name}的钱`);
    } else {
      out.push(`搜${target.name}的身`, `把${target.name}藏起来`, `等${ta}醒来`);
    }
  }
  if (anchor) {
    const hereObjs = Object.values(state.objects).filter((o) => o.atAnchorId === anchor.id && !o.carriedBy);
    for (const obj of hereObjs) {
      if (obj.tags.includes("容器")) out.push(`翻${obj.name}`);
    }
    if ((anchor.areaId ?? "") === "xingfuli" || anchor.id === "a_street" || anchor.id === "a_alley") {
      out.push("跟去她家", "去垃圾投放点");
    }
  }
  return [...new Set(out)].slice(0, 9);
}
export type Actions = typeof Actions;
