import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  confirmPlotChoice,
  currentOverrideOf,
  evaluateCondition,
  evaluatePlotTrigger,
  initialPlotState,
  mergedDayBlocks,
  normalizePlotState,
  plotBriefOf,
  plotViewOf,
  validatePlotDef,
  vehicleTierOf,
  type PlotDef,
  type PlotEvalContext,
  type PlotTriggerEvent,
} from "../src/engine/plot.ts";
import { PLOT_DEFS, TEST_PLOT_DEF, TEST_PLOT_NPC_ID, plotDefFor } from "../src/content/plots.ts";
import {
  mergedBlockAt,
  npcDefOf,
  NPC_ROSTER,
  trajectoryViewOf,
} from "../src/content/npc-roster.ts";
import {
  buildTavernBrief,
  characterCardOf,
  plotStageBriefOf,
  plotStageBriefText,
  trajectoryContextOf,
} from "../src/engine/story/brief.ts";
import { SCENES } from "../src/content/world.ts";

const actionsSrc = readFileSync(new URL("../src/actions.ts", import.meta.url), "utf8");
const appSrc = readFileSync(new URL("../../client/src/App.tsx", import.meta.url), "utf8");
const phoneSrc = readFileSync(new URL("../../client/src/phone/PhoneShell.tsx", import.meta.url), "utf8");

const lin = npcDefOf(TEST_PLOT_NPC_ID)!;

function ctx(patch: Partial<PlotEvalContext> = {}): PlotEvalContext {
  return {
    npcAge: 24,
    playerAge: 25,
    adultMode: true,
    affection: 0,
    trust: 0,
    familiarity: 0,
    contactAdded: false,
    stats: { strength: 50, agility: 50, constitution: 50, charm: 50, intelligence: 50 },
    money: 0,
    inventory: {},
    rentCompoundId: null,
    ownCompoundId: null,
    vehicleTier: 0,
    metCount: 0,
    flags: {},
    ...patch,
  };
}

const ev = (patch: Partial<PlotTriggerEvent> = {}): PlotTriggerEvent => ({
  on: "talk",
  sceneId: "scene_oldtown_chengnan_street",
  weekday: 2,
  minuteOfDay: 20 * 60,
  day: 3,
  ...patch,
});

test("wave48 条件词表逐项求值（好感/信任/五维/金钱/物品/住房/车辆/见面/成人模式等）", () => {
  const c = ctx({
    affection: 30, trust: 20, familiarity: 40, contactAdded: true,
    stats: { strength: 61, agility: 62, constitution: 63, charm: 64, intelligence: 65 },
    money: 5000, inventory: { item_book: 2 },
    rentCompoundId: "compound_a", vehicleTier: 1, metCount: 3,
    flags: { met_before: true },
  });
  assert.equal(evaluateCondition({ kind: "affection", min: 30 }, c), true);
  assert.equal(evaluateCondition({ kind: "affection", min: 31 }, c), false);
  assert.equal(evaluateCondition({ kind: "trust", min: 20 }, c), true);
  assert.equal(evaluateCondition({ kind: "familiarity", min: 41 }, c), false);
  for (const [stat, min] of [["力量", 61], ["敏捷", 62], ["体质", 63], ["魅力", 64], ["智力", 65]] as const) {
    assert.equal(evaluateCondition({ kind: "stat", stat, min }, c), true, stat);
    assert.equal(evaluateCondition({ kind: "stat", stat, min: min + 1 }, c), false, stat);
  }
  assert.equal(evaluateCondition({ kind: "money", min: 5000 }, c), true);
  assert.equal(evaluateCondition({ kind: "hasItem", itemId: "item_book", qty: 2 }, c), true);
  assert.equal(evaluateCondition({ kind: "hasItem", itemId: "item_book", qty: 3 }, c), false);
  assert.equal(evaluateCondition({ kind: "housing", compoundId: "compound_a", mode: "rent" }, c), true);
  assert.equal(evaluateCondition({ kind: "housing", compoundId: "compound_a", mode: "own" }, c), false);
  assert.equal(evaluateCondition({ kind: "housing", compoundId: "compound_a", mode: "any" }, c), true);
  assert.equal(evaluateCondition({ kind: "housing", mode: "any" }, c), true, "省略小区=任意住处");
  assert.equal(evaluateCondition({ kind: "housing", compoundId: "compound_b", mode: "any" }, c), false);
  assert.equal(evaluateCondition({ kind: "vehicle", tierMin: 1 }, c), true);
  assert.equal(evaluateCondition({ kind: "vehicle", tierMin: 2 }, c), false);
  assert.equal(evaluateCondition({ kind: "metCount", min: 3 }, c), true);
  assert.equal(evaluateCondition({ kind: "contactAdded" }, c), true);
  assert.equal(evaluateCondition({ kind: "flag", key: "met_before" }, c), true);
  assert.equal(evaluateCondition({ kind: "flag", key: "nope" }, c), false);
  assert.equal(evaluateCondition({ kind: "adultMode" }, c), true);
  assert.equal(evaluateCondition({ kind: "adultMode" }, ctx({ adultMode: false })), false);
  assert.equal(evaluateCondition({ kind: "adultMode" }, ctx({ npcAge: 17 })), false);
  assert.equal(vehicleTierOf([]), 0);
  assert.equal(vehicleTierOf(["ebike"]), 1);
  assert.equal(vehicleTierOf(["tricycle", "car"]), 2);
});

test("wave48 正式口径：525 重点 plotId 全 null、注册表空、测试开关关无剧情", () => {
  const key = NPC_ROSTER.filter((n) => n.tier === "core" || n.tier === "key");
  assert.equal(key.length, 525);
  assert.ok(key.every((n) => n.plotId === null), "正式重点剧情内容一条不写");
  assert.equal(PLOT_DEFS.length, 0);
  assert.equal(plotDefFor(lin, false), null, "测试开关默认关");
  assert.equal(plotDefFor(lin, true)?.id, TEST_PLOT_DEF.id);
  const common = NPC_ROSTER.find((n) => n.tier === "common" && n.age >= 18)!;
  assert.equal(plotDefFor(common, true), null, "普通人无剧情接口");
  const minor = NPC_ROSTER.find((n) => n.age < 18)!;
  assert.equal(plotDefFor(minor, true), null, "未成年无剧情接口");
  assert.deepEqual(validatePlotDef(TEST_PLOT_DEF, lin.age), []);
  assert.ok(validatePlotDef(TEST_PLOT_DEF, 17).length > 0, "未成年挂载校验报错");
  assert.ok(SCENES["scene_oldtown_chengnan_street"], "覆写落点场景存在");
});

test("wave48 测试剧情全链路：未达不触发→达标推进→覆写→抉择确认→完成", () => {
  const def = TEST_PLOT_DEF;
  let state = initialPlotState(def, 0);
  assert.equal(state.stageIndex, 0);
  // 条件未达（好感 5 / 见面 1）：talk 不触发
  let r = evaluatePlotTrigger(def, state, ctx({ affection: 5, metCount: 1 }), ev());
  assert.equal(r.advancedTo, null);
  assert.equal(r.changed, false);
  // 触发方式不匹配（enter 不在 talk/gift）：达标也不推进
  r = evaluatePlotTrigger(def, state, ctx({ affection: 20, metCount: 3 }), ev({ on: "enter" }));
  assert.equal(r.advancedTo, null, "阶段推进只能规则触发点求值");
  // 达标 + talk 触发 → 推进阶段 1
  r = evaluatePlotTrigger(def, state, ctx({ affection: 10, metCount: 2 }), ev());
  assert.equal(r.advancedTo?.id, "test_familiar");
  state = r.state;
  assert.equal(state.stageIndex, 1);
  // 轨迹覆写生效：晚 20:00 合并轨迹落在城南步行街，行踪显示时段+地点名
  const override = currentOverrideOf(def, state);
  assert.ok(override && override.length > 0);
  const merged = mergedBlockAt(lin, override, 2, 20 * 60);
  assert.equal(merged?.sceneId, "scene_oldtown_chengnan_street");
  const rows = trajectoryViewOf(lin, true, 2, 20 * 60, override)!;
  const cur = rows.find((row) => row.current)!;
  assert.equal(cur.sceneName, "城南步行街");
  assert.equal(cur.fromLabel, "19:00");
  assert.equal(cur.toLabel, "21:00");
  // 合并平铺无重叠无空缺（覆写切分基础块）
  const blocks = mergedDayBlocks(lin.schedule, override, 2);
  for (let i = 1; i < blocks.length; i += 1) {
    assert.equal(blocks[i]!.from, blocks[i - 1]!.to, `平铺衔接 ${i}`);
  }
  // 阶段 2 信任未达：不挂抉择
  r = evaluatePlotTrigger(def, state, ctx({ trust: 3 }), ev({ on: "meet" }));
  assert.equal(r.pendingChoice, null);
  assert.equal(r.changed, false);
  // 信任达标：只挂待确认，不直接推进（自愿推进）
  r = evaluatePlotTrigger(def, state, ctx({ trust: 5 }), ev({ on: "meet" }));
  assert.equal(r.advancedTo, null);
  assert.equal(r.pendingChoice?.id, "test_promise");
  state = r.state;
  const view = plotViewOf(def, state);
  assert.equal(view.stageTitle, "常来常往");
  assert.ok(view.pendingChoice && view.pendingChoice.options.length === 2);
  assert.ok(!view.clue.includes("5"), "展示不露精确条件");
  // 非法选项不推进；合法选项复核通过推进并完成
  let c = confirmPlotChoice(def, state, ctx({ trust: 5 }), "nope", 4);
  assert.equal(c.advancedTo, null);
  c = confirmPlotChoice(def, state, ctx({ trust: 0 }), "help", 4);
  assert.equal(c.advancedTo, null, "确认时条件回落则复核不过");
  c = confirmPlotChoice(def, state, ctx({ trust: 5 }), "help", 4);
  assert.equal(c.advancedTo?.id, "test_promise");
  assert.equal(c.option?.flag, "test_plot_helped");
  assert.equal(c.state.completed, true);
  assert.equal(c.state.choices["test_promise"], "help");
  // 状态归一化往返
  assert.deepEqual(normalizePlotState(JSON.parse(JSON.stringify(c.state)), def), c.state);
  assert.equal(normalizePlotState({ plotId: "other" }, def), null);
});

test("wave48 简报只注入当前阶段：含处境/可发生/不可发生/含蓄提示，不含后续阶段", () => {
  const def = TEST_PLOT_DEF;
  const state = initialPlotState(def, 0);
  const brief = plotStageBriefOf(lin, plotBriefOf(def, state))!;
  const text = plotStageBriefText(brief);
  assert.ok(text.includes("初识") && text.includes("刚认识不久"));
  assert.ok(text.includes("不可以发生") && text.includes("不要提前演出后续阶段"));
  assert.ok(text.includes("含蓄提示素材"));
  assert.ok(!text.includes("一个约定"), "后续阶段标题不进简报");
  assert.ok(!text.includes("想拜托你的事，到了"), "后续阶段线索不进简报");
  assert.equal(plotStageBriefOf(lin), null, "未挂载恒 null（Wave47 兼容）");
  assert.equal(plotStageBriefOf(null, brief), null);
  const minor = NPC_ROSTER.find((n) => n.age < 18)!;
  assert.equal(plotStageBriefOf(minor, brief), null, "未成年无简报剧情段");
  // 整份酒馆简报含当前阶段、不含后续；轨迹语境吃覆写
  const stage1 = { ...state, stageIndex: 1 };
  const full = buildTavernBrief({
    card: characterCardOf(lin),
    plotBrief: plotBriefOf(def, stage1),
    relation: { affection: 15, trust: 5, familiarity: 20, contactAdded: false, giftedToday: false, lastTalkDay: 0 },
    absMinute: 2 * 1440 + 20 * 60,
    sceneName: "城南步行街",
    anchorName: "步行街",
    trajectory: trajectoryContextOf(lin, 2 * 1440 + 20 * 60, [], currentOverrideOf(def, stage1)),
    nearbyPeople: [],
    nearbyThings: [],
    playerName: "玩家",
    playerSummary: [],
    recentTurns: [],
    earlierSummary: [],
    longMemories: [],
    stageSummary: null,
    playerText: "晚上好",
  });
  assert.ok(full.includes("【剧情阶段：常来常往】"));
  assert.ok(full.includes("城南步行街"), "简报轨迹语境随覆写更新");
  assert.ok(!full.includes("一个约定"));
});

test("wave48 成人向阶段门槛：双方成年+成人模式+确认卡，缺一不触发", () => {
  const def: PlotDef = {
    id: "plot_adult_test",
    npcId: lin.id,
    stages: [
      {
        id: "a0", title: "日常", clue: "日常。",
        brief: { situation: "日常", canHappen: "闲聊", cannotHappen: "无" },
        conditions: [], trigger: { on: ["meet"] },
      },
      {
        id: "a1", title: "成人阶段", clue: "更进一步。",
        brief: { situation: "s", canHappen: "c", cannotHappen: "n" },
        conditions: [{ kind: "affection", min: 50 }],
        trigger: { on: ["talk"] },
        adult: true,
      },
    ],
  };
  const state = initialPlotState(def, 0);
  const full = ctx({ affection: 60 });
  for (const [label, patch] of [
    ["NPC 未成年", { npcAge: 17 }],
    ["玩家未成年", { playerAge: 17 }],
    ["成人模式关", { adultMode: false }],
  ] as const) {
    const r = evaluatePlotTrigger(def, state, { ...full, ...patch }, ev());
    assert.equal(r.pendingChoice, null, label);
    assert.equal(r.changed, false, label);
  }
  // 全满足也只挂确认卡（自愿推进），不直接推进
  const r = evaluatePlotTrigger(def, state, full, ev());
  assert.equal(r.advancedTo, null);
  assert.equal(r.pendingChoice?.id, "a1");
  const view = plotViewOf(def, r.state);
  assert.deepEqual(view.pendingChoice?.options, [{ id: "continue", label: "继续" }]);
  // 确认时成人模式被关 → 复核不过
  assert.equal(confirmPlotChoice(def, r.state, { ...full, adultMode: false }, "continue", 1).advancedTo, null);
  assert.equal(confirmPlotChoice(def, r.state, full, "continue", 1).advancedTo?.id, "a1");
});

test("wave48 触发地点/时段/星期限定与一次一阶段", () => {
  const stage = (id: string, trigger: PlotDef["stages"][number]["trigger"]): PlotDef["stages"][number] => ({
    id, title: id, clue: id,
    brief: { situation: "s", canHappen: "c", cannotHappen: "n" },
    conditions: [], trigger,
  });
  const def: PlotDef = {
    id: "plot_trigger_test",
    npcId: lin.id,
    stages: [
      stage("t0", { on: ["meet"] }),
      stage("t1", { on: ["enter"], placeId: "scene_x", timeWindow: [19 * 60, 21 * 60], weekdayMask: 0b0000100 }),
      stage("t2", { on: ["enter"] }),
    ],
  };
  const state = initialPlotState(def, 0);
  const base = ev({ on: "enter", sceneId: "scene_x", weekday: 2, minuteOfDay: 20 * 60 });
  assert.equal(evaluatePlotTrigger(def, state, ctx(), { ...base, sceneId: "scene_y" }).advancedTo, null, "地点不符");
  assert.equal(evaluatePlotTrigger(def, state, ctx(), { ...base, minuteOfDay: 18 * 60 }).advancedTo, null, "时段不符");
  assert.equal(evaluatePlotTrigger(def, state, ctx(), { ...base, weekday: 3 }).advancedTo, null, "星期不符");
  const r = evaluatePlotTrigger(def, state, ctx(), base);
  assert.equal(r.advancedTo?.id, "t1", "一次触发只推进一阶段，不连跳 t2");
  assert.equal(r.state.stageIndex, 1);
});

test("wave48 actions 接线：五触发点/确认卡/展示/覆写在场/测试开关", () => {
  // 触发点：meet(startStory 计见面)/gift/talk(简报预检+回合后)/enter/dayStart
  assert.ok(actionsSrc.includes('checkPlotTrigger(ctx, args.saveId, profile.id, "meet", { countMeet: true })'));
  assert.ok(actionsSrc.includes('checkPlotTrigger(ctx, args.saveId, args.npcId, "gift")'));
  assert.ok(actionsSrc.includes('checkPlotTrigger(ctx, session.saveId, npc.id, "talk")'));
  assert.ok(actionsSrc.includes('checkPlotTrigger(ctx, sessionRow.saveId, npcState.id, "talk")'));
  assert.ok(actionsSrc.includes('checkAllPlotTriggers(ctx, saveId, "enter"'));
  assert.ok(actionsSrc.includes('checkAllPlotTriggers(ctx, saveId, "dayStart"'));
  // 简报注入当前阶段 + 轨迹覆写；确认卡 action 服务端复核
  assert.ok(actionsSrc.includes("plotBriefOf(plotRuntime.def, plotRuntime.state)"));
  assert.ok(actionsSrc.includes("currentOverrideOf(plotRuntime.def, plotRuntime.state)"));
  assert.ok(actionsSrc.includes("confirmPlotChoice: defineAction({"));
  assert.ok(actionsSrc.includes("confirmPlotChoiceRule("));
  // 在场覆写调整三处（场景人物/人物页/送礼当面校验）
  assert.equal(actionsSrc.split("applyPlotOverridesToPeople(").length - 1, 4, "定义+3 调用");
  // 展示字段与测试开关
  assert.ok(actionsSrc.includes("plot: plotViewShape"));
  assert.ok(actionsSrc.includes("plotTestEnabled"));
  assert.ok(appSrc.includes("confirmPlotChoice") && appSrc.includes("她的故事"));
  assert.ok(phoneSrc.includes("confirmPlotChoice") && phoneSrc.includes("测试剧情"));
});
