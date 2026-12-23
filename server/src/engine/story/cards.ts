/**
 * 对话动作规则卡（Rule Cards，Wave46 瘦身）。
 * 只保留对话类动词（聊/劝/递物/帮忙/等/离开）；冲突只走对话文字，无规则结算。
 */
import { clamp } from "../rng.ts";
import type { Rng } from "../rng.ts";
import type {
  Effect,
  MemoryRecord,
  Modifier,
  NpcRuntime,
  PlayerRuntime,
  StoryAnchor,
  StoryIntent,
  StoryState,
  Tier,
  VerbId,
  WorldObject,
} from "./types.ts";

export interface CardContext {
  state: StoryState;
  intent: StoryIntent;
  player: PlayerRuntime;
  anchor: StoryAnchor;
  npc?: NpcRuntime;
  obj?: WorldObject;
  tool?: WorldObject;
}

export interface CardOutcome {
  effects: Effect[];
  summary: string;
}

export interface RuleCard {
  verb: VerbId;
  label: string;
  target: "npc" | "object" | "self";
  /** 是否需要掷骰（false = 直接成功/无风险） */
  risky: boolean;
  timeMinutes: [number, number];
  validate(ctx: CardContext): string | null;
  assess(ctx: CardContext): { base: number; mods: Modifier[] };
  resolve(ctx: CardContext, tier: Tier, rng: Rng): CardOutcome;
}


export function flagKey(kind: string, npcId: string): string {
  return `${kind}:${npcId}`;
}

function memory(
  ctx: CardContext,
  npcId: string,
  kind: MemoryRecord["kind"],
  text: string,
  facts: Record<string, unknown>,
  awareness: MemoryRecord["awareness"],
  importance: number,
): Effect {
  return {
    kind: "memory",
    memory: { npcId, kind, text, facts, awareness, importance, minute: ctx.state.minute },
  };
}

function clampChance(base: number, mods: Modifier[]): number {
  return clamp(Math.round(base + mods.reduce((s, m) => s + m.delta, 0)), 5, 95);
}

function samePlaceNpcError(ctx: CardContext): string | null {
  const npc = ctx.npc;
  if (!npc) return "这里没有你要找的人。";
  if (npc.loc !== ctx.player.loc) return "她不在这里。";
  return null;
}

const talk: RuleCard = {
  verb: "talk",
  label: "说话",
  target: "npc",
  risky: false,
  timeMinutes: [2, 3],
  validate(ctx) {
    const err = samePlaceNpcError(ctx);
    if (err) return err;
    if (!ctx.npc!.condition.conscious) return "她昏迷着，听不见你说话。";
    return null;
  },
  assess() {
    return { base: 100, mods: [] };
  },
  resolve(ctx) {
    const npc = ctx.npc!;
    const effects: Effect[] = [
      { kind: "time", minutes: 2 },
      { kind: "set_flag", key: flagKey("talked", npc.id), value: true },
      memory(ctx, npc.id, "chat", "在{anchor}和你说了几句话。", { by: ctx.player.name, raw: ctx.intent.raw }, "full", 1),
      { kind: "set_flag", key: flagKey("met", npc.id), value: true },
    ];
    return { effects, summary: `你和她说了几句话。` };
  },
};

const wait: RuleCard = {
  verb: "wait",
  label: "等",
  target: "self",
  risky: false,
  timeMinutes: [5, 10],
  validate() {
    return null;
  },
  assess() {
    return { base: 100, mods: [] };
  },
  resolve(_ctx, _tier, rng) {
    const mins = rng.int(5, 10);
    return { effects: [{ kind: "time", minutes: mins }], summary: `你原地等了 ${mins} 分钟。` };
  },
};

const give: RuleCard = {
  verb: "give",
  label: "给东西",
  target: "npc",
  risky: false,
  timeMinutes: [1, 2],
  validate(ctx) {
    const err = samePlaceNpcError(ctx);
    if (err) return err;
    if (!ctx.obj) return "你要给什么？";
    if (ctx.obj.carriedBy !== "player") return "你身上没有这个东西。";
    return null;
  },
  assess() {
    return { base: 100, mods: [] };
  },
  resolve(ctx) {
    const npc = ctx.npc!;
    const obj = ctx.obj!;
    const effects: Effect[] = [
      { kind: "move_object", objectId: obj.id, to: npc.id },
      { kind: "time", minutes: 1 },
      memory(ctx, npc.id, "help", `在{anchor}收到了你给的${obj.name}。`, { by: ctx.player.name, item: obj.name }, "full", 2),
    ];
    return { effects, summary: `你把${obj.name}递给了她。` };
  },
};

const leave: RuleCard = {
  verb: "leave",
  label: "退出剧情",
  target: "self",
  risky: false,
  timeMinutes: [1, 1],
  validate() {
    return null;
  },
  assess() {
    return { base: 100, mods: [] };
  },
  resolve() {
    return { effects: [{ kind: "time", minutes: 1 }], summary: "你结束了这段剧情。" };
  },
};

const help: RuleCard = {
  verb: "help",
  label: "帮忙",
  target: "npc",
  risky: false,
  timeMinutes: [4, 8],
  validate(ctx) {
    const err = samePlaceNpcError(ctx);
    if (err) return err;
    if (!ctx.npc!.condition.conscious) return "她昏迷着，帮不上什么忙。";
    return null;
  },
  assess() {
    return { base: 100, mods: [] };
  },
  resolve(ctx, _tier, rng) {
    const npc = ctx.npc!;
    const effects: Effect[] = [
      { kind: "time", minutes: rng.int(4, 8) },
      { kind: "stat", target: "player", stat: "health", delta: -rng.int(0, 2) },
      memory(ctx, npc.id, "help", "在{anchor}帮了你一个忙。", { by: ctx.player.name }, "full", 2),
    ];
    return { effects, summary: "你搭了把手，帮她把事情弄完了。" };
  },
};

const persuade: RuleCard = {
  verb: "persuade",
  label: "劝说",
  target: "npc",
  risky: true,
  timeMinutes: [3, 6],
  validate(ctx) {
    const err = samePlaceNpcError(ctx);
    if (err) return err;
    if (!ctx.npc!.condition.conscious) return "她昏迷着，听不见你说话。";
    return null;
  },
  assess(ctx) {
    const npc = ctx.npc!;
    const p = ctx.player;
    const mods: Modifier[] = [{ label: "魅力", delta: (p.stats.charm - 50) * 0.5 }, { label: "学识", delta: (p.stats.intellect - 50) * 0.2 }];
    if (npc.tags.includes("强硬")) mods.push({ label: "对方固执", delta: -12 });
    return { base: 40, mods };
  },
  resolve(ctx, tier) {
    const npc = ctx.npc!;
    const effects: Effect[] = [{ kind: "time", minutes: 4 }];
    if (tier === "bigSuccess" || tier === "success" || tier === "partial") {
      effects.push({ kind: "set_flag", key: flagKey("persuaded", npc.id), value: ctx.state.minute + 30 });
      effects.push(memory(ctx, npc.id, "chat", "在{anchor}被你劝动了几分。", { by: ctx.player.name, raw: ctx.intent.raw }, "full", 2));
      return { effects, summary: "她沉默了一会儿，语气松动了一些。" };
    }
    return { effects, summary: "她摇了摇头，没被你说动。" };
  },
};

export const CARDS: Record<VerbId, RuleCard> = {
  talk,
  persuade,
  deceive: persuade,
  give,
  use: talk,
  help,
  wait,
  leave,
};

export { clampChance };
