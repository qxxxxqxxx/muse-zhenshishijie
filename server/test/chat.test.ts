import { test } from "node:test";
import assert from "node:assert/strict";
import {
  buildChatInstructions,
  templateChatReply,
  validateChatReplyResult,
} from "../src/engine/chat.ts";
import { dueFollowUps, scheduleCrimeFollowUps } from "../src/engine/story/followups.ts";
import type { CrimeDraft } from "../src/engine/story/types.ts";

const crime: CrimeDraft = {
  id: "crime_1",
  kind: "robbery",
  label: "抢劫",
  districtId: "oldtown",
  sceneId: "scene_oldtown_street",
  anchorId: "a_alley",
  victimNpcId: "npc_x",
  weapon: false,
  injuries: "light",
  stolenAmount: 300,
  timeMinute: 600,
  witnessCount: 0,
  notes: ["victim_unconscious", "concealment"],
};

test("微聊回复校验：合法通过，超长/状态字段/非法 JSON 拒绝", () => {
  assert.deepEqual(validateChatReplyResult({ reply: "在呢，刚忙完。" }), {
    ok: true,
    reply: "在呢，刚忙完。",
  });
  assert.equal(validateChatReplyResult('{"reply":"好呀"}').ok, true);
  assert.equal(validateChatReplyResult({ reply: "好".repeat(201) }).ok, false);
  assert.equal(validateChatReplyResult({ reply: "  " }).ok, false);
  assert.equal(validateChatReplyResult({ reply: "好", money: 100 }).ok, false);
  assert.equal(validateChatReplyResult({ reply: "<script>alert(1)</script>" }).ok, false);
  assert.equal(validateChatReplyResult("不是JSON").ok, false);
  assert.equal(validateChatReplyResult({ pages: ["x"] }).ok, false);
});

test("微聊模板回复：确定性、话题贴合、未成年邀约拦截", () => {
  const base = {
    name: "林晓雨",
    title: "大学生",
    age: 20,
    gender: "f" as const,
    tags: ["开朗"],
    affection: 5,
    seedKey: "1:npc_x:42",
  };
  const a = templateChatReply({ ...base, playerText: "你好，在吗" });
  const b = templateChatReply({ ...base, playerText: "你好，在吗" });
  assert.equal(a, b);
  assert.ok(a.length > 0 && a.length <= 200);
  assert.match(templateChatReply({ ...base, playerText: "谢谢你" }), /不客气|没事|客气/);
  const minor = templateChatReply({ ...base, age: 16, playerText: "出来见面吃饭吗" });
  assert.match(minor, /家里|学校/);
});

test("微聊 instructions：含人设/记录/契约，未成年带硬拦截", () => {
  const text = buildChatInstructions({
    name: "苏晚晴",
    title: "便利店店员",
    age: 23,
    gender: "f",
    tags: ["温柔"],
    affection: 10,
    trust: 3,
    familiarity: 20,
    memorySummary: "在便利店聊过天",
    history: [{ role: "player", text: "上次的奶茶不错" }],
    playerText: "今天忙吗？",
    playerName: "陈默",
    timeText: "2026/06/02 20:00",
  });
  assert.match(text, /苏晚晴/);
  assert.match(text, /\{"reply":"…"\}/);
  assert.match(text, /200 字/);
  const minorText = buildChatInstructions({
    name: "小雨",
    title: "高中生",
    age: 16,
    gender: "f",
    tags: [],
    affection: 0,
    trust: 0,
    familiarity: 0,
    memorySummary: "",
    history: [],
    playerText: "你好",
    playerName: "陈默",
    timeText: "2026/06/01 08:00",
  });
  assert.match(minorText, /未成年/);
  assert.match(minorText, /绝不涉及恋爱/);
});

test("后续链排程：打晕+藏匿 → 醒来与醒后 20–60 分钟被发现", () => {
  const list = scheduleCrimeFollowUps({
    saveId: 1,
    seed: "seed-a",
    npcId: "npc_x",
    victimName: "林晓雨",
    sceneId: "scene_oldtown_street",
    anchorName: "垃圾投放点",
    districtId: "oldtown",
    wakeAtMinute: 900,
    hidden: true,
    crime,
    caseId: null,
    nowMinute: 600,
  });
  assert.equal(list.length, 2);
  const wake = list.find((f) => f.kind === "wake")!;
  const disc = list.find((f) => f.kind === "discovered")!;
  assert.equal(wake.atMinute, 900);
  assert.ok(disc.atMinute >= 920 && disc.atMinute <= 960, `discover at ${disc.atMinute}`);
  assert.equal(wake.robbed, true);
  // 确定性：同输入同排程
  const again = scheduleCrimeFollowUps({
    saveId: 1,
    seed: "seed-a",
    npcId: "npc_x",
    victimName: "林晓雨",
    sceneId: "scene_oldtown_street",
    anchorName: "垃圾投放点",
    districtId: "oldtown",
    wakeAtMinute: 900,
    hidden: true,
    crime,
    caseId: null,
    nowMinute: 600,
  });
  assert.deepEqual(again, list);
});

test("后续链排程：只打晕不藏匿只有醒来；清醒藏匿以当前时间为基准", () => {
  const wakeOnly = scheduleCrimeFollowUps({
    saveId: 1,
    seed: "s",
    npcId: "npc_x",
    victimName: "林晓雨",
    sceneId: "scene_oldtown_street",
    anchorName: "后巷",
    districtId: "oldtown",
    wakeAtMinute: 900,
    hidden: false,
    crime,
    caseId: "case_1",
    nowMinute: 600,
  });
  assert.equal(wakeOnly.length, 1);
  assert.equal(wakeOnly[0]!.caseId, "case_1");

  const hiddenAwake = scheduleCrimeFollowUps({
    saveId: 1,
    seed: "s",
    npcId: "npc_x",
    victimName: "林晓雨",
    sceneId: "scene_oldtown_street",
    anchorName: "垃圾投放点",
    districtId: "oldtown",
    wakeAtMinute: null,
    hidden: true,
    crime: null,
    caseId: null,
    nowMinute: 600,
  });
  assert.equal(hiddenAwake.length, 1);
  assert.equal(hiddenAwake[0]!.kind, "discovered");
  assert.ok(hiddenAwake[0]!.atMinute >= 620 && hiddenAwake[0]!.atMinute <= 660);
});

test("后续链到期判定：只取 pending 且到点，按时间升序", () => {
  const list = scheduleCrimeFollowUps({
    saveId: 1,
    seed: "seed-a",
    npcId: "npc_x",
    victimName: "林晓雨",
    sceneId: "scene_oldtown_street",
    anchorName: "垃圾投放点",
    districtId: "oldtown",
    wakeAtMinute: 900,
    hidden: true,
    crime,
    caseId: null,
    nowMinute: 600,
  });
  assert.equal(dueFollowUps(list, 899).length, 0);
  assert.deepEqual(dueFollowUps(list, 900).map((f) => f.kind), ["wake"]);
  assert.deepEqual(dueFollowUps(list, 2000).map((f) => f.kind), ["wake", "discovered"]);
  const done = list.map((f) => ({ ...f, status: "done" as const }));
  assert.equal(dueFollowUps(done, 2000).length, 0);
});
