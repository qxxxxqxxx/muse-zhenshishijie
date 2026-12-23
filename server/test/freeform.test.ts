import { test } from "node:test";
import assert from "node:assert/strict";
import {
  buildOfflineFreePages,
  extractOpsBlock,
  FREE_TURN_MAX_PAGES,
  FREE_TURN_MAX_PAGE_CHARS,
  sanitizeSocial,
  validateFreeTurnResult,
  type SocialProposal,
} from "../src/engine/story/freeform.ts";
import { buildFreeTurnPayload } from "../src/engine/story/aiTurn.ts";
import type { NpcRuntime } from "../src/engine/story/types.ts";

const npc: NpcRuntime = {
  id: "npc_test",
  name: "苏晚晴",
  age: 21,
  gender: "f",
  title: "大学生",
  tags: ["文静", "喜欢独处"],
  stats: { physique: 40, agility: 52, nerve: 44, alertness: 56 },
  cash: 264,
  loc: "a_univ_conv",
  condition: { conscious: true },
  routeTo: null,
};

test("自由回合结果解析：抽取并剥离 [[ops]]，保留分段剧本的【她】标记", () => {
  const raw = JSON.stringify({
    pages: [
      '[[ops]]{"social":{"kind":"ask_contact","affection":2,"trust":0,"familiarity":1,"minutes":2,"contactAdded":true}}[[/ops]]【她】“加个微信？”她愣了一下，把手机摸了出来。',
      "【你】“扫一下呗。”",
      "她低头点开二维码，屏幕的光映在脸上。",
    ],
    memorySentence: "在便利店前把微信给了他",
  });
  const v = validateFreeTurnResult(raw);
  assert.equal(v.ok, true, v.error);
  assert.equal(v.pages?.length, 3);
  assert.ok(!v.pages![0]!.includes("[[ops]]"));
  assert.ok(v.pages![0]!.startsWith("【她】"));
  assert.equal(v.ops?.social?.kind, "ask_contact");
  assert.equal(v.ops?.social?.contactAdded, true);
  assert.equal(v.ops?.social?.affection, 2);
  assert.equal(v.memorySentence, "在便利店前把微信给了他");
});

test("自由回合结果解析：Wave46 hard 标记被忽略只留正文；非法 JSON、状态字段、超长、脚本、超段数全部被拒", () => {
  const hard = validateFreeTurnResult({
    pages: [
      '[[ops]]{"hard":{"verb":"take","note":"抢现金"}}[[/ops]]',
      "你伸手抓向她的包带，她的呼吸一下子停住。",
    ],
  });
  assert.equal(hard.ok, true, hard.error);
  assert.equal(hard.pages?.length, 1);
  assert.equal(hard.ops, undefined, "hard 协议已删，不产生 ops");

  const hardOnlySentinel = validateFreeTurnResult({
    pages: ['[[ops]]{"hard":{"verb":"strike"}}[[/ops]]'],
  });
  assert.equal(hardOnlySentinel.ok, false, "只有 hard 标记没有正文应被拒");

  // 没有 ops、也没有正文 → 拒
  assert.equal(validateFreeTurnResult({ pages: ["   "] }).ok, false);
  // 非法 JSON
  assert.equal(validateFreeTurnResult("not json").ok, false);
  // 顶层状态字段被拒
  assert.equal(validateFreeTurnResult({ pages: ["她笑了。"], money: 9999 }).ok, false);
  assert.equal(validateFreeTurnResult({ pages: ["她笑了。"], effects: [] }).ok, false);
  // 单段过长 / 段数过多 / 全文过长
  assert.equal(validateFreeTurnResult({ pages: ["字".repeat(FREE_TURN_MAX_PAGE_CHARS + 1)] }).ok, false);
  const many = Array.from({ length: FREE_TURN_MAX_PAGES + 1 }, (_, i) => `第${i}段`);
  assert.equal(validateFreeTurnResult({ pages: many }).ok, false);
  // 脚本标签
  assert.equal(validateFreeTurnResult({ pages: ["<script>alert(1)</script>"] }).ok, false);
  // 记忆短句超长：只丢短句，正文仍生效
  const longMem = validateFreeTurnResult({ pages: ["【她】嗯。"], memorySentence: "记".repeat(61) });
  assert.equal(longMem.ok, true);
  assert.equal(longMem.memorySentence, undefined);
  assert.ok(longMem.memoryRejected);
  // 未知 social kind 归为 other；hard 标记一律忽略
  const unknown = validateFreeTurnResult({
    pages: ['[[ops]]{"social":{"kind":"weird_kind","affection":1}}[[/ops]]【她】嗯。'],
  });
  assert.equal(unknown.ok, true);
  assert.equal(unknown.ops?.social?.kind, "other");
  const badHard = validateFreeTurnResult({
    pages: ['[[ops]]{"hard":{"verb":"become_god"}}[[/ops]]【她】嗯。'],
  });
  assert.equal(badHard.ok, true);
  assert.equal(badHard.ops, undefined);
});

test("extractOpsBlock：未闭合标记/坏 JSON 不崩溃，正文保留", () => {
  const broken = extractOpsBlock("[[ops]]{bad json[[/ops]]她看着你。");
  assert.equal(broken.rest, "她看着你。");
  assert.ok(broken.error);
  const unclosed = extractOpsBlock("[[ops]]{\"social\":{\"kind\":\"chat\"}} 她看着你。");
  assert.ok(!unclosed.rest.includes("[[ops]]"));
  assert.ok(unclosed.error);
});

test("软互动数值钳制：好感 ±3、信任 ±1、熟悉度 0~2、时间 1~5；已加过微信不重复提示", () => {
  const before = { affection: 10, trust: 10, familiarity: 10 };
  const raw: SocialProposal = { kind: "chat", affection: 99, trust: 99, familiarity: 99, minutes: 99 };
  const applied = sanitizeSocial(raw, { npcAge: 22, before });
  const aff = applied.changes.find((c) => c.field === "affection")!;
  const trust = applied.changes.find((c) => c.field === "trust")!;
  const fam = applied.changes.find((c) => c.field === "familiarity")!;
  assert.equal(aff.applied, 3);
  assert.equal(aff.next, 13);
  assert.equal(trust.applied, 1);
  assert.equal(fam.applied, 2);
  assert.equal(applied.minutes, 5);
  assert.ok(applied.deltas.some((d) => d.includes("好感 +3（10 → 13）")));
  assert.ok(applied.deltas.includes("时间 +5 分钟"));

  // 负向：下限 0
  const down = sanitizeSocial(
    { kind: "tease", affection: -99, trust: -99, familiarity: -99, minutes: -5 },
    { npcAge: 30, before: { affection: 1, trust: 0, familiarity: 0 } },
  );
  assert.equal(down.changes.find((c) => c.field === "affection")!.applied, -1);
  assert.equal(down.changes.find((c) => c.field === "trust")!.applied, 0);
  assert.equal(down.changes.find((c) => c.field === "familiarity")!.applied, 0);
  assert.equal(down.minutes, 1);
  assert.ok(!down.deltas.some((d) => d.includes("信任")));

  // 口头吓唬不涨好感
  const scare = sanitizeSocial(
    { kind: "threaten_soft", affection: 3 },
    { npcAge: 25, before: { affection: 20, trust: 20, familiarity: 20 } },
  );
  assert.equal(scare.changes.find((c) => c.field === "affection")!.applied, 0);

  // 加微信：只有成年 + ask_contact + contactAdded=true 才生效；加过不重复
  const adult = sanitizeSocial(
    { kind: "ask_contact", contactAdded: true, familiarity: 1, minutes: 1 },
    { npcAge: 21, before: { affection: 5, trust: 5, familiarity: 5 } },
  );
  assert.equal(adult.contactAdded, true);
  assert.ok(adult.deltas.includes("已加上微信"));
  const again = sanitizeSocial(
    { kind: "ask_contact", contactAdded: true, minutes: 1 },
    { npcAge: 21, before: { affection: 5, trust: 5, familiarity: 5 }, alreadyContact: true },
  );
  assert.equal(again.contactAdded, false);
  assert.ok(!again.deltas.includes("已加上微信"));
  const notAsk = sanitizeSocial(
    { kind: "chat", contactAdded: true },
    { npcAge: 21, before: { affection: 5, trust: 5, familiarity: 5 } },
  );
  assert.equal(notAsk.contactAdded, false);
});

test("未成年边界：flirt/invite/ask_contact 一律降级为普通聊天，好感≤1、信任0、无联系方式", () => {
  for (const kind of ["flirt", "invite", "ask_contact"] as const) {
    const res = sanitizeSocial(
      { kind, affection: 3, trust: 1, familiarity: 2, contactAdded: true, minutes: 3 },
      { npcAge: 16, before: { affection: 10, trust: 10, familiarity: 10 } },
    );
    assert.equal(res.effectiveKind, "chat", kind);
    assert.equal(res.contactAdded, false);
    assert.ok(res.blockedReason);
    const aff = res.changes.find((c) => c.field === "affection")!;
    const trust = res.changes.find((c) => c.field === "trust")!;
    const fam = res.changes.find((c) => c.field === "familiarity")!;
    assert.ok(aff.applied <= 1 && aff.applied >= 0);
    assert.equal(trust.applied, 0);
    assert.ok(fam.applied <= 1 && fam.applied >= 0);
    assert.ok(!res.deltas.includes("已加上微信"));
  }
  // 未成年普通聊天仍可+1
  const okChat = sanitizeSocial(
    { kind: "chat", affection: 1, familiarity: 1 },
    { npcAge: 15, before: { affection: 10, trust: 10, familiarity: 10 } },
  );
  assert.equal(okChat.effectiveKind, "chat");
  assert.equal(okChat.blockedReason, undefined);
  assert.equal(okChat.changes.find((c) => c.field === "affection")!.applied, 1);
});

test("自由回合 payload：带酒馆式长剧情分段协议、ops 协议、未成年限制，不暴露内部对象", () => {
  const payload = buildFreeTurnPayload({
    saveId: 1,
    sessionId: "ss_1",
    turnId: 9,
    turnNo: 3,
    playerName: "陈默",
    npc,
    relationship: { affection: 12, trust: 4, familiarity: 18, contactAdded: false },
    sceneName: "大学城·便利店",
    anchorName: "便利店收银台",
    timeText: "2026/06/01 12:30",
    nearby: ["冷柜"],
    memories: ["在便利店门口聊过几句"],
    recentTurns: [{ player: "可以加个微信吗", npc: "她犹豫了一下。" }],
    playerText: "上去搭讪，把手伸过去拿东西。瞪她让她闭嘴然后告诉她我要你的微信。",
  });
  assert.equal(payload.purpose, "free_turn");
  assert.equal(payload.kind, "narration");
  assert.equal(payload.npc.name, "苏晚晴");
  assert.equal(payload.npc.isMinor, false);
  assert.equal(payload.playerText, "上去搭讪，把手伸过去拿东西。瞪她让她闭嘴然后告诉她我要你的微信。");
  assert.ok(payload.instructions.includes("[[ops]]"));
  assert.ok(payload.instructions.includes("【她】"));
  assert.ok(payload.instructions.includes("沉浸式长剧情"), "Wave47 长文口径");
  assert.equal(payload.formatVersion, 3);
  assert.equal(payload.limits.bodyMinChars, 600);
  assert.equal(payload.limits.bodyMaxChars, 900);
  assert.ok(!payload.instructions.includes("hard 的 verb"), "hard 协议说明已删");
  assert.ok(payload.instructions.includes("只在对话文字"), "冲突只走对话文字");
  assert.ok(payload.instructions.includes("成年"));
  assert.equal(payload.limits.opsMode, "proposal-only");
  assert.equal(payload.limits.stateMutable, false);
  assert.equal((payload as unknown as Record<string, unknown>).objects, undefined);

  const minorPayload = buildFreeTurnPayload({
    saveId: 1,
    sessionId: "ss_1",
    turnId: 10,
    turnNo: 4,
    playerName: "陈默",
    npc: { ...npc, age: 16, title: "高中生", tags: ["学生", "未成年"] },
    relationship: { affection: 0, trust: 0, familiarity: 0, contactAdded: false },
    sceneName: "大学城·路边小道",
    anchorName: "路边",
    timeText: "2026/06/01 12:40",
    nearby: [],
    memories: [],
    recentTurns: [],
    playerText: "可以加个微信吗",
  });
  assert.equal(minorPayload.npc.isMinor, true);
  assert.ok(minorPayload.instructions.includes("未满 18 岁"));
});

test("离线兜底页：Galgame 分段（旁白 + 【她】对白），永不出现“没听明白”", () => {
  const pages = buildOfflineFreePages({ name: "苏晚晴", gender: "f" });
  assert.ok(pages.length >= 2);
  assert.ok(pages.some((p) => p.startsWith("【她】")));
  for (const p of pages) {
    assert.ok(p.length <= FREE_TURN_MAX_PAGE_CHARS);
    assert.ok(!p.includes("没听明白") && !p.includes("不认识"));
  }
});
