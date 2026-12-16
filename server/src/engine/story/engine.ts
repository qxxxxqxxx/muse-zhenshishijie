/**
 * 剧情规则引擎：校验 → 掷骰 → 查规则卡 → 事务性改状态 → 结算条 / 模板页。
 * 纯函数（不改入参），随机只来自传入的 Rng；结果可写入 story_turns 后复盘。
 */
import { clamp } from "../rng.ts";
import type { Rng } from "../rng.ts";
import { CARDS, clampChance } from "./cards.ts";
import type { CardContext, RuleCard } from "./cards.ts";
import type {
  ActionPreview,
  Effect,
  NpcStatKey,
  StatKey,
  StoryIntent,
  StoryState,
  Tier,
  TurnResolution,
} from "./types.ts";
import { chanceLabel } from "./types.ts";

const STAT_LABEL: Record<StatKey | NpcStatKey, string> = {
  physique: "体能",
  agility: "敏捷",
  charm: "魅力",
  intellect: "学识",
  nerve: "胆量",
  health: "健康",
  alertness: "警觉",
};

/** 掷骰结果对应档位：p 为成功率百分比，roll 为 1..100 */
export function tierFor(chance: number, roll: number): Tier {
  const bigSuccessLine = chance * 0.15;
  const successLine = chance * 0.7;
  const partialLine = chance;
  const failLine = chance + (100 - chance) * 0.55;
  if (roll <= bigSuccessLine) return "bigSuccess";
  if (roll <= successLine) return "success";
  if (roll <= partialLine) return "partial";
  if (roll <= failLine) return "fail";
  return "bigFail";
}

function deepClone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

interface BuiltContext {
  ctx?: CardContext;
  card?: RuleCard;
  reason?: string;
}

function buildContext(state: StoryState, intent: StoryIntent): BuiltContext {
  const card = CARDS[intent.verb];
  if (!card) return { reason: "没听懂你想做什么。" };
  const player = state.player;
  const anchor = state.anchors[player.loc];
  if (!anchor) return { reason: "你不知道自己现在在哪。" };

  const npc = intent.targetNpcId ? state.npcs[intent.targetNpcId] : undefined;
  const obj = intent.targetObjectId ? state.objects[intent.targetObjectId] : undefined;
  const rawTool = intent.toolObjectId ? state.objects[intent.toolObjectId] : undefined;
  const holdingId = typeof state.flags.holdingTool === "string" ? state.flags.holdingTool : undefined;
  const holdingTool = holdingId ? state.objects[holdingId] : undefined;
  const tool =
    rawTool && rawTool.carriedBy === "player"
      ? rawTool
      : holdingTool && holdingTool.carriedBy === "player"
        ? holdingTool
        : undefined;

  if (card.target === "npc" && !npc) {
    const searchObject = intent.verb === "search" && Boolean(obj);
    if (!searchObject) return { reason: "这里没有你要找的人。" };
  }
  if (card.target === "object" && !obj) return { reason: "这里没有那个东西。" };

  const ctx: CardContext = { state, intent, player, anchor, npc, obj, tool };
  const err = card.validate(ctx);
  if (err) return { reason: err };
  return { ctx, card };
}

function assessChance(ctx: CardContext, card: RuleCard): { chance: number; mods: Array<{ label: string; delta: number }> } {
  if (!card.risky) return { chance: 100, mods: [] };
  const { base, mods } = card.assess(ctx);
  const chance = clampChance(base, mods);
  const rounded = mods
    .filter((m) => Math.abs(m.delta) >= 0.5)
    .map((m) => ({ label: m.label, delta: Math.round(m.delta) }));
  return { chance, mods: rounded };
}

export function previewAction(state: StoryState, intent: StoryIntent): ActionPreview {
  const { ctx, card, reason } = buildContext(state, intent);
  if (!ctx || !card) return { legal: false, reason: reason ?? "这个行动现在做不了。" };
  const { chance, mods } = assessChance(ctx, card);
  const targetName = ctx.npc?.name ?? ctx.obj?.name ?? "";
  return {
    legal: true,
    chance,
    chanceLabel: chanceLabel(chance),
    modifiers: mods,
    summary: `${card.label}${targetName ? ` · ${targetName}` : ""}`,
  };
}

function applyEffects(state: StoryState, effects: Effect[], deltas: string[]): void {
  for (const eff of effects) {
    switch (eff.kind) {
      case "stat": {
        const delta = Math.round(eff.delta);
        if (delta === 0) break;
        if (eff.target === "player") {
          const key = eff.stat as StatKey;
          const before = state.player.stats[key] ?? 0;
          const after = clamp(before + delta, key === "health" ? 0 : 0, 100);
          state.player.stats[key] = after;
          if (after !== before) deltas.push(`${STAT_LABEL[eff.stat]} ${delta > 0 ? "+" : ""}${after - before}`);
          if (key === "health" && after <= 0) state.flags.fainted = true;
        } else {
          const npc = state.npcs[eff.target];
          if (npc) {
            const key = eff.stat as NpcStatKey;
            npc.stats[key] = clamp((npc.stats[key] ?? 0) + delta, 0, 100);
          }
        }
        break;
      }
      case "money": {
        const delta = Math.round(eff.delta);
        if (eff.target === "player") {
          state.player.money = Math.max(0, state.player.money + delta);
          deltas.push(`现金 ${delta >= 0 ? "+" : "-"}¥${Math.abs(delta)}`);
        }
        break;
      }
      case "transfer_cash": {
        const npc = state.npcs[eff.fromNpcId];
        if (!npc) break;
        const amount = clamp(Math.round(eff.amount), 0, npc.cash);
        if (amount <= 0) break;
        npc.cash -= amount;
        state.player.money += amount;
        deltas.push(`现金 +¥${amount}（来自${npc.name}）`);
        break;
      }
      case "move_object": {
        const obj = state.objects[eff.objectId];
        if (!obj) break;
        obj.carriedBy = eff.to;
        delete obj.atAnchorId;
        if (eff.to === "player") {
          if (!state.player.inventory.includes(obj.id)) state.player.inventory.push(obj.id);
          deltas.push(`获得：${obj.name}`);
        } else {
          state.player.inventory = state.player.inventory.filter((id) => id !== obj.id);
          const npc = state.npcs[eff.to];
          deltas.push(`交出：${obj.name}${npc ? ` → ${npc.name}` : ""}`);
        }
        break;
      }
      case "drop_object": {
        const obj = state.objects[eff.objectId];
        if (!obj) break;
        delete obj.carriedBy;
        obj.atAnchorId = eff.toAnchorId;
        break;
      }
      case "set_npc": {
        const npc = state.npcs[eff.npcId];
        if (!npc) break;
        const { loc, routeTo, ...cond } = eff.patch;
        const wasConscious = npc.condition.conscious;
        const wasRestrained = npc.condition.restrained;
        const wasHidden = npc.condition.hidden;
        if (loc !== undefined) npc.loc = loc;
        if (routeTo !== undefined) npc.routeTo = routeTo;
        Object.assign(npc.condition, cond);
        if (wasConscious && npc.condition.conscious === false) deltas.push(`${npc.name} 昏迷了`);
        if (!wasRestrained && npc.condition.restrained) deltas.push(`${npc.name} 被控制住了`);
        if (!wasHidden && npc.condition.hidden) deltas.push(`${npc.name} 被藏了起来`);
        break;
      }
      case "set_flag": {
        state.flags[eff.key] = eff.value;
        break;
      }
      case "set_object": {
        const obj = state.objects[eff.objectId];
        if (!obj) break;
        Object.assign(obj.state, eff.patch);
        if (eff.patch.searched === true) deltas.push(`翻找过：${obj.name}`);
        break;
      }
      case "time": {
        const mins = Math.max(0, Math.round(eff.minutes));
        if (mins <= 0) break;
        state.minute += mins;
        deltas.push(`时间 +${mins} 分钟`);
        break;
      }
      case "move_player": {
        if (!state.anchors[eff.anchorId]) break;
        state.player.loc = eff.anchorId;
        deltas.push(`位置 → ${state.anchors[eff.anchorId]!.name}`);
        break;
      }
      case "memory": {
        state.memories.push(eff.memory);
        break;
      }
      case "log": {
        deltas.push(eff.text);
        break;
      }
    }
  }
}

/** 时间走够后，昏迷者按时醒来 */
function wakeDueNpcs(state: StoryState, deltas: string[]): void {
  for (const npc of Object.values(state.npcs)) {
    const c = npc.condition;
    if (!c.conscious && c.wakeAtMinute !== null && c.wakeAtMinute <= state.minute) {
      c.conscious = true;
      c.wakeAtMinute = null;
      deltas.push(`${npc.name} 醒了`);
      if (c.hidden) state.flags[`wokeHidden:${npc.id}`] = true;
    }
  }
}

function splitPages(summary: string): string[] {
  const parts = summary
    .split(/(?<=[。！？])/)
    .map((s) => s.trim())
    .filter(Boolean);
  if (parts.length <= 1) return [summary];
  const pages: string[] = [];
  let cur = "";
  for (const p of parts) {
    if (cur.length + p.length > 70 && cur) {
      pages.push(cur);
      cur = p;
    } else {
      cur += p;
    }
  }
  if (cur) pages.push(cur);
  return pages.slice(0, 4);
}

/**
 * 执行一次玩家行动。
 * 注意：state 不会被修改；返回新的 state 以及结算明细。
 */
export function resolveAction(state: StoryState, intent: StoryIntent, rng: Rng): TurnResolution {
  const { ctx, card, reason } = buildContext(state, intent);
  if (!ctx || !card) {
    return {
      legal: false,
      reason: reason ?? "这个行动现在做不了。",
      intent,
      effects: [],
      deltas: [],
      templatePages: [reason ?? "这个行动现在做不了。"],
      state,
    };
  }

  const { chance, mods } = assessChance(ctx, card);
  const roll = card.risky ? rng.d100() : undefined;
  const tier: Tier = roll === undefined ? "bigSuccess" : tierFor(chance, roll);
  const outcome = card.resolve(ctx, tier, rng);

  // 把记忆里的 {anchor} 换成实际地点名
  const effects: Effect[] = outcome.effects.map((eff) => {
    if (eff.kind === "memory") {
      return {
        ...eff,
        memory: { ...eff.memory, text: eff.memory.text.replace(/\{anchor\}/g, ctx.anchor.name) },
      };
    }
    return eff;
  });

  const next = deepClone(state);
  const deltas: string[] = [];
  applyEffects(next, effects, deltas);
  wakeDueNpcs(next, deltas);
  if (outcome.crime) {
    next.crimes.push(outcome.crime);
    deltas.push(`事件：${outcome.crime.label}`);
  }

  const fullSummary = outcome.summary;
  const templatePages = splitPages(fullSummary);

  return {
    legal: true,
    intent,
    chance: card.risky ? chance : undefined,
    roll,
    tier,
    modifiers: mods,
    effects,
    deltas,
    templatePages,
    state: next,
    crime: outcome.crime,
  };
}

/** 退出剧情：把玩家落回当前锚点最近的真实地图场景 */
export function exitStory(state: StoryState): {
  sceneId: string;
  anchorId: string;
  anchorName: string;
  minute: number;
  memories: StoryState["memories"];
  crimes: StoryState["crimes"];
} {
  const anchor = state.anchors[state.player.loc];
  if (!anchor) throw new Error("exitStory: player anchor missing");
  return {
    sceneId: anchor.sceneId,
    anchorId: anchor.id,
    anchorName: anchor.name,
    minute: state.minute,
    memories: state.memories,
    crimes: state.crimes,
  };
}
