import { test } from "node:test";
import assert from "node:assert/strict";
import {
  buildChatInstructions,
  templateChatReply,
  validateChatReplyResult,
} from "../src/engine/chat.ts";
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
