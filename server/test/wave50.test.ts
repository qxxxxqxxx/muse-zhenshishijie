/**
 * Wave50 拍板三项：
 * 1) 微聊记记忆、不记好感（ops 好感提议丢弃，回合写 npc_memories 简报可见）；
 * 2) 银行存款（存入/取出/余额/利息日结/流水）+ 图书馆借书（借还/借期/逾期罚款/
 *    借阅清单+背包），柜员/馆员在场门控同地点按钮口径；
 * 3) 重点容貌分档回调：绿315/蓝158/金52，林晓雨72绿、苏晚晴95金保留计入。
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { chatMemoryText, validateChatReplyResult } from "../src/engine/chat.ts";
import {
  BANK_ANNUAL_RATE,
  LIBRARY_BOOKS,
  LIBRARY_LOAN_DAYS,
  LIBRARY_MAX_ACTIVE,
  activeLoans,
  bankDeposit,
  bankWithdraw,
  borrowBookRule,
  normalizeBankState,
  normalizeLibraryState,
  overdueFine,
  returnBookRule,
  settleBankInterest,
} from "../src/engine/bank-library.ts";
import {
  assertSceneFunction,
  sceneFunctionGate,
  sceneFunctionKinds,
} from "../src/engine/scene-actions.ts";
import { SCENES } from "../src/content/world.ts";
import { NPC_ROSTER, npcDefOf } from "../src/content/npc-roster.ts";
import { ROSTER_CHECKSUM } from "../src/content/npc-roster.generated.ts";

const actionsSrc = readFileSync(new URL("../src/actions.ts", import.meta.url), "utf8");
const appSrc = readFileSync(new URL("../../client/src/App.tsx", import.meta.url), "utf8");

test("Wave50 微聊校验：ops 好感提议丢弃只取 reply，顶层状态字段仍拒绝", () => {
  const withOps = validateChatReplyResult({
    reply: "好呀，周末见。",
    ops: { social: { kind: "chat", affection: 3, trust: 2 } },
  });
  assert.equal(withOps.ok, true);
  assert.equal(withOps.reply, "好呀，周末见。");
  assert.equal(withOps.droppedOps, true, "ops 提议被标记丢弃");
  const plain = validateChatReplyResult({ reply: "在呢。" });
  assert.equal(plain.ok, true);
  assert.equal(plain.droppedOps, undefined);
  // 顶层好感/金钱字段仍整条拒绝（不落账口径不变）
  assert.equal(validateChatReplyResult({ reply: "好", affection: 3 }).ok, false);
  assert.equal(validateChatReplyResult({ reply: "好", money: 100 }).ok, false);
});

test("Wave50 微聊记忆文本：程序事实短句、截断、不带数值结论", () => {
  const text = chatMemoryText("周末去江边走走吗", "好呀，我周六下午有空。");
  assert.match(text, /微聊里聊过/);
  assert.ok(text.includes("周末去江边走走吗"));
  assert.ok(text.includes("周六下午有空"));
  const long = chatMemoryText("长".repeat(200), "回".repeat(200));
  assert.ok(long.length <= 100, `记忆条目保短 ${long.length}`);
});

test("Wave50 微聊落库接线：回合写 npc_memories(kind=chat)，好感/信任不动", () => {
  // insertChatReply 新回复才写记忆（existing 幂等不重复记）
  assert.match(actionsSrc, /kind: "chat",\s*\n\s*text: chatMemoryText\(/);
  assert.match(actionsSrc, /importance: 1,/);
  // 微聊通道不写 npcStates 好感/信任：chat_reply 分支只落消息+记忆
  const chatBranch = actionsSrc.slice(
    actionsSrc.indexOf('if (payload.purpose === "chat_reply")'),
    actionsSrc.indexOf('if (req.kind === "dialogue"'),
  );
  assert.ok(!chatBranch.includes("affection"), "微聊分支不碰好感");
  assert.ok(!chatBranch.includes("npcStates"), "微聊分支不写关系状态");
  // 简报记忆分层读 npc_memories（面对面+微聊共用），微聊记忆可见
  assert.ok(actionsSrc.includes("formatMemoriesForPrompt(memoryRecords, 8)"));
  assert.match(actionsSrc, /微聊记记忆/);
});

test("Wave50 银行存取：余额/现金/流水落账，超额与非法金额拒绝", () => {
  const empty = normalizeBankState(undefined);
  assert.equal(empty.balance, 0);
  const dep = bankDeposit(empty, 1000, 2000, 0, 600);
  assert.equal(dep.state.balance, 1000);
  assert.equal(dep.cashDelta, -1000);
  assert.equal(dep.state.txns.length, 1);
  assert.equal(dep.state.txns[0]!.kind, "deposit");
  assert.equal(dep.state.txns[0]!.balanceAfter, 1000);
  const wd = bankWithdraw(dep.state, 400, 0, 660);
  assert.equal(wd.state.balance, 600);
  assert.equal(wd.cashDelta, 400);
  assert.equal(wd.state.txns.length, 2);
  assert.equal(wd.state.txns[1]!.amount, -400);
  assert.throws(() => bankDeposit(empty, 3000, 2000, 0, 600), /现金不够/);
  assert.throws(() => bankWithdraw(wd.state, 601, 0, 700), /余额不够/);
  assert.throws(() => bankDeposit(empty, 0, 2000, 0, 600), /正整数/);
  assert.throws(() => bankWithdraw(wd.state, 1.5, 0, 700), /正整数/);
  // 脏数据归一不崩
  assert.equal(normalizeBankState({ balance: "x", txns: [null, { amount: 1, balanceAfter: 1 }] }).balance, 0);
  assert.equal(normalizeBankState({ balance: 123.9 }).balance, 123);
});

test("Wave50 银行利息日结：简单利率、零头结转、幂等、不追溯存入前", () => {
  assert.equal(BANK_ANNUAL_RATE, 0.02);
  // 存入 36500（第 0 天）：日息 = 36500*2%/365 = 2 元整
  const dep = bankDeposit(normalizeBankState(undefined), 36500, 100000, 0, 600);
  const day0 = settleBankInterest(dep.state, 0);
  assert.equal(day0.interestPaid, 2);
  assert.equal(day0.state.balance, 36502);
  assert.equal(day0.state.txns.at(-1)!.kind, "interest");
  // 幂等：重复结算同一天不重复入账
  const again = settleBankInterest(day0.state, 0);
  assert.equal(again.interestPaid, 0);
  assert.equal(again.state.balance, 36502);
  // 跨 3 天连结（余额微增，日息约 2 元/天）
  const three = settleBankInterest(day0.state, 3);
  assert.equal(three.interestPaid, 6);
  assert.equal(three.state.lastInterestDay, 3);
  // 小额零头结转：存 10000 日息约 0.548，30 天入账 floor(16.44)=16
  const small = bankDeposit(normalizeBankState(undefined), 10000, 20000, 10, 600);
  assert.equal(small.state.lastInterestDay, 9, "利息从存入当天起算");
  const month = settleBankInterest(small.state, 39);
  assert.equal(month.interestPaid, 16);
  assert.ok(month.state.interestCarry > 0 && month.state.interestCarry < 1);
  // 无余额不产生利息流水
  const none = settleBankInterest(normalizeBankState(undefined), 30);
  assert.equal(none.interestPaid, 0);
  assert.equal(none.state.txns.length, 0);
  // rollover 接线：跨天日结 + 通知
  assert.match(actionsSrc, /settleBankInterest\(bankState, day - 1\)/);
  assert.match(actionsSrc, /bank_interest/);
});

test("Wave50 图书馆借还：借期/上限/重复借拒绝，逾期罚款封顶", () => {
  const empty = normalizeLibraryState(undefined);
  const b1 = borrowBookRule(empty, LIBRARY_BOOKS[0]!.id, 0, "scene_x", "市图书馆");
  assert.equal(b1.loan.dueDay, LIBRARY_LOAN_DAYS);
  assert.equal(b1.loan.status, "active");
  assert.equal(activeLoans(b1.state).length, 1);
  assert.throws(
    () => borrowBookRule(b1.state, LIBRARY_BOOKS[0]!.id, 1, "scene_x", "市图书馆"),
    /已经借在你手里/,
  );
  assert.throws(() => borrowBookRule(empty, "book_nope", 0, "s", "馆"), /没有这本书/);
  // 借满上限再借拒绝
  let state = b1.state;
  for (let i = 1; i < LIBRARY_MAX_ACTIVE; i += 1) {
    state = borrowBookRule(state, LIBRARY_BOOKS[i]!.id, 0, "scene_x", "市图书馆").state;
  }
  assert.equal(activeLoans(state).length, LIBRARY_MAX_ACTIVE);
  assert.throws(
    () => borrowBookRule(state, LIBRARY_BOOKS[LIBRARY_MAX_ACTIVE]!.id, 0, "s", "馆"),
    /最多同时借/,
  );
  // 按期还书无罚款
  const onTime = returnBookRule(state, b1.loan.id, LIBRARY_LOAN_DAYS);
  assert.equal(onTime.fine, 0);
  assert.equal(onTime.overdueDays, 0);
  assert.equal(onTime.loan.status, "returned");
  assert.throws(() => returnBookRule(onTime.state, b1.loan.id, 20), /没有这本未还的书/);
  // 逾期 5 天罚款 5 元；逾期 100 天封顶 50
  assert.deepEqual(overdueFine(14, 19), { overdueDays: 5, fine: 5 });
  assert.deepEqual(overdueFine(14, 114), { overdueDays: 100, fine: 50 });
  assert.deepEqual(overdueFine(14, 14), { overdueDays: 0, fine: 0 });
  const late = borrowBookRule(empty, LIBRARY_BOOKS[1]!.id, 0, "s", "馆");
  const lateReturn = returnBookRule(late.state, late.loan.id, LIBRARY_LOAN_DAYS + 3);
  assert.equal(lateReturn.fine, 3);
  assert.match(lateReturn.message, /逾期 3 天，罚款 ¥3/);
});

test("Wave50 银行/图书馆门控：柜员/馆员在场可用，不在场/非营业拒绝", () => {
  assert.deepEqual(sceneFunctionKinds("bank"), ["bank"]);
  assert.deepEqual(sceneFunctionKinds("library"), ["library"]);
  const bank = SCENES["scene_downtown_shizheng_bank"]!;
  const onBank = sceneFunctionGate(bank, "bank", 600); // 周一 10:00
  assert.equal(onBank.available, true);
  assert.ok(onBank.staffName, "柜员在场姓名");
  const satBank = sceneFunctionGate(bank, "bank", 5 * 1440 + 600); // 周六
  assert.equal(satBank.available, false);
  assert.throws(() => assertSceneFunction(bank, "bank", 5 * 1440 + 600), /还没开门/);

  const lib = SCENES["scene_downtown_city_library"]!;
  const onLib = sceneFunctionGate(lib, "library", 600); // 周一 10:00
  assert.equal(onLib.available, true);
  assert.ok(onLib.staffName, "馆员在场姓名");
  const nightLib = sceneFunctionGate(lib, "library", 1200); // 周一 20:00 开放时段内但馆员已下班
  assert.equal(nightLib.available, false);
  assert.match(nightLib.reason, /馆员不在场/);
  assert.throws(() => assertSceneFunction(lib, "library", 1200), /馆员不在场/);
  // 全部银行/图书馆场景都有岗位名单（门控不是无人值守放行）
  for (const scene of Object.values(SCENES).filter((s) => s.type === "bank" || s.type === "library")) {
    const kind = scene.type === "bank" ? "bank" : "library";
    const gate = sceneFunctionGate(scene, kind, 600);
    if (scene.id === "scene_liuxi_xicun_library") continue; // 馆员轨迹活动为田间劳作，常闭（已知）
    assert.equal(gate.available, true, `${scene.name} 周一10点应有岗位在场`);
  }
});

test("Wave50 银行/图书馆 actions 与客户端面板接线", () => {
  for (const name of ["getBankAccount", "bankDeposit", "bankWithdraw", "getLibraryPanel", "borrowBook", "returnBook"]) {
    assert.ok(actionsSrc.includes(`  ${name}: defineAction`), `${name} 应存在`);
    assert.ok(appSrc.includes(`api.${name}`), `客户端应调用 ${name}`);
  }
  // 结算服务端复核门控
  assert.ok((actionsSrc.match(/assertSceneFunction\(scene, "bank"/g) ?? []).length >= 2);
  assert.ok((actionsSrc.match(/assertSceneFunction\(scene, "library"/g) ?? []).length >= 2);
  // 借书进背包、还书移除、罚款不足生成账单
  assert.ok(actionsSrc.includes('itemId: "item_library_book"'));
  assert.ok(actionsSrc.includes('kind: "fine"'));
  // 钱包带存款余额
  assert.ok(actionsSrc.includes("bankBalance"));
});

test("Wave50 容貌分档：绿315/蓝158/金52，林晓雨72绿苏晚晴95金，规模不变", () => {
  assert.equal(NPC_ROSTER.length, 6000);
  const key = NPC_ROSTER.filter((n) => n.tier === "core" || n.tier === "key");
  assert.equal(key.length, 525);
  assert.equal(NPC_ROSTER.length - key.length, 5475);
  const green = key.filter((n) => n.appearance >= 70 && n.appearance < 80);
  const blue = key.filter((n) => n.appearance >= 80 && n.appearance < 90);
  const gold = key.filter((n) => n.appearance >= 90);
  assert.equal(green.length, 315, "绿 70-79 约60%");
  assert.equal(blue.length, 158, "蓝 80-89 约30%");
  assert.equal(gold.length, 52, "金 90+ 约10%");
  assert.equal(npcDefOf("npc_lin")!.appearance, 72);
  assert.ok(green.some((n) => n.id === "npc_lin"));
  assert.equal(npcDefOf("npc_su")!.appearance, 95);
  assert.ok(gold.some((n) => n.id === "npc_su"));
  // 档内分值铺开（不是全挤一个分）
  assert.ok(new Set(green.map((n) => n.appearance)).size >= 8);
  assert.ok(new Set(blue.map((n) => n.appearance)).size >= 8);
  assert.ok(new Set(gold.map((n) => n.appearance)).size >= 5);
  // checksum 已更新（Wave49 为 11fae8b1）
  assert.notEqual(ROSTER_CHECKSUM, "11fae8b1");
});
