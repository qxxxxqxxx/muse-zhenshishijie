import { test } from "node:test";
import assert from "node:assert/strict";
import { Rng } from "../src/engine/rng.ts";
import { parseIntent } from "../src/engine/story/parser.ts";
import { exitStory, previewAction, resolveAction } from "../src/engine/story/engine.ts";
import { buildStoryState, resolveStartAnchor } from "../src/engine/story/world.ts";
import { generateNpcProfile, AUTHORED_NPCS } from "../src/engine/npc/profile.ts";
import {
  buildStoryTurnPayload,
  STORY_TURN_MAX_PAGE_CHARS,
  validateNarrationResult,
  validateStoryTurnResult,
} from "../src/engine/story/aiTurn.ts";
import { ANCHORS, SCENES } from "../src/content/world.ts";
import type { StoryState } from "../src/engine/story/types.ts";
import type { Rng as RngType } from "../src/engine/rng.ts";

function fixedRng(d100: number): RngType {
  const base = new Rng("fixed");
  base.d100 = () => d100;
  base.int = (min: number) => min;
  return base;
}

function run(state: StoryState, text: string, d100 = 1) {
  const parsed = parseIntent(text, state);
  if (!parsed.ok || !parsed.intent) return { state, res: null, reason: parsed.reason };
  const res = resolveAction(state, parsed.intent, fixedRng(d100));
  return { state: res.state, res, reason: undefined };
}

function buildOldtownState() {
  const profile = generateNpcProfile("test-seed", "npc_lin", "oldtown");
  const state = buildStoryState({
    seed: "test-seed",
    minute: 20 * 60 + 10,
    districtId: "oldtown",
    startAnchorId: "a_street",
    target: profile,
    player: {
      name: "陈默",
      money: 320,
      inventory: ["item_umbrella"],
      stats: { physique: 62, agility: 58, charm: 50, intellect: 55, nerve: 60, health: 100 },
    },
  });
  return { state, profile };
}

test("世界配置：场景/锚点引用一致，默认锚点存在", () => {
  for (const scene of Object.values(SCENES)) {
    assert.ok(ANCHORS[scene.defaultAnchorId], `场景 ${scene.id} 的默认锚点不存在`);
    assert.equal(ANCHORS[scene.defaultAnchorId]!.sceneId, scene.id);
  }
  for (const anchor of Object.values(ANCHORS)) {
    assert.ok(SCENES[anchor.sceneId], `锚点 ${anchor.id} 指向不存在的场景 ${anchor.sceneId}`);
    if (anchor.parentId) assert.ok(ANCHORS[anchor.parentId], `锚点 ${anchor.id} 的父锚点不存在`);
  }
});

test("世界构建器：由真实锚点/物件/档案生成现场（含可达街区、背包映射、目标去向）", () => {
  const { state, profile } = buildOldtownState();
  // 站前街区 + 幸福里小区（同一片可步行互达）
  assert.ok(state.anchors.a_street);
  assert.ok(state.anchors.a_gate);
  assert.ok(state.anchors.a_502_living);
  assert.ok(state.anchors.a_trash);
  // 物件：客厅抽屉 + 垃圾桶 + 玩家背包雨伞（Wave46 武器物品已删）
  assert.ok(state.objects.drawer_502);
  assert.ok(state.objects.trash_bin);
  const umbrella = state.objects.inv_item_umbrella;
  assert.ok(umbrella);
  assert.equal(umbrella!.carriedBy, "player");
  assert.ok(!umbrella!.tags.includes("武器"));
  assert.ok(state.player.inventory.includes("inv_item_umbrella"));
  // 目标 NPC 站在玩家起始锚点，去向是她的住处
  const lin = state.npcs.npc_lin!;
  assert.equal(lin.name, "林晓雨");
  assert.equal(lin.loc, "a_street");
  assert.equal(lin.routeTo, "a_502_living");
  assert.equal(lin.cash, 186);
  assert.equal(profile.appearanceScore, 72);
  assert.equal(lin.condition.conscious, true);
  // 起始锚点解析：显式锚点属于该场景才采用，否则回退默认锚点
  assert.equal(resolveStartAnchor("scene_univ_convenience"), "a_univ_conv");
  assert.equal(resolveStartAnchor("scene_oldtown_alley", "a_alley"), "a_alley");
  assert.equal(resolveStartAnchor("scene_oldtown_street", "a_univ_gate"), "a_street");
  assert.equal(resolveStartAnchor("scene_unknown"), null);
});

test("世界构建器：大学城街区同样可进入剧情", () => {
  const profile = generateNpcProfile("test-seed", "npc_su", "university");
  const state = buildStoryState({
    seed: "test-seed",
    minute: 10 * 60,
    districtId: "university",
    startAnchorId: "a_univ_conv",
    target: profile,
    player: {
      name: "陈默",
      money: 500,
      inventory: [],
      stats: { physique: 50, agility: 50, charm: 50, intellect: 50, nerve: 50, health: 100 },
    },
  });
  assert.ok(state.anchors.a_univ_campus === undefined); // 不存在这个锚点
  assert.ok(state.anchors.a_univ_conv_inside);
  assert.ok(state.anchors.a_univ_dorm3_room); // 同街区可达的校园区
  assert.ok(state.objects.conv_fridge);
  assert.equal(state.npcs.npc_su!.name, "苏晚晴");
  assert.equal(state.npcs.npc_su!.routeTo, "a_univ_dorm3_room");
});

test("Wave46 世界构建器：冲突输入不命中本地动作，聊天推进并退出落小区门口", () => {
  const built = buildOldtownState();
  let s = built.state;
  for (const text of ["跟去她家", "威胁她", "抢她的钱", "打晕她", "把她扔进垃圾桶"]) {
    assert.equal(run(s, text).res, null, `「${text}」应走 AI 对话文字而非本地结算`);
  }
  const chat = run(s, "聊两句");
  assert.equal(chat.res?.legal, true);
  s = chat.state;
  assert.equal(s.player.money, 320);
  assert.equal(s.npcs.npc_lin!.cash, 186);
  const exit = exitStory(s);
  assert.ok(exit.sceneId.length > 0);
  assert.ok(exit.minute > 20 * 60 + 10);
  assert.ok(s.memories.length >= 1);
});

test("居民档案：同种子同人可复现；年龄分布年轻化、女性偏多、成年女性容貌评分合理", () => {
  const a = generateNpcProfile("seed-x", "npc_abc", "oldtown");
  const b = generateNpcProfile("seed-x", "npc_abc", "oldtown");
  assert.deepEqual(a, b);
  // 手写人物优先
  const lin = generateNpcProfile("whatever", "npc_lin", "oldtown");
  assert.equal(lin.name, AUTHORED_NPCS.npc_lin!.name);

  let female = 0;
  let young = 0;
  let adultF = 0;
  let pretty = 0;
  const total = 2000;
  for (let i = 0; i < total; i += 1) {
    const p = generateNpcProfile("seed-dist", `npc_${i}`, "oldtown");
    if (p.gender === "f") female += 1;
    if (p.age >= 18 && p.age <= 29) young += 1;
    if (p.gender === "f" && p.age >= 18) {
      adultF += 1;
      if (p.appearanceScore >= 70) pretty += 1;
    }
    assert.ok(p.cash >= 0 && p.cash <= 500);
    assert.ok(p.stats.physique >= 0 && p.stats.physique <= 100);
  }
  const femaleRate = female / total;
  const youngRate = young / total;
  const prettyRate = adultF > 0 ? pretty / adultF : 0;
  assert.ok(femaleRate > 0.5 && femaleRate < 0.6, `femaleRate=${femaleRate}`);
  assert.ok(youngRate > 0.38 && youngRate < 0.55, `youngRate=${youngRate}`);
  assert.ok(prettyRate > 0.1 && prettyRate < 0.3, `prettyRate=${prettyRate}`);
});

test("AI 演出 payload：带结算事实、硬约束与输出格式；不泄露无关状态", () => {
  const built = buildOldtownState();
  const s = built.state;
  const preview = previewAction(s, { verb: "talk", targetNpcId: "npc_lin", raw: "聊两句" });
  assert.equal(preview.legal, true);
  const parsed = parseIntent("聊两句", s);
  assert.equal(parsed.ok, true);
  const res = resolveAction(s, parsed.intent!, fixedRng(1));
  const payload = buildStoryTurnPayload({
    saveId: 1,
    sessionId: "ss_test",
    turnId: 7,
    turnNo: 3,
    npc: res.state.npcs.npc_lin!,
    sceneName: "老城街道",
    anchorName: "街边",
    timeText: "2026/06/01 20:14",
    playerName: "陈默",
    state: res.state,
    resolution: res,
    memories: ["11-01 在商业街问过路"],
  });
  assert.equal(payload.purpose, "story_turn");
  assert.equal(payload.kind, "narration");
  assert.equal(payload.npc.name, "林晓雨");
  assert.equal(payload.playerAction.verb, "talk");
  assert.ok(payload.outcome.deltas.length > 0);
  assert.ok(payload.outcome.templatePages.length > 0);
  assert.equal(payload.limits.stateMutable, false);
  assert.equal(payload.limits.maxCharsPerPage, STORY_TURN_MAX_PAGE_CHARS);
  assert.ok(payload.instructions.includes("不可改"));
  // 不把整个 StoryState 塞进 payload
  assert.equal((payload as unknown as Record<string, unknown>).state, undefined);
  assert.equal((payload as unknown as Record<string, unknown>).objects, undefined);
});

test("AI 演出结果校验：合法分页通过；改状态字段/超长/非法 JSON 被拒；记忆短句超长单独丢弃", () => {
  const ok = validateStoryTurnResult(
    JSON.stringify({ pages: ["第一页：她往后缩了一步。", "第二页：刀尖映着灯。"], memorySentence: "在客厅被人拿刀逼住了" }),
  );
  assert.equal(ok.ok, true);
  assert.equal(ok.pages?.length, 2);
  assert.equal(ok.memorySentence, "在客厅被人拿刀逼住了");

  // 只给 text 也接受（按行/空行切页）
  const textOnly = validateStoryTurnResult({ text: "第一段\n\n第二段" });
  assert.equal(textOnly.ok, true);
  assert.equal(textOnly.pages?.length, 2);

  // AI 试图改状态：直接拒
  const cheat = validateStoryTurnResult({ pages: ["她掏出一叠钱"], effects: [{ kind: "money", delta: 9999 }] });
  assert.equal(cheat.ok, false);
  assert.match(cheat.error ?? "", /不允许携带状态修改字段/);

  const cheat2 = validateStoryTurnResult({ pages: ["她掏出一叠钱"], money: 99999 });
  assert.equal(cheat2.ok, false);

  // 超长单页 / 页数过多 / 非 JSON / 空
  const tooLong = validateStoryTurnResult({ pages: ["字".repeat(STORY_TURN_MAX_PAGE_CHARS + 1)] });
  assert.equal(tooLong.ok, false);
  const tooMany = validateStoryTurnResult({ pages: ["一", "二", "三", "四", "五", "六"] });
  assert.equal(tooMany.ok, false);
  assert.equal(validateStoryTurnResult("not json").ok, false);
  assert.equal(validateStoryTurnResult({ pages: [] }).ok, false);
  assert.equal(validateStoryTurnResult({ pages: ["<script>alert(1)</script>"] }).ok, false);

  // 记忆短句过长：只丢短句，分页照常生效
  const longMem = validateStoryTurnResult({ pages: ["她没说话。"], memorySentence: "记".repeat(61) });
  assert.equal(longMem.ok, true);
  assert.equal(longMem.memorySentence, undefined);
  assert.ok(longMem.memoryRejected);

  // 通用 dialogue/narration 结果校验
  assert.equal(validateNarrationResult({ text: "你好。" }).ok, true);
  assert.equal(validateNarrationResult({ pages: ["一", "二"] }).text, "一\n二");
  assert.equal(validateNarrationResult({ text: "" }).ok, false);
});
