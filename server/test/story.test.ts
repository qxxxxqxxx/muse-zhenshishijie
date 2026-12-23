import { test } from "node:test";
import assert from "node:assert/strict";
import { Rng, seededRandom } from "../src/engine/rng.ts";
import { previewAction, resolveAction, exitStory, tierFor } from "../src/engine/story/engine.ts";
import { parseIntent } from "../src/engine/story/parser.ts";
import { buildStoryState } from "../src/engine/story/world.ts";
import { generateNpcProfile } from "../src/engine/npc/profile.ts";
import { validateMemorySentence } from "../src/engine/story/memory.ts";
import type { MemoryRecord, StoryState } from "../src/engine/story/types.ts";
import type { Rng as RngType } from "../src/engine/rng.ts";

/** 测试用可控骰子：d100 固定，int 取最小值，其余照常 */
function fixedRng(d100: number): RngType {
  const base = new Rng("fixed");
  base.d100 = () => d100;
  base.int = (min: number) => min;
  return base;
}

function createState(): StoryState {
  return buildStoryState({
    seed: "test-seed",
    minute: 20 * 60 + 10,
    districtId: "oldtown",
    startAnchorId: "a_street",
    target: generateNpcProfile("test-seed", "npc_lin", "oldtown"),
    player: {
      name: "陈默",
      money: 320,
      inventory: [],
      stats: { physique: 62, agility: 58, charm: 50, intellect: 55, nerve: 60, health: 100 },
    },
  });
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

test("Wave46 本地解析：只剩良性动词，冲突输入不命中（走 AI 对话文字）", () => {
  const s = createState();
  assert.equal(parseIntent("聊两句", s).intent?.verb, "talk");
  assert.equal(parseIntent("说服她", s).intent?.verb, "persuade");
  assert.equal(parseIntent("帮她一把", s).intent?.verb, "help");
  assert.equal(parseIntent("等一会儿", s).intent?.verb, "wait");
  assert.equal(parseIntent("退出剧情", s).intent?.verb, "leave");
  for (const text of ["打晕她", "抢她的钱", "威胁她", "跟去她家", "翻抽屉", "搜她的身", "把她绑起来"]) {
    const p = parseIntent(text, s);
    assert.ok(!p.ok || !p.intent, `「${text}」不应命中本地动作`);
  }
});

test("良性剧情：聊天推进时间并写记忆，退出落点在真实地图场景", () => {
  let s = createState();
  const chat = run(s, "聊两句", 1);
  assert.equal(chat.res.legal, true);
  s = chat.state;
  assert.ok(s.minute > 20 * 60 + 10, "时间推进");
  assert.ok(s.memories.length >= 1, "记忆胶囊落账");
  assert.equal(s.player.money, 320, "聊天不改钱");

  const preview = previewAction(s, { verb: "talk", targetNpcId: "npc_lin", raw: "聊聊" });
  assert.equal(preview.legal, true);

  const exit = exitStory(s);
  assert.ok(exit.sceneId.length > 0);
  assert.equal(exit.minute, s.minute);
  assert.ok(exit.memories.length >= 1);
  assert.ok(!("crimes" in exit), "Wave46 退出不再带犯罪草稿");
});

test("记忆胶囊：AI 短句必须通过事实校验，否则回退模板句", () => {
  const rec: MemoryRecord = {
    npcId: "npc_lin",
    kind: "chat",
    text: "在街边聊了聊，约好下次请喝奶茶，预算 ¥50。",
    facts: { by: "陈默", amount: 50 },
    awareness: "full",
    importance: 3,
    minute: 1210,
  };
  assert.equal(validateMemorySentence("约好下次请喝奶茶，预算 50 元。", rec).ok, true);
  const wrongNum = validateMemorySentence("约好下次请喝奶茶，预算 5000 元。", rec);
  assert.equal(wrongNum.ok, false);
  assert.match(wrongNum.reason ?? "", /数字/);
  assert.equal(wrongNum.text, rec.text); // 回退模板，事实不丢
});

test("确定性：同输入同随机种子，结果一致", () => {
  const s1 = createState();
  const s2 = createState();
  const i = { verb: "talk" as const, targetNpcId: "npc_lin", raw: "聊两句" };
  const r1 = resolveAction(s1, i, new Rng("same-seed"));
  const r2 = resolveAction(s2, i, new Rng("same-seed"));
  assert.deepEqual(
    { tier: r1.tier, roll: r1.roll, money: r1.state.player.money, deltas: r1.deltas },
    { tier: r2.tier, roll: r2.roll, money: r2.state.player.money, deltas: r2.deltas },
  );
});
