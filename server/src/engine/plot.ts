/**
 * Wave48 剧情框架（只留框架，重点剧情内容后置一条不写）：
 * PlotDef 分阶段定义 + 条件词表 + 服务端确定性求值器 + 触发推进状态机
 * + 阶段轨迹覆写合并 + 展示视图（阶段名+模糊线索）+ 简报 brief 构造。
 * 纯函数、无 DB 依赖，可被 Node 直接单测；actions 只负责取数/落库/通知。
 *
 * 铁律（总方案 §9）：
 * - 阶段推进只能由规则触发点求值（见面/送礼/对话回合后/进入地点/跨天），
 *   AI 不能提前演出后续阶段、不能自行推进（简报只注入当前阶段 brief）。
 * - 成人向阶段：NPC 与玩家均成年 + 成人模式开启 + 玩家确认卡自愿推进，
 *   四者缺一不触发；未成年 NPC 无剧情接口（plotDefFor 恒 null）。
 * - 展示只给阶段名 + 模糊线索，不露精确条件清单。
 */
import { mergedBlockAt, mergedDayBlocks, type ScheduleBlock } from "../content/npc-roster.ts";

export { mergedBlockAt, mergedDayBlocks };
import type { PlotStageBrief } from "./story/brief.ts";
import type { StatKey } from "./stats.ts";

// ---------------------------------------------------------------------------
// 定义：PlotDef / PlotStage / 条件词表
// ---------------------------------------------------------------------------

/** 五维中文名（条件词表口径）→ stats.ts StatKey */
export const PLOT_STAT_KEYS = {
  力量: "strength",
  敏捷: "agility",
  体质: "constitution",
  魅力: "charm",
  智力: "intelligence",
} as const satisfies Record<string, StatKey>;
export type PlotStatLabel = keyof typeof PLOT_STAT_KEYS;

/**
 * 条件词表（AND 语义：全部满足才可进入该阶段）。
 * 数值口径：好感/信任/熟悉度统一 0–100；金钱为现金；车辆档位派生
 * （无车 0 / 电动车·三轮 1 / 汽车 2）；住房取 lease/ownedHome 小区 id；
 * 见面次数为剧情状态计数（startStory 新建会话 +1）。
 */
export type PlotCondition =
  | { kind: "affection"; min: number }
  | { kind: "trust"; min: number }
  | { kind: "familiarity"; min: number }
  | { kind: "stat"; stat: PlotStatLabel; min: number }
  | { kind: "money"; min: number }
  | { kind: "hasItem"; itemId: string; qty?: number }
  | { kind: "housing"; compoundId?: string; mode: "rent" | "own" | "any" }
  | { kind: "vehicle"; tierMin: number }
  | { kind: "metCount"; min: number }
  | { kind: "contactAdded" }
  | { kind: "flag"; key: string }
  | { kind: "adultMode" };

export type PlotTriggerOn = "meet" | "talk" | "gift" | "enter" | "dayStart";

export interface PlotTrigger {
  /** 哪些触发点可推进进入本阶段 */
  on: PlotTriggerOn[];
  /** 限定触发地点（enter 时为到达场景；其余触发时为玩家当前场景） */
  placeId?: string;
  /** 限定触发时段 [fromMinute, toMinute)（当日分钟） */
  timeWindow?: [number, number];
  /** 限定星期（bit0=周一 … bit6=周日），省略=每天 */
  weekdayMask?: number;
}

export interface PlotChoiceOption {
  id: string;
  label: string;
  /** 选定后写入 player.flags.plotFlags 的标记（后续阶段 flag 条件可用） */
  flag?: string;
}

/** 关键抉择：条件达标后先挂待确认，玩家在确认卡选定才推进（自愿推进落点） */
export interface PlotChoice {
  prompt: string;
  options: PlotChoiceOption[];
}

export interface PlotRewards {
  affection?: number;
  trust?: number;
  money?: number;
  itemId?: string;
  flag?: string;
}

export interface PlotStage {
  id: string;
  title: string;
  /** 展示用模糊线索（不写精确条件数值） */
  clue: string;
  /** 本阶段简报注入：处境/可发生/不可发生/含蓄提示（只注入当前阶段） */
  brief: {
    situation: string;
    canHappen: string;
    cannotHappen: string;
    /** 含蓄提示素材：自然带过下一阶段的方向，不直说条件 */
    hint?: string;
    summary?: string;
  };
  /** 进入本阶段的全部前置条件（AND）；阶段 0 为起始阶段，恒空 */
  conditions: PlotCondition[];
  trigger: PlotTrigger;
  /** 本阶段轨迹覆写（与基础周轨迹合并，覆写块替换重叠时段） */
  scheduleOverride?: ScheduleBlock[];
  choice?: PlotChoice;
  /** 成人向阶段：双方成年+成人模式+确认卡自愿推进，缺一不触发 */
  adult?: boolean;
  rewards?: PlotRewards;
}

export interface PlotDef {
  id: string;
  npcId: string;
  stages: PlotStage[];
}

// ---------------------------------------------------------------------------
// 状态（存 npc_states.flags.plot，无新表无迁移）
// ---------------------------------------------------------------------------

export interface PlotState {
  plotId: string;
  stageIndex: number;
  metCount: number;
  enteredDay: number;
  /** 条件已达标、等玩家确认卡选定的下一阶段 id（没有为 null） */
  pendingChoiceStageId: string | null;
  completed: boolean;
  choices: Record<string, string>;
  history: Array<{ stageId: string; day: number; via: string }>;
}

export function initialPlotState(def: PlotDef, day: number): PlotState {
  return {
    plotId: def.id,
    stageIndex: 0,
    metCount: 0,
    enteredDay: day,
    pendingChoiceStageId: null,
    completed: def.stages.length <= 1,
    choices: {},
    history: def.stages[0] ? [{ stageId: def.stages[0].id, day, via: "start" }] : [],
  };
}

/** flags.plot 任意形状 → 合法 PlotState；坏数据/剧情不匹配返回 null（重新起始） */
export function normalizePlotState(raw: unknown, def: PlotDef): PlotState | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const s = raw as Partial<PlotState>;
  if (s.plotId !== def.id) return null;
  const stageIndex = typeof s.stageIndex === "number" ? Math.floor(s.stageIndex) : 0;
  if (stageIndex < 0 || stageIndex >= def.stages.length) return null;
  return {
    plotId: def.id,
    stageIndex,
    metCount: typeof s.metCount === "number" ? Math.max(0, Math.floor(s.metCount)) : 0,
    enteredDay: typeof s.enteredDay === "number" ? s.enteredDay : 0,
    pendingChoiceStageId: typeof s.pendingChoiceStageId === "string" ? s.pendingChoiceStageId : null,
    completed: s.completed === true || stageIndex >= def.stages.length - 1,
    choices: s.choices && typeof s.choices === "object" ? { ...(s.choices as Record<string, string>) } : {},
    history: Array.isArray(s.history)
      ? s.history.filter(
          (h): h is PlotState["history"][number] =>
            !!h && typeof h === "object" && typeof (h as { stageId?: unknown }).stageId === "string",
        )
      : [],
  };
}

// ---------------------------------------------------------------------------
// 求值上下文与条件求值器（服务端确定性，actions 取数喂入）
// ---------------------------------------------------------------------------

export interface PlotEvalContext {
  npcAge: number;
  playerAge: number;
  adultMode: boolean;
  affection: number;
  trust: number;
  familiarity: number;
  contactAdded: boolean;
  stats: Record<StatKey, number>;
  money: number;
  /** itemId → 数量 */
  inventory: Record<string, number>;
  /** 租住小区 id（flags.lease.compoundId），无为 null */
  rentCompoundId: string | null;
  /** 自有房小区 id（flags.ownedHome.compoundId），无为 null */
  ownCompoundId: string | null;
  /** 车辆档位：无车 0 / 电动车·三轮 1 / 汽车 2 */
  vehicleTier: number;
  metCount: number;
  /** player.flags.plotFlags 标记集 */
  flags: Record<string, boolean>;
}

/** 车辆档位派生（vehicles.kind 无 tier 字段，按 kind 派生，方案 §9.2 定死口径） */
export function vehicleTierOf(kinds: string[]): number {
  if (kinds.includes("car")) return 2;
  if (kinds.includes("ebike") || kinds.includes("tricycle")) return 1;
  return 0;
}

export function evaluateCondition(cond: PlotCondition, ctx: PlotEvalContext): boolean {
  switch (cond.kind) {
    case "affection": return ctx.affection >= cond.min;
    case "trust": return ctx.trust >= cond.min;
    case "familiarity": return ctx.familiarity >= cond.min;
    case "stat": return (ctx.stats[PLOT_STAT_KEYS[cond.stat]] ?? 0) >= cond.min;
    case "money": return ctx.money >= cond.min;
    case "hasItem": return (ctx.inventory[cond.itemId] ?? 0) >= (cond.qty ?? 1);
    case "housing": {
      const rentOk = ctx.rentCompoundId !== null
        && (cond.compoundId === undefined || ctx.rentCompoundId === cond.compoundId);
      const ownOk = ctx.ownCompoundId !== null
        && (cond.compoundId === undefined || ctx.ownCompoundId === cond.compoundId);
      return cond.mode === "rent" ? rentOk : cond.mode === "own" ? ownOk : rentOk || ownOk;
    }
    case "vehicle": return ctx.vehicleTier >= cond.tierMin;
    case "metCount": return ctx.metCount >= cond.min;
    case "contactAdded": return ctx.contactAdded;
    case "flag": return ctx.flags[cond.key] === true;
    case "adultMode": return ctx.adultMode && ctx.npcAge >= 18 && ctx.playerAge >= 18;
  }
}

/** 成人向阶段硬门槛：双方成年 + 成人模式（自愿推进由确认卡另行保证） */
export function adultGateOk(stage: PlotStage, ctx: PlotEvalContext): boolean {
  if (!stage.adult) return true;
  return ctx.npcAge >= 18 && ctx.playerAge >= 18 && ctx.adultMode;
}

export function stageConditionsMet(stage: PlotStage, ctx: PlotEvalContext): boolean {
  return adultGateOk(stage, ctx) && stage.conditions.every((c) => evaluateCondition(c, ctx));
}

// ---------------------------------------------------------------------------
// 触发与推进状态机（一次触发事件最多推进一阶段，防连跳）
// ---------------------------------------------------------------------------

export interface PlotTriggerEvent {
  on: PlotTriggerOn;
  /** 玩家当前/到达场景 id */
  sceneId: string;
  weekday: number;
  minuteOfDay: number;
  day: number;
}

export interface PlotAdvanceResult {
  state: PlotState;
  /** 本次实际推进进入的阶段（没有为 null） */
  advancedTo: PlotStage | null;
  /** 本次新挂起的待确认抉择阶段（没有为 null） */
  pendingChoice: PlotStage | null;
  /** 状态是否变化（需落库） */
  changed: boolean;
}

function triggerMatches(stage: PlotStage, event: PlotTriggerEvent): boolean {
  const t = stage.trigger;
  if (!t.on.includes(event.on)) return false;
  if (t.placeId !== undefined && t.placeId !== event.sceneId) return false;
  if (t.weekdayMask !== undefined && (t.weekdayMask & (1 << event.weekday)) === 0) return false;
  if (t.timeWindow !== undefined) {
    const [from, to] = t.timeWindow;
    if (event.minuteOfDay < from || event.minuteOfDay >= to) return false;
  }
  return true;
}

/** 进入阶段是否必须先过确认卡：作者写了 choice，或成人向阶段（自愿推进） */
export function stageNeedsChoice(stage: PlotStage): boolean {
  return stage.choice !== undefined || stage.adult === true;
}

function enterStage(state: PlotState, def: PlotDef, index: number, day: number, via: string): PlotState {
  const stage = def.stages[index]!;
  return {
    ...state,
    stageIndex: index,
    enteredDay: day,
    pendingChoiceStageId: null,
    completed: index >= def.stages.length - 1,
    history: [...state.history, { stageId: stage.id, day, via }],
  };
}

/**
 * 触发点求值：下一阶段触发方式/地点/时段匹配且条件全满足才推进；
 * 需抉择的阶段只挂 pendingChoice，等 confirmPlotChoice 复核后推进。
 * 条件未达/触发不匹配：状态原样返回（changed=false，除非 metCount 已由调用方计）。
 */
export function evaluatePlotTrigger(
  def: PlotDef,
  state: PlotState,
  ctx: PlotEvalContext,
  event: PlotTriggerEvent,
): PlotAdvanceResult {
  const next = def.stages[state.stageIndex + 1];
  if (!next || state.pendingChoiceStageId === next.id) {
    return { state, advancedTo: null, pendingChoice: null, changed: false };
  }
  if (!triggerMatches(next, event) || !stageConditionsMet(next, ctx)) {
    return { state, advancedTo: null, pendingChoice: null, changed: false };
  }
  if (stageNeedsChoice(next)) {
    return {
      state: { ...state, pendingChoiceStageId: next.id },
      advancedTo: null,
      pendingChoice: next,
      changed: true,
    };
  }
  return {
    state: enterStage(state, def, state.stageIndex + 1, event.day, event.on),
    advancedTo: next,
    pendingChoice: null,
    changed: true,
  };
}

/**
 * 确认卡选定：服务端复核待确认阶段仍是下一阶段、条件与成人门槛仍满足、
 * 选项合法，才推进。复核不过返回 advancedTo=null（状态不变，不报错给 AI 通道）。
 */
export function confirmPlotChoice(
  def: PlotDef,
  state: PlotState,
  ctx: PlotEvalContext,
  optionId: string,
  day: number,
): PlotAdvanceResult & { option: PlotChoiceOption | null } {
  const next = def.stages[state.stageIndex + 1];
  if (!next || state.pendingChoiceStageId !== next.id || !stageConditionsMet(next, ctx)) {
    return { state, advancedTo: null, pendingChoice: null, changed: false, option: null };
  }
  const options = next.choice?.options ?? [{ id: "continue", label: "继续" }];
  const option = options.find((o) => o.id === optionId) ?? null;
  if (!option) return { state, advancedTo: null, pendingChoice: null, changed: false, option: null };
  const entered = enterStage(state, def, state.stageIndex + 1, day, "choice");
  return {
    state: { ...entered, choices: { ...entered.choices, [next.id]: option.id } },
    advancedTo: next,
    pendingChoice: null,
    changed: true,
    option,
  };
}

// ---------------------------------------------------------------------------
// 轨迹覆写合并（覆写块切分并替换重叠的基础块，结果平铺无重叠）
// ---------------------------------------------------------------------------

/** 当前阶段的轨迹覆写块（无剧情/无覆写返回 undefined） */
export function currentOverrideOf(def: PlotDef, state: PlotState): ScheduleBlock[] | undefined {
  return def.stages[state.stageIndex]?.scheduleOverride;
}

// ---------------------------------------------------------------------------
// 展示视图与简报 brief（只露当前阶段，不露条件清单与后续阶段）
// ---------------------------------------------------------------------------

export interface PlotView {
  plotId: string;
  stageTitle: string;
  /** 模糊线索（当前阶段 clue；有待确认抉择时为抉择提示） */
  clue: string;
  completed: boolean;
  pendingChoice: { prompt: string; options: Array<{ id: string; label: string }> } | null;
}

export function plotViewOf(def: PlotDef, state: PlotState): PlotView {
  const stage = def.stages[state.stageIndex]!;
  const pending = def.stages[state.stageIndex + 1];
  const hasPending = pending !== undefined && state.pendingChoiceStageId === pending.id;
  return {
    plotId: def.id,
    stageTitle: stage.title,
    clue: stage.clue,
    completed: state.completed,
    pendingChoice: hasPending
      ? {
          prompt: pending.choice?.prompt ?? "接下来怎么做，由你决定。",
          options: (pending.choice?.options ?? [{ id: "continue", label: "继续" }])
            .map((o) => ({ id: o.id, label: o.label })),
        }
      : null,
  };
}

/**
 * 当前阶段 brief（复用 Wave47 PlotStageBrief 接口）：只注入当前阶段
 * 处境/可发生/不可发生 + 含蓄提示；后续阶段内容一字不进简报。
 */
export function plotBriefOf(def: PlotDef, state: PlotState): PlotStageBrief {
  const stage = def.stages[state.stageIndex]!;
  return {
    plotId: def.id,
    stageTitle: stage.title,
    situation: stage.brief.situation,
    canHappen: stage.brief.canHappen,
    cannotHappen: stage.brief.cannotHappen,
    ...(stage.brief.hint ? { hint: stage.brief.hint } : {}),
    ...(stage.brief.summary ? { stageSummary: stage.brief.summary } : {}),
  };
}

// ---------------------------------------------------------------------------
// 定义校验（注册表/测试断言用；正式内容上线前必须过）
// ---------------------------------------------------------------------------

export function validatePlotDef(def: PlotDef, npcAge: number): string[] {
  const errors: string[] = [];
  if (npcAge < 18) errors.push("未成年 NPC 不得挂载剧情");
  if (def.stages.length === 0) errors.push("剧情至少一个阶段");
  const ids = new Set<string>();
  def.stages.forEach((stage, i) => {
    if (ids.has(stage.id)) errors.push(`阶段 id 重复：${stage.id}`);
    ids.add(stage.id);
    if (i === 0 && stage.conditions.length > 0) errors.push("阶段 0 为起始阶段，不得带进入条件");
    if (stage.choice && stage.choice.options.length < 2) {
      errors.push(`阶段 ${stage.id} 抉择至少两个选项`);
    }
    for (const block of stage.scheduleOverride ?? []) {
      if (block.to <= block.from || block.from < 0 || block.to > 1440) {
        errors.push(`阶段 ${stage.id} 轨迹覆写时段非法：${block.from}-${block.to}`);
      }
      if (!block.sceneId) errors.push(`阶段 ${stage.id} 轨迹覆写缺 sceneId`);
    }
    if (stage.trigger.timeWindow) {
      const [from, to] = stage.trigger.timeWindow;
      if (to <= from || from < 0 || to > 1440) errors.push(`阶段 ${stage.id} 触发时段非法`);
    }
  });
  return errors;
}
