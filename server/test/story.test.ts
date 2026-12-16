import { test } from "node:test";
import assert from "node:assert/strict";
import { Rng, seededRandom } from "../src/engine/rng.ts";
import { previewAction, resolveAction, exitStory, tierFor } from "../src/engine/story/engine.ts";
import { parseIntent } from "../src/engine/story/parser.ts";
import { createDemoStoryState } from "../src/engine/story/demo.ts";
import { validateMemorySentence } from "../src/engine/story/memory.ts";
import {
  DISTRICT_POLICE,
  advancePoliceDay,
  assessCrime,
  getPoliceProfile,
  scoreSeverity,
  simulatePoliceRates,
} from "../src/engine/story/police.ts";
import type { CrimeDraft, MemoryRecord, StoryState } from "../src/engine/story/types.ts";
import type { Rng as RngType } from "../src/engine/rng.ts";

/** 测试用可控骰子：d100 固定，int 取最小值，其余照常 */
function fixedRng(d100: number): RngType {
  const base = new Rng("fixed");
  base.d100 = () => d100;
  base.int = (min: number) => min;
  return base;
}

function run(state: StoryState, text: string, d100 = 1): { state: StoryState; res: ReturnType<typeof resolveAction>; reason?: string } {
  const parsed = parseIntent(text, state);
  if (!parsed.ok || !parsed.intent) return { state, res: null as never, reason: parsed.reason };
  const res = resolveAction(state, parsed.intent, fixedRng(d100));
  return { state: res.state, res };
}

test("rng：同种子同输出，且输出范围正确", () => {
  const a = new Rng("seed-a");
  const b = new Rng("seed-a");
  for (let i = 0; i < 10; i += 1) {
    assert.equal(a.next(), b.next());
  }
  assert.equal(seededRandom("world", "npc", 1), seededRandom("world", "npc", 1));
  assert.notEqual(seededRandom("world", "npc", 1), seededRandom("world", "npc", 2));
  for (let i = 0; i < 50; i += 1) {
    const v = a.int(1, 6);
    assert.ok(v >= 1 && v <= 6);
  }
});

test("tierFor：成功率越高越容易过，界限正确", () => {
  assert.equal(tierFor(80, 12), "bigSuccess");
  assert.equal(tierFor(80, 50), "success");
  assert.equal(tierFor(80, 75), "partial");
  assert.equal(tierFor(80, 85), "fail");
  assert.equal(tierFor(80, 96), "bigFail");
  assert.equal(tierFor(5, 100), "bigFail");
});

test("本地解析：识别威胁/跟随/抢劫/打晕/藏匿/翻抽屉/退出", () => {
  let s = createDemoStoryState();

  const p1 = parseIntent("我掏出刀威胁她", s);
  assert.equal(p1.ok, true);
  assert.equal(p1.intent?.verb, "threaten");
  assert.equal(p1.intent?.targetNpcId, "npc_lin");
  assert.equal(p1.intent?.toolObjectId, "knife_player");

  const p2 = parseIntent("跟去她家", s);
  assert.equal(p2.intent?.verb, "follow");
  assert.equal(p2.intent?.targetNpcId, "npc_lin");

  // 先跟到她家
  const follow = run(s, "跟去她家", 1);
  s = follow.state;
  assert.equal(s.player.loc, "a_502_living");
  assert.equal(s.npcs.npc_lin!.loc, "a_502_living");

  const p3 = parseIntent("翻抽屉", s);
  assert.equal(p3.intent?.verb, "search");
  assert.equal(p3.intent?.targetObjectId, "drawer_502");

  const p4 = parseIntent("抢她的钱", s);
  assert.equal(p4.intent?.verb, "take");
  assert.equal(p4.intent?.targetNpcId, "npc_lin");

  const p5 = parseIntent("打晕她", s);
  assert.equal(p5.intent?.verb, "strike");

  // 打晕后再解析「扔进垃圾桶」
  const strike = run(s, "打晕她", 1);
  s = strike.state;
  assert.equal(s.npcs.npc_lin!.condition.conscious, false);
  const p6 = parseIntent("把她扔进垃圾桶", s);
  assert.equal(p6.intent?.verb, "hide");
  assert.equal(p6.intent?.destAnchorId, "a_trash");

  const p7 = parseIntent("退出剧情", s);
  assert.equal(p7.intent?.verb, "leave");
});

test("完整剧情：跟去她家 → 威胁 → 抢钱 → 打晕 → 扔垃圾桶 → 退出落点在地图垃圾点", () => {
  let s = createDemoStoryState();

  const follow = run(s, "跟去她家", 1);
  assert.equal(follow.res.legal, true);
  s = follow.state;
  assert.equal(s.player.loc, "a_502_living");
  assert.equal(s.npcs.npc_lin!.loc, "a_502_living");

  const threat = run(s, "我掏出刀威胁她", 1);
  assert.equal(threat.res.legal, true);
  assert.equal(threat.res.tier, "bigSuccess");
  s = threat.state;
  assert.equal(s.flags["yield:npc_lin"], true);

  // 行动确认卡：能预览成功率与修正项
  const preview = previewAction(s, { verb: "take", targetNpcId: "npc_lin", raw: "抢钱" });
  assert.equal(preview.legal, true);
  assert.ok(preview.chance! >= 90);
  assert.ok((preview.modifiers ?? []).length > 0);

  const take = run(s, "抢她的钱", 1);
  assert.equal(take.res.legal, true);
  s = take.state;
  // 只能抢到她身上真实携带的 186 元，且不会重复抢
  assert.equal(s.player.money, 320 + 186);
  assert.equal(s.npcs.npc_lin!.cash, 0);
  assert.equal(take.res.crime?.kind, "robbery");
  assert.equal(take.res.crime?.stolenAmount, 186);
  assert.equal(take.res.crime?.weapon, true);
  // 记忆胶囊：程序写了事实
  const robMem = s.memories.find((m) => m.kind === "robbery");
  assert.ok(robMem);
  assert.equal(robMem!.facts.amount, 186);
  assert.equal(robMem!.awareness, "full");

  const strike = run(s, "打晕她", 1);
  assert.equal(strike.res.legal, true);
  s = strike.state;
  const lin = s.npcs.npc_lin!;
  assert.equal(lin.condition.conscious, false);
  assert.ok(lin.condition.wakeAtMinute! > s.minute);
  assert.equal(strike.res.crime?.kind, "assault");
  assert.equal(strike.res.crime?.injuries, "serious");

  const hide = run(s, "把她扔进垃圾桶", 1);
  assert.equal(hide.res.legal, true);
  s = hide.state;
  assert.equal(s.npcs.npc_lin!.condition.hidden, true);
  assert.equal(s.npcs.npc_lin!.loc, "a_trash");
  assert.equal(s.player.loc, "a_trash");
  assert.equal(hide.res.crime?.kind, "concealment");

  // 退出剧情：落到最近的真实地图场景（小区垃圾投放点）
  const exit = exitStory(s);
  assert.equal(exit.sceneId, "scene_xingfuli_trash_point");
  assert.ok(exit.anchorName.includes("垃圾"));
  assert.equal(exit.minute, s.minute);
  // 时间按分钟累计（不是原地 20:10）
  assert.ok(exit.minute > 20 * 60 + 10);
  // 记忆与犯罪草稿随会话带出
  assert.ok(exit.memories.length >= 3);
  assert.ok(exit.crimes.some((c) => c.kind === "robbery"));
  assert.ok(exit.crimes.some((c) => c.kind === "assault"));
});

test("抢劫失败/反抗：玩家扣血有上限、钱不变，且 AI 无法凭空加钱", () => {
  let s = createDemoStoryState();
  s = run(s, "跟去她家", 1).state;
  s = run(s, "威胁她", 1).state;

  // 失败档：roll=95 且成功率约 80+ → 可能是 fail/partial；用大失败 100 测反抗
  const strike = run(s, "打晕她", 100);
  assert.equal(strike.res.tier, "bigFail");
  s = strike.state;
  assert.ok(s.player.stats.health < 100);
  assert.ok(s.player.stats.health >= 85); // 上限 15
  assert.equal(s.npcs.npc_lin!.condition.conscious, true);
  assert.equal(s.flags["scream:npc_lin"], true);
  assert.equal(s.player.money, 320);
});

test("不合法行动被拒绝并给出原因（远处抽屉搜不到）", () => {
  const s = createDemoStoryState();
  const preview = previewAction(s, { verb: "search", targetObjectId: "drawer_502", raw: "翻抽屉" });
  assert.equal(preview.legal, false);
  assert.match(preview.reason ?? "", /不在|不在这/);

  const res = resolveAction(s, { verb: "strike", targetNpcId: "npc_lin", raw: "打她" }, fixedRng(1));
  assert.equal(res.legal, true); // 在街上她确实在场
  // 搜身：她清醒且没被制服时不允许
  const searchPreview = previewAction(s, { verb: "search", targetNpcId: "npc_lin", raw: "搜身" });
  assert.equal(searchPreview.legal, false);
  assert.match(searchPreview.reason ?? "", /不会乖乖|清醒/);
});

test("打晕后翻客厅抽屉：拿到预设物品与零钱，构成入室盗窃", () => {
  let s = createDemoStoryState();
  s = run(s, "跟去她家", 1).state;
  const res = run(s, "翻抽屉", 1);
  assert.equal(res.res?.legal, true);
  s = res.state;
  assert.equal(s.flags["yield:npc_lin"], undefined); // 翻抽屉不需要她服软，因为她不在同一锚点
  assert.ok(s.player.inventory.includes("watch_old"));
  assert.ok(s.player.inventory.includes("camera_old"));
  assert.ok(s.player.money > 320);
  assert.equal(res.res?.crime?.kind, "burglary");
  assert.equal(s.objects.drawer_502!.state.searched, true);
});

test("记忆胶囊：AI 短句必须通过事实校验，否则回退模板句", () => {
  const rec: MemoryRecord = {
    npcId: "npc_lin",
    kind: "robbery",
    text: "在小区里被人抢走了现金 ¥186。",
    facts: { by: "陈默", amount: 186, weapon: true },
    awareness: "full",
    importance: 5,
    minute: 1210,
  };
  assert.equal(validateMemorySentence("被抢走了 186 元，手里还拿着刀。", rec).ok, true);
  const wrongNum = validateMemorySentence("被抢走了 5000 元。", rec);
  assert.equal(wrongNum.ok, false);
  assert.match(wrongNum.reason ?? "", /数字/);
  assert.equal(wrongNum.text, rec.text); // 回退模板，事实不丢

  const partial: MemoryRecord = { ...rec, awareness: "partial" };
  assert.equal(validateMemorySentence("醒来后认出是你抢的，186 元。", partial).ok, false);
  assert.equal(validateMemorySentence("醒来发现钱没了，脖子很疼。", partial).ok, true);
});

test("确定性：同输入同随机种子，结果一致", () => {
  const s1 = createDemoStoryState();
  const s2 = createDemoStoryState();
  const i = { verb: "take" as const, targetNpcId: "npc_lin", raw: "抢钱" };
  const r1 = resolveAction(s1, i, new Rng("same-seed"));
  const r2 = resolveAction(s2, i, new Rng("same-seed"));
  assert.deepEqual({ tier: r1.tier, roll: r1.roll, money: r1.state.player.money, deltas: r1.deltas }, { tier: r2.tier, roll: r2.roll, money: r2.state.player.money, deltas: r2.deltas });
});

test("治安规则：小案不侦破，大案才投入警力", () => {
  const minor: CrimeDraft = {
    id: "minor_1",
    kind: "petty_theft",
    label: "顺手牵羊",
    districtId: "cbd",
    sceneId: "s1",
    anchorId: "a1",
    victimNpcId: "npc1",
    weapon: false,
    injuries: "none",
    stolenAmount: 120,
    timeMinute: 100,
    witnessCount: 2,
    notes: [],
  };
  assert.equal(scoreSeverity(minor).tier, "minor");
  const dispMinor = assessCrime(minor, getPoliceProfile("cbd"), "unit-test");
  if (dispMinor.reported) {
    assert.equal(dispMinor.accepted, false);
    assert.equal(dispMinor.status, "dismissed");
  } else {
    assert.equal(dispMinor.status, "unreported");
  }
  assert.ok(dispMinor.caseFile === null || dispMinor.caseFile.status === "dismissed");

  const major: CrimeDraft = {
    id: "major_1",
    kind: "robbery",
    label: "持械抢劫",
    districtId: "oldtown",
    sceneId: "s2",
    anchorId: "a2",
    victimNpcId: "npc2",
    weapon: true,
    injuries: "serious",
    stolenAmount: 900,
    timeMinute: 100,
    witnessCount: 0,
    notes: ["victim_unconscious", "concealment"],
  };
  const scored = scoreSeverity(major);
  assert.ok(scored.severity >= 80);
  assert.equal(scored.tier, "severe");

  // 多次抽样：大案一旦案发必受理、不会一立案就破，侦破率明显不高；
  // 同时因为世界规则（受害者先被打晕），相当一部分大案根本没人报案。
  let reported = 0;
  let acceptedWhenReported = 0;
  let solvedAmongReported = 0;
  const trials = 400;
  for (let i = 0; i < trials; i += 1) {
    const profile = getPoliceProfile("oldtown");
    const d = assessCrime({ ...major, id: `m_${i}` }, profile, `seed-${i}`);
    if (!d.reported) {
      assert.equal(d.status, "unreported");
      assert.equal(d.caseFile, null);
      continue;
    }
    reported += 1;
    if (d.accepted) acceptedWhenReported += 1;
    assert.ok(d.caseFile);
    const first = advancePoliceDay([d.caseFile!], DISTRICT_POLICE, `tick-${i}`, 0).cases[0]!;
    assert.notEqual(first.status, "solved"); // 一天内破不了
    let cur = first;
    for (let day = 1; day < 120 && cur.status !== "solved" && cur.status !== "closed"; day += 1) {
      cur = advancePoliceDay([cur], DISTRICT_POLICE, `tick-${i}`, day).cases[0]!;
    }
    if (cur.status === "solved") solvedAmongReported += 1;
  }
  assert.ok(reported / trials > 0.3, `reported=${reported / trials}`);
  assert.equal(acceptedWhenReported, reported); // 大案要案，只要案发就一定受理
  const solveRate = solvedAmongReported / reported;
  assert.ok(solveRate > 0.05 && solveRate < 0.95, `solveRate=${solveRate}`);
});

test("治安规则：乡镇/农村没有侦办名额，普通案件挂起", () => {
  assert.equal(getPoliceProfile("linjiangtown").slotsPerDay, 0);
  assert.equal(getPoliceProfile("liuxicun").slotsPerDay, 0);

  const ordinary: CrimeDraft = {
    id: "ord_1",
    kind: "assault",
    label: "打人",
    districtId: "liuxicun",
    sceneId: "s3",
    anchorId: "a3",
    victimNpcId: "npc3",
    weapon: false,
    injuries: "light",
    stolenAmount: 0,
    timeMinute: 100,
    witnessCount: 0,
    notes: [],
  };
  assert.equal(scoreSeverity(ordinary).tier, "ordinary");
  // 找一个会报案的种子（世界规则：不一定有人报警）
  let disp = assessCrime(ordinary, getPoliceProfile("liuxicun"), "seed-x");
  for (let i = 0; i < 50 && (!disp.reported || !disp.caseFile); i += 1) {
    disp = assessCrime({ ...ordinary, id: `ord_${i}` }, getPoliceProfile("liuxicun"), `seed-y-${i}`);
  }
  assert.ok(disp.caseFile);
  assert.ok(["registered", "active"].includes(disp.status));
  const next = advancePoliceDay([disp.caseFile!], DISTRICT_POLICE, "day-1", 0).cases[0]!;
  assert.equal(next.status, "registered"); // 没有名额：只能挂着
  assert.equal(next.progress, 0);
});

test("治安抽样：小案报警率/受理率/侦破率都极低", () => {
  const rates = simulatePoliceRates("rates-demo", 300);
  const petty = rates.petty_theft!;
  const robbery = rates.robbery!;
  assert.ok(petty.reported < 0.25, `petty reported=${petty.reported}`);
  assert.equal(petty.accepted, 0);
  assert.equal(petty.solved, 0);
  assert.ok(robbery.reported > 0.3 && robbery.reported < 0.9, `robbery reported=${robbery.reported}`);
  assert.ok(robbery.accepted > 0.25, `robbery accepted=${robbery.accepted}`); // 只有案发的才受理
  assert.ok(robbery.solved > 0.03 && robbery.solved < 0.8, `robbery solved=${robbery.solved}`);
});
