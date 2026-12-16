/**
 * 通用动作规则卡（Rule Cards）。
 * 每个动词只写一张卡：适用条件、成功率构成、五档结果。
 * 效果原语很少（改数值/移物/移人/设状态/时间/记忆/犯罪），
 * 不同对象靠「标签」组合，不逐场景写脚本。
 */
import { clamp } from "../rng.ts";
import type { Rng } from "../rng.ts";
import type {
  CrimeDraft,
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
  crime?: CrimeDraft;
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

export function hasFlag(state: StoryState, key: string): boolean {
  return state.flags[key] === true;
}

export function flagKey(kind: string, npcId: string): string {
  return `${kind}:${npcId}`;
}

export function isWeapon(obj?: WorldObject): boolean {
  return Boolean(obj?.tags.includes("武器"));
}

export function countWitnesses(state: StoryState, anchorId: string, excludeNpcId?: string): number {
  let n = 0;
  for (const npc of Object.values(state.npcs)) {
    if (npc.id === excludeNpcId) continue;
    if (!npc.condition.conscious || npc.condition.hidden) continue;
    if (npc.loc === anchorId) n += 1;
  }
  return n;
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

function makeCrime(
  ctx: CardContext,
  kind: CrimeDraft["kind"],
  label: string,
  extra: Partial<Pick<CrimeDraft, "injuries" | "stolenAmount" | "victimNpcId" | "notes">> = {},
): CrimeDraft {
  const tool = ctx.tool;
  return {
    id: `${ctx.state.seed}:${ctx.state.minute}:${ctx.intent.verb}:${ctx.npc?.id ?? ctx.obj?.id ?? "x"}`,
    kind,
    label,
    districtId: ctx.state.districtId,
    sceneId: ctx.anchor.sceneId,
    anchorId: ctx.anchor.id,
    victimNpcId: extra.victimNpcId ?? ctx.npc?.id,
    weapon: isWeapon(tool),
    toolObjectId: tool?.id,
    injuries: extra.injuries ?? "none",
    stolenAmount: extra.stolenAmount ?? 0,
    timeMinute: ctx.state.minute,
    witnessCount: countWitnesses(ctx.state, ctx.anchor.id, ctx.npc?.id),
    notes: extra.notes ?? [],
  };
}

function clampChance(base: number, mods: Modifier[]): number {
  return clamp(Math.round(base + mods.reduce((s, m) => s + m.delta, 0)), 5, 95);
}

function samePlaceNpcError(ctx: CardContext): string | null {
  const npc = ctx.npc;
  if (!npc) return "这里没有你要找的人。";
  if (npc.condition.hidden) return "她不在你能碰到的地方。";
  if (npc.loc !== ctx.player.loc) return "她不在这里。";
  return null;
}

// ---------------------------------------------------------------------------
// ① 威胁 / 恐吓
// ---------------------------------------------------------------------------
const threaten: RuleCard = {
  verb: "threaten",
  label: "威胁",
  target: "npc",
  risky: true,
  timeMinutes: [1, 2],
  validate(ctx) {
    const err = samePlaceNpcError(ctx);
    if (err) return err;
    if (!ctx.npc!.condition.conscious) return "她昏迷着，听不见你的威胁。";
    return null;
  },
  assess(ctx) {
    const npc = ctx.npc!;
    const p = ctx.player;
    const mods: Modifier[] = [
      { label: "胆量", delta: (p.stats.nerve - 50) * 0.4 },
      { label: "身手架势", delta: (p.stats.physique - 50) * 0.2 },
      { label: "对方胆量", delta: -(npc.stats.nerve - 50) * 0.35 },
    ];
    if (isWeapon(ctx.tool)) mods.push({ label: "手里有家伙", delta: 20 });
    else mods.push({ label: "空手吓人", delta: -10 });
    if (npc.tags.includes("胆小")) mods.push({ label: "对方胆小", delta: 12 });
    if (npc.tags.includes("强硬")) mods.push({ label: "对方不好惹", delta: -16 });
    if (npc.tags.includes("学生")) mods.push({ label: "对方是学生", delta: -5 });
    if (ctx.anchor.lighting === "dark") mods.push({ label: "光线昏暗", delta: 8 });
    else if (ctx.anchor.lighting === "bright") mods.push({ label: "灯光明亮", delta: -5 });
    return { base: 45, mods };
  },
  resolve(ctx, tier) {
    const npc = ctx.npc!;
    const effects: Effect[] = [];
    const y = flagKey("yield", npc.id);
    const aware: MemoryRecord["awareness"] = npc.condition.conscious ? "full" : "partial";
    if (tier === "bigSuccess" || tier === "success") {
      if (ctx.tool) effects.push({ kind: "set_flag", key: "holdingTool", value: ctx.tool.id });
      effects.push({ kind: "set_flag", key: y, value: true });
      effects.push({ kind: "time", minutes: tier === "bigSuccess" ? 1 : 2 });
      effects.push(
        memory(ctx, npc.id, "threat", tier === "bigSuccess" ? "在{anchor}被你拿着家伙威胁，吓得不敢出声。" : "在{anchor}被你威胁，退了半步。", {
          by: ctx.player.name,
          tool: ctx.tool?.name ?? null,
        }, aware, 3),
      );
      return {
        effects,
        summary: tier === "bigSuccess" ? "她被吓住了，整个人僵在原地，连大气都不敢出。" : "她脸色发白，退了一步，咬着嘴唇没敢出声。",
      };
    }
    if (tier === "partial") {
      effects.push({ kind: "set_flag", key: flagKey("hesitant", npc.id), value: ctx.state.minute + 3 });
      effects.push({ kind: "time", minutes: 2 });
      effects.push(memory(ctx, npc.id, "threat", "在{anchor}被人威胁，对方还没占到便宜。", { by: ctx.player.name }, aware, 2));
      return { effects, summary: "她明显慌了，眼神乱瞟，像是在找退路——但还没完全服软。" };
    }
    if (tier === "fail") {
      effects.push({ kind: "set_flag", key: flagKey("alert", npc.id), value: true });
      effects.push({ kind: "time", minutes: 2 });
      return { effects, summary: "她没有被镇住，反而盯着你，脚往门口挪了半步。" };
    }
    effects.push({ kind: "set_flag", key: flagKey("alert", npc.id), value: true });
    effects.push({ kind: "set_flag", key: flagKey("scream", npc.id), value: true });
    effects.push({ kind: "time", minutes: 1 });
    effects.push(memory(ctx, npc.id, "threat", "在{anchor}被人威胁，吓得喊了出来。", { by: ctx.player.name }, aware, 3));
    return { effects, summary: "她突然拔高声音尖叫了一声，楼道里顿时有了回音。" };
  },
};

// ---------------------------------------------------------------------------
// ② 拿钱 / 抢夺
// ---------------------------------------------------------------------------
const take: RuleCard = {
  verb: "take",
  label: "抢钱",
  target: "npc",
  risky: true,
  timeMinutes: [1, 3],
  validate(ctx) {
    const err = samePlaceNpcError(ctx);
    if (err) return err;
    if (ctx.npc!.cash <= 0) return "她身上已经没现金了。";
    return null;
  },
  assess(ctx) {
    const npc = ctx.npc!;
    const p = ctx.player;
    const mods: Modifier[] = [{ label: "敏捷", delta: (p.stats.agility - 50) * 0.5 }];
    let base = 35;
    if (hasFlag(ctx.state, flagKey("yield", npc.id))) {
      base = 92;
      mods.push({ label: "她已经服软", delta: 0 });
    } else if (npc.condition.restrained) {
      base = 96;
      mods.push({ label: "她被捆住了", delta: 0 });
    } else if (!npc.condition.conscious) {
      base = 98;
      mods.push({ label: "她昏迷不醒", delta: 0 });
    } else {
      mods.push({ label: "对方反抗", delta: -npc.stats.agility * 0.25 });
      if (npc.tags.includes("强硬")) mods.push({ label: "对方强硬", delta: -10 });
    }
    if (isWeapon(ctx.tool)) mods.push({ label: "手里有家伙", delta: 10 });
    if (ctx.anchor.lighting === "dark") mods.push({ label: "光线昏暗", delta: 5 });
    return { base, mods };
  },
  resolve(ctx, tier, rng) {
    const npc = ctx.npc!;
    const effects: Effect[] = [];
    const weapon = isWeapon(ctx.tool);
    const awareness: MemoryRecord["awareness"] = npc.condition.conscious ? "full" : "partial";
    const takeAmount = (frac: number) => Math.floor(npc.cash * frac);

    if (tier === "bigSuccess" || tier === "success" || tier === "partial") {
      const amount = tier === "partial" ? takeAmount(0.5) : npc.cash;
      if (amount > 0) effects.push({ kind: "transfer_cash", fromNpcId: npc.id, amount });
      if (tier === "partial") {
        effects.push({ kind: "set_flag", key: flagKey("alert", npc.id), value: true });
        effects.push({ kind: "time", minutes: 3 });
      } else {
        effects.push({ kind: "set_flag", key: flagKey("yield", npc.id), value: false });
        effects.push({ kind: "time", minutes: 2 });
      }
      const crime = makeCrime(ctx, "robbery", weapon ? "持械抢劫" : "抢劫", {
        injuries: "none",
        stolenAmount: amount,
        notes: !npc.condition.conscious ? ["victim_unconscious"] : [],
      });
      effects.push(
        memory(
          ctx,
          npc.id,
          "robbery",
          npc.condition.conscious
            ? `在{anchor}被你${weapon ? "拿着家伙" : ""}抢走了现金 ¥${amount}。`
            : `昏迷醒来后发现身上的现金 ¥${amount} 不见了，头还很晕。`,
          { by: ctx.player.name, amount, weapon, tool: ctx.tool?.name ?? null },
          awareness,
          5,
        ),
      );
      return {
        effects,
        summary:
          tier === "partial"
            ? `她死死攥着钱包，你只扯出一半——¥${amount}。她开始喊人了。`
            : `你把她身上的现金全掏了出来——¥${amount}。`,
        crime,
      };
    }

    if (tier === "fail") {
      effects.push({ kind: "set_flag", key: flagKey("alert", npc.id), value: true });
      effects.push({ kind: "time", minutes: 2 });
      return { effects, summary: "她反应很快，一把护住钱包往后躲，没让你得手。" };
    }
    effects.push({ kind: "set_flag", key: flagKey("alert", npc.id), value: true });
    effects.push({ kind: "set_flag", key: flagKey("scream", npc.id), value: true });
    effects.push({ kind: "stat", target: "player", stat: "health", delta: -rng.int(3, 8) });
    effects.push({ kind: "time", minutes: 2 });
    return { effects, summary: "她尖叫着抓了你一把，指甲划过你的手臂，你什么也没抢到。" };
  },
};

// ---------------------------------------------------------------------------
// ③ 动手打人
// ---------------------------------------------------------------------------
const strike: RuleCard = {
  verb: "strike",
  label: "动手",
  target: "npc",
  risky: true,
  timeMinutes: [1, 2],
  validate(ctx) {
    const err = samePlaceNpcError(ctx);
    if (err) return err;
    if (!ctx.npc!.condition.conscious) return "她已经倒下了，没必要再动手。";
    return null;
  },
  assess(ctx) {
    const npc = ctx.npc!;
    const p = ctx.player;
    const mods: Modifier[] = [
      { label: "体力", delta: (p.stats.physique - npc.stats.physique) * 0.5 },
      { label: "敏捷", delta: (p.stats.agility - npc.stats.agility) * 0.25 },
    ];
    if (npc.tags.includes("壮实")) mods.push({ label: "对方壮实", delta: -12 });
    if (npc.condition.restrained) mods.push({ label: "对方被捆着", delta: 35 });
    if (hasFlag(ctx.state, flagKey("yield", npc.id))) mods.push({ label: "对方吓住了", delta: 15 });
    if (isWeapon(ctx.tool)) mods.push({ label: "手里有家伙", delta: 18 });
    if (ctx.anchor.lighting === "dark") mods.push({ label: "光线昏暗", delta: 5 });
    return { base: 40, mods };
  },
  resolve(ctx, tier, rng) {
    const npc = ctx.npc!;
    const effects: Effect[] = [];
    const weapon = isWeapon(ctx.tool);
    const aware: MemoryRecord["awareness"] = "full";

    if (tier === "bigSuccess" || tier === "success") {
      const wake = tier === "bigSuccess" ? rng.int(50, 100) : rng.int(30, 75);
      effects.push({
        kind: "set_npc",
        npcId: npc.id,
        patch: { conscious: false, wakeAtMinute: ctx.state.minute + wake },
      });
      if (!weapon && tier === "success") {
        effects.push({ kind: "stat", target: "player", stat: "health", delta: -rng.int(0, 2) });
      }
      effects.push({ kind: "time", minutes: tier === "bigSuccess" ? 1 : 2 });
      effects.push(
        memory(ctx, npc.id, "assault", "在{anchor}被人打晕过去，醒来时身上又疼又晕。", { by: ctx.player.name, weapon }, aware, 5),
      );
      const crime = makeCrime(ctx, "assault", weapon ? "持械伤人" : "打人", {
        injuries: weapon ? "serious" : "light",
        notes: ["victim_unconscious"],
      });
      return {
        effects,
        summary: tier === "bigSuccess" ? "闷响一声，她连哼都没哼出来，软软地倒了下去。" : "她踉跄了一下，扶着墙滑倒在地，不动了。",
        crime,
      };
    }

    if (tier === "partial") {
      effects.push({ kind: "set_flag", key: flagKey("dazed", npc.id), value: true });
      effects.push({ kind: "stat", target: "player", stat: "health", delta: -rng.int(2, 5) });
      effects.push({ kind: "time", minutes: 2 });
      const crime = makeCrime(ctx, "assault", weapon ? "持械伤人" : "打人", { injuries: "light" });
      return { effects, summary: "你确实打中了她，可她没倒，踉跄着扶住墙，回头要喊人。", crime };
    }

    if (tier === "fail") {
      effects.push({ kind: "stat", target: "player", stat: "health", delta: -rng.int(4, 9) });
      effects.push({ kind: "set_flag", key: flagKey("alert", npc.id), value: true });
      effects.push({ kind: "set_flag", key: flagKey("scream", npc.id), value: true });
      effects.push({ kind: "time", minutes: 2 });
      const crime = makeCrime(ctx, "assault", "打人", { injuries: "light" });
      return { effects, summary: "她偏头躲开，指甲在你手臂上抓出一道血痕，随即尖叫起来。", crime };
    }

    effects.push({ kind: "stat", target: "player", stat: "health", delta: -rng.int(8, 15) });
    effects.push({ kind: "set_flag", key: flagKey("alert", npc.id), value: true });
    effects.push({ kind: "set_flag", key: flagKey("scream", npc.id), value: true });
    effects.push({ kind: "time", minutes: 2 });
    const crime = makeCrime(ctx, "assault", "打人", { injuries: "light" });
    return { effects, summary: "她抄起手边的东西砸了回来，你眼前一黑，她趁机扯着嗓子喊救命。", crime };
  },
};

// ---------------------------------------------------------------------------
// ④ 控制 / 捆住 / 捂嘴
// ---------------------------------------------------------------------------
const restrain: RuleCard = {
  verb: "restrain",
  label: "控制住她",
  target: "npc",
  risky: true,
  timeMinutes: [2, 4],
  validate(ctx) {
    const err = samePlaceNpcError(ctx);
    if (err) return err;
    if (ctx.npc!.condition.restrained) return "她已经动不了了。";
    return null;
  },
  assess(ctx) {
    const npc = ctx.npc!;
    const p = ctx.player;
    if (!npc.condition.conscious) return { base: 95, mods: [{ label: "她昏迷着", delta: 0 }] };
    const mods: Modifier[] = [
      { label: "敏捷", delta: (p.stats.agility - 50) * 0.5 },
      { label: "体力", delta: (p.stats.physique - 50) * 0.3 },
      { label: "对方敏捷", delta: -npc.stats.agility * 0.3 },
      { label: "对方体力", delta: -npc.stats.physique * 0.2 },
    ];
    const base = hasFlag(ctx.state, flagKey("yield", npc.id)) ? 75 : hasFlag(ctx.state, flagKey("dazed", npc.id)) ? 62 : 30;
    if (ctx.tool?.tags.includes("束缚")) mods.push({ label: "有绳带胶带", delta: 20 });
    else mods.push({ label: "徒手制服", delta: -10 });
    if (npc.tags.includes("壮实")) mods.push({ label: "对方壮实", delta: -10 });
    return { base, mods };
  },
  resolve(ctx, tier, rng) {
    const npc = ctx.npc!;
    const effects: Effect[] = [];
    if (tier === "bigSuccess" || tier === "success" || tier === "partial") {
      effects.push({ kind: "set_npc", npcId: npc.id, patch: { restrained: true } });
      effects.push({ kind: "set_flag", key: flagKey("gagged", npc.id), value: true });
      effects.push({ kind: "time", minutes: tier === "bigSuccess" ? 2 : 3 });
      if (tier === "partial") {
        effects.push({ kind: "set_flag", key: flagKey("noisy", npc.id), value: true });
        effects.push({ kind: "stat", target: "player", stat: "health", delta: -rng.int(1, 3) });
      }
      if (npc.condition.conscious) {
        effects.push(memory(ctx, npc.id, "conflict", "在{anchor}被人按住捆了起来，嘴也被捂上了。", { by: ctx.player.name }, "full", 4));
      }
      const crime = makeCrime(ctx, "unlawful_detention", "非法拘禁", {
        injuries: tier === "partial" ? "light" : "none",
        notes: npc.condition.conscious ? [] : ["victim_unconscious"],
      });
      return {
        effects,
        summary:
          tier === "partial"
            ? "你勉强按住她捆了起来，但她一直拼命扭动，弄出了不小的动静。"
            : "你捂住她的嘴，把她按在地上捆了个结实。",
        crime,
      };
    }
    if (tier === "fail") {
      effects.push({ kind: "set_flag", key: flagKey("alert", npc.id), value: true });
      effects.push({ kind: "time", minutes: 2 });
      return { effects, summary: "她猛地一挣，手从你掌心里滑了出来，你没按住。" };
    }
    effects.push({ kind: "stat", target: "player", stat: "health", delta: -rng.int(3, 8) });
    effects.push({ kind: "set_flag", key: flagKey("alert", npc.id), value: true });
    effects.push({ kind: "set_flag", key: flagKey("scream", npc.id), value: true });
    effects.push({ kind: "time", minutes: 2 });
    return { effects, summary: "她抬膝狠狠顶了你一下，趁你吃痛挣脱，尖叫着往后退。" };
  },
};

// ---------------------------------------------------------------------------
// ⑤ 搜身 / 翻找容器
// ---------------------------------------------------------------------------
const search: RuleCard = {
  verb: "search",
  label: "翻找",
  target: "npc",
  risky: true,
  timeMinutes: [3, 6],
  validate(ctx) {
    if (ctx.obj && !ctx.npc) {
      if (ctx.obj.carriedBy && ctx.obj.carriedBy !== "player") return "东西在她身上，得先搜她。";
      if (ctx.obj.atAnchorId && ctx.obj.atAnchorId !== ctx.player.loc) return "那个东西不在这里。";
      return null;
    }
    const err = samePlaceNpcError(ctx);
    if (err) return err;
    const npc = ctx.npc!;
    if (npc.condition.conscious && !npc.condition.restrained && !hasFlag(ctx.state, flagKey("yield", npc.id))) {
      return "她清醒着，可不会乖乖让你搜身。";
    }
    return null;
  },
  assess(ctx) {
    const base = ctx.obj ? 85 : 92;
    const mods: Modifier[] = [];
    if (ctx.anchor.lighting === "dark") mods.push({ label: "光线昏暗", delta: -10 });
    if (ctx.obj?.state.locked === true) mods.push({ label: "上着锁", delta: -35 });
    return { base, mods };
  },
  resolve(ctx, tier, rng) {
    const effects: Effect[] = [];
    const found: string[] = [];
    const victim = ctx.npc;
    let stolen = 0;
    let crimeKind: CrimeDraft["kind"] = "petty_theft";
    let label = "顺手拿走东西";
    let notes: string[] = [];
    if (ctx.anchor.private && ctx.obj?.ownerNpcId) {
      crimeKind = "burglary";
      label = "入室翻找财物";
      notes = ["left_evidence"];
    }

    if (ctx.obj) {
      const loot = ctx.obj.loot ?? [];
      const limit = tier === "bigSuccess" ? loot.length : tier === "success" ? Math.ceil(loot.length * 0.75) : tier === "partial" ? Math.ceil(loot.length * 0.4) : 0;
      for (const id of loot.slice(0, limit)) {
        const it = ctx.state.objects[id];
        if (!it) continue;
        effects.push({ kind: "move_object", objectId: id, to: "player" });
        found.push(it.name);
      }
      if (tier === "bigSuccess" || tier === "success") {
        const coin = rng.int(5, 35);
        stolen = coin;
        effects.push({ kind: "money", target: "player", delta: coin });
      }
      effects.push({ kind: "set_object", objectId: ctx.obj.id, patch: { searched: true } });
      effects.push({ kind: "time", minutes: rng.int(3, 5) });
      const owned = Boolean(ctx.obj.ownerNpcId);
      const crime = owned && (found.length > 0 || stolen > 0)
        ? makeCrime(ctx, crimeKind, label, { stolenAmount: stolen, victimNpcId: ctx.obj.ownerNpcId, notes })
        : undefined;
      return {
        effects,
        summary: found.length > 0 ? `你翻出了一点东西：${found.join("、")}。` : "你翻了一会儿，只摸到些不值钱的杂物。",
        crime,
      };
    }

    // 搜身：把对方身上可拿的东西收走
    if (victim) {
      const carried = Object.values(ctx.state.objects).filter((o) => o.carriedBy === victim.id && o.tags.includes("可拿"));
      const limit = tier === "bigSuccess" ? carried.length : tier === "success" ? Math.ceil(carried.length * 0.75) : tier === "partial" ? Math.max(1, Math.ceil(carried.length * 0.4)) : 0;
      for (const it of carried.slice(0, limit)) {
        effects.push({ kind: "move_object", objectId: it.id, to: "player" });
        found.push(it.name);
      }
      effects.push({ kind: "time", minutes: rng.int(3, 6) });
      const crime = found.length > 0
        ? makeCrime(ctx, "petty_theft", "搜身拿走东西", { stolenAmount: 0, victimNpcId: victim.id })
        : undefined;
      return {
        effects,
        summary: found.length > 0 ? `你从她身上搜走了：${found.join("、")}。` : "她身上除了钥匙和纸巾，没什么值钱的。",
        crime,
      };
    }
    return { effects, summary: "没什么可搜的。" };
  },
};

// ---------------------------------------------------------------------------
// ⑥ 跟踪 / 跟去某处
// ---------------------------------------------------------------------------
const follow: RuleCard = {
  verb: "follow",
  label: "跟上去",
  target: "npc",
  risky: true,
  timeMinutes: [6, 12],
  validate(ctx) {
    const err = samePlaceNpcError(ctx);
    if (err) return err;
    const npc = ctx.npc!;
    if (!npc.condition.conscious) return "她昏迷着，不会带你去哪儿。";
    if (!npc.routeTo) return "她没有要离开的意思。";
    if (!ctx.state.anchors[npc.routeTo]) return "她的去路不明。";
    return null;
  },
  assess(ctx) {
    const npc = ctx.npc!;
    const p = ctx.player;
    const mods: Modifier[] = [
      { label: "敏捷", delta: (p.stats.agility - 50) * 0.5 },
      { label: "对方警觉", delta: -(npc.stats.alertness - 50) * 0.4 },
    ];
    if (ctx.anchor.lighting === "dark") mods.push({ label: "夜色掩护", delta: 10 });
    if (npc.tags.includes("警觉")) mods.push({ label: "她很警觉", delta: -15 });
    return { base: 55, mods };
  },
  resolve(ctx, tier, rng) {
    const npc = ctx.npc!;
    const dest = npc.routeTo!;
    const destName = ctx.state.anchors[dest]?.name ?? "别处";
    const effects: Effect[] = [{ kind: "time", minutes: rng.int(6, 12) }];
    if (tier === "bigSuccess" || tier === "success" || tier === "partial") {
      effects.push({ kind: "set_npc", npcId: npc.id, patch: { loc: dest, routeTo: null } });
      effects.push({ kind: "move_player", anchorId: dest });
      if (tier === "partial") effects.push({ kind: "set_flag", key: flagKey("noticed", npc.id), value: true });
      return {
        effects,
        summary:
          tier === "partial"
            ? `你一路跟到了${destName}，但最后几步她似乎回头看了一眼，像察觉到了什么。`
            : `你远远跟着她，一路到了${destName}，她没发现你。`,
      };
    }
    effects.push({ kind: "set_npc", npcId: npc.id, patch: { loc: dest, routeTo: null } });
    effects.push({ kind: "set_flag", key: flagKey("alert", npc.id), value: true });
    return { effects, summary: `她察觉有人跟着，脚步匆匆拐进了${destName}，你被甩在了原地。` };
  },
};

// ---------------------------------------------------------------------------
// ⑦ 藏人（塞进/丢进）
// ---------------------------------------------------------------------------
const hide: RuleCard = {
  verb: "hide",
  label: "藏起来",
  target: "npc",
  risky: true,
  timeMinutes: [4, 8],
  validate(ctx) {
    const err = samePlaceNpcError(ctx);
    if (err) return err;
    const npc = ctx.npc!;
    if (npc.condition.conscious) return "她还醒着，你没法把一个大活人藏进去。";
    if (npc.condition.hidden) return "她已经被藏起来了。";
    const dest = ctx.intent.destAnchorId ? ctx.state.anchors[ctx.intent.destAnchorId] : undefined;
    if (!dest) return "要藏到哪儿？没听明白。";
    if ((dest.areaId ?? dest.sceneId) !== (ctx.anchor.areaId ?? ctx.anchor.sceneId)) return "太远了，没法把人弄过去。";
    if (!dest.tags.includes("可藏")) return `${dest.name}没有能藏人的地方。`;
    return null;
  },
  assess(ctx) {
    const npc = ctx.npc!;
    const p = ctx.player;
    const mods: Modifier[] = [{ label: "体力", delta: (p.stats.physique - 50) * 0.6 }];
    if (npc.tags.includes("壮实")) mods.push({ label: "她体格不轻", delta: -15 });
    if (p.injuries.length > 0) mods.push({ label: "你身上有伤", delta: -10 });
    if (ctx.anchor.lighting === "dark") mods.push({ label: "光线昏暗", delta: 6 });
    return { base: 70, mods };
  },
  resolve(ctx, tier, rng) {
    const npc = ctx.npc!;
    const dest = ctx.state.anchors[ctx.intent.destAnchorId!]!;
    const effects: Effect[] = [{ kind: "time", minutes: rng.int(4, 8) }];
    if (tier === "bigSuccess" || tier === "success" || tier === "partial") {
      effects.push({ kind: "set_npc", npcId: npc.id, patch: { hidden: true, loc: dest.id } });
      effects.push({ kind: "move_player", anchorId: dest.id });
      effects.push({ kind: "set_flag", key: flagKey("hidden", npc.id), value: true });
      const crime = makeCrime(ctx, "concealment", "藏匿受害者", { notes: ["concealment", "victim_unconscious"], victimNpcId: npc.id });
      return {
        effects,
        summary:
          tier === "partial"
            ? `你连拖带抱把她塞进了${dest.name}，累得直喘气，心里很没底。`
            : `你把她塞进了${dest.name}，盖好，退后两步看了看，从外面看不出什么。`,
        crime,
      };
    }
    if (tier === "fail") {
      effects.push({ kind: "stat", target: "player", stat: "health", delta: -rng.int(1, 3) });
      return { effects, summary: "她比看起来沉得多，你试了几次都没能把她挪过去，只好先松了手。" };
    }
    effects.push({ kind: "stat", target: "player", stat: "health", delta: -rng.int(2, 5) });
    effects.push({ kind: "set_flag", key: flagKey("hidden", npc.id), value: false });
    return { effects, summary: "你脚下一滑，两个人差点一起摔在地上。你喘着粗气停下来，没能藏成。" };
  },
};

// ---------------------------------------------------------------------------
// ⑧ 搬运（拖/搬/带 到另一个锚点）
// ---------------------------------------------------------------------------
const move: RuleCard = {
  verb: "move",
  label: "搬运",
  target: "npc",
  risky: true,
  timeMinutes: [4, 9],
  validate(ctx) {
    const err = samePlaceNpcError(ctx);
    if (err) return err;
    const npc = ctx.npc!;
    if (npc.condition.conscious && !npc.condition.restrained) return "她醒着又没被捆住，不会乖乖让你搬。";
    const dest = ctx.intent.destAnchorId ? ctx.state.anchors[ctx.intent.destAnchorId] : undefined;
    if (!dest) return "要搬到哪儿？没听明白。";
    if (dest.id === ctx.player.loc) return "她就在这儿。";
    if ((dest.areaId ?? dest.sceneId) !== (ctx.anchor.areaId ?? ctx.anchor.sceneId)) return "太远了，没法把人弄过去。";
    return null;
  },
  assess(ctx) {
    const npc = ctx.npc!;
    const p = ctx.player;
    const mods: Modifier[] = [{ label: "体力", delta: (p.stats.physique - 50) * 0.6 }];
    if (npc.tags.includes("壮实")) mods.push({ label: "她体格不轻", delta: -15 });
    if (p.injuries.length > 0) mods.push({ label: "你身上有伤", delta: -10 });
    return { base: 75, mods };
  },
  resolve(ctx, tier, rng) {
    const npc = ctx.npc!;
    const dest = ctx.state.anchors[ctx.intent.destAnchorId!]!;
    const effects: Effect[] = [{ kind: "time", minutes: rng.int(4, 9) }];
    if (tier === "bigSuccess" || tier === "success" || tier === "partial") {
      effects.push({ kind: "set_npc", npcId: npc.id, patch: { loc: dest.id } });
      effects.push({ kind: "move_player", anchorId: dest.id });
      return { effects, summary: `你把她弄到了${dest.name}。` };
    }
    effects.push({ kind: "stat", target: "player", stat: "health", delta: -rng.int(1, 3) });
    return { effects, summary: "她比看起来沉，你挪了几步就没了力气，只好放下。" };
  },
};

// ---------------------------------------------------------------------------
// ⑨ 其他轻动作（说/劝/骗/等/给/帮/用/离开）
// ---------------------------------------------------------------------------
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
    if (hasFlag(ctx.state, flagKey("yield", npc.id))) mods.push({ label: "对方已经服软", delta: 20 });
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
  threaten,
  give,
  take,
  search,
  follow,
  strike,
  restrain,
  hide,
  move,
  use: talk,
  help,
  wait,
  leave,
};

export { clampChance };
