import { test } from "node:test";
import assert from "node:assert/strict";
import {
  applySleepRecovery,
  applyTimeDecay,
  billScheduleForDay,
  crossedDays,
  loanDueForDay,
  needFlags,
  settleOverdueFlags,
  sleepPlan,
} from "../src/engine/life.ts";
import { FOODS, foodsAtScene } from "../src/content/food.ts";
import { SCENES } from "../src/content/world.ts";
import { capacityRuleOf, getScenePresence } from "../src/engine/npc/presence.ts";

test("需求衰减：每小时饱食-5 精力-4，按分钟比例，上下限 0–100", () => {
  const two = applyTimeDecay({ satiety: 70, energy: 80 }, 120);
  assert.equal(two.satiety, 60);
  assert.equal(two.energy, 72);
  const half = applyTimeDecay({ satiety: 70, energy: 80 }, 30);
  assert.equal(half.satiety, 68); // 70-2.5 取整
  assert.equal(half.energy, 78);
  const floor = applyTimeDecay({ satiety: 3, energy: 2 }, 600);
  assert.equal(floor.satiety, 0);
  assert.equal(floor.energy, 0);
  const mult = applyTimeDecay({ satiety: 70, energy: 80 }, 60, { rateMultiplier: 2 });
  assert.equal(mult.satiety, 60);
  assert.equal(mult.energy, 72);
});

test("需求阈值：satiety<20 hungry，energy<15 exhausted", () => {
  assert.deepEqual(needFlags(19, 14), { hungry: true, exhausted: true });
  assert.deepEqual(needFlags(20, 15), { hungry: false, exhausted: false });
  const decayed = applyTimeDecay({ satiety: 24, energy: 18 }, 60);
  assert.equal(decayed.hungry, true);
  assert.equal(decayed.exhausted, true);
});

test("睡眠计划：睡到下一个 07:00（含跨午夜与 07:00 前后）", () => {
  // 第1天 23:00 睡 → 第2天 07:00，睡 8 小时
  assert.deepEqual(sleepPlan(23 * 60), { wakeMinute: 1440 + 7 * 60, sleptMinutes: 480 });
  // 第1天 01:00 睡 → 当天 07:00，睡 6 小时
  assert.deepEqual(sleepPlan(60), { wakeMinute: 7 * 60, sleptMinutes: 360 });
  // 06:59 睡 → 当天 07:00，只睡 1 分钟
  assert.deepEqual(sleepPlan(6 * 60 + 59), { wakeMinute: 7 * 60, sleptMinutes: 1 });
  // 正好 07:00 睡 → 次日 07:00
  assert.deepEqual(sleepPlan(7 * 60), { wakeMinute: 1440 + 7 * 60, sleptMinutes: 1440 });
  // 第2天 22:30 睡 → 第3天 07:00
  assert.deepEqual(sleepPlan(1440 + 22 * 60 + 30), { wakeMinute: 2 * 1440 + 7 * 60, sleptMinutes: 510 });
});

test("睡醒恢复：energy=100、mood+5、health+3（上限100）、satiety-10（下限10）", () => {
  const r = applySleepRecovery({ satiety: 50, energy: 20, mood: 60, health: 90 });
  assert.equal(r.energy, 100);
  assert.equal(r.mood, 65);
  assert.equal(r.health, 93);
  assert.equal(r.satiety, 40);
  const capped = applySleepRecovery({ satiety: 15, energy: 0, mood: 99, health: 100 });
  assert.equal(capped.mood, 100);
  assert.equal(capped.health, 100);
  assert.equal(capped.satiety, 10);
});

test("账期：day 30/60 生成房租/水电/话费 3 张，其余日子为空，水电 120–180 且确定性", () => {
  assert.deepEqual(billScheduleForDay("seed-a", 0, 0), []);
  assert.deepEqual(billScheduleForDay("seed-a", 0, 29), []);
  assert.deepEqual(billScheduleForDay("seed-a", 0, 31), []);
  const day30 = billScheduleForDay("seed-a", 0, 30);
  assert.equal(day30.length, 3);
  assert.deepEqual(
    day30.map((b) => b.kind),
    ["rent", "utilities", "phone"],
  );
  assert.equal(day30[0]!.amount, 800);
  assert.equal(day30[2]!.amount, 39);
  assert.ok(day30[1]!.amount >= 120 && day30[1]!.amount <= 180, `水电越界 ${day30[1]!.amount}`);
  assert.deepEqual(billScheduleForDay("seed-a", 0, 30), day30, "同种子同日应恒定");
  assert.equal(billScheduleForDay("seed-a", 0, 60).length, 3);
  assert.equal(billScheduleForDay("seed-a", 0, 90).length, 3);
});

test("账单自动扣口径模拟：余额够扣完 3 张；余额不足留逾期且次日声誉-2/张", () => {
  const bills = billScheduleForDay("seed-b", 0, 30);
  const total = bills.reduce((s, b) => s + b.amount, 0);
  // 新档现金 1200 足够付首个账期（800+≤180+39 ≤ 1019）
  assert.ok(total <= 1200, `首账期总额 ${total} 应 ≤1200`);
  let money = 1200;
  for (const b of bills) {
    assert.ok(money >= b.amount);
    money -= b.amount;
  }
  assert.equal(money, 1200 - total);

  // 余额不足：3 张全逾期，跨入次日每张 -2
  const overdue = bills.map((b) => ({ ...b, dueGameDay: 30, status: "overdue" }));
  assert.deepEqual(settleOverdueFlags(overdue, 30), { overdueCount: 0, reputationDelta: 0 }, "当天刚逾期不罚");
  assert.deepEqual(settleOverdueFlags(overdue, 31), { overdueCount: 3, reputationDelta: -6 });
  assert.deepEqual(settleOverdueFlags(overdue, 45), { overdueCount: 3, reputationDelta: -6 }, "每天结算一次");
  const one = [{ kind: "rent", amount: 800, dueGameDay: 30, status: "overdue" }];
  assert.deepEqual(settleOverdueFlags(one, 31), { overdueCount: 1, reputationDelta: -2 });
  const paid = [{ kind: "rent", amount: 800, dueGameDay: 30, status: "paid" }];
  assert.deepEqual(settleOverdueFlags(paid, 31), { overdueCount: 0, reputationDelta: 0 });
});

test("跨天列表与贷款还款日口径", () => {
  assert.deepEqual(crossedDays(480, 600), []);
  assert.deepEqual(crossedDays(23 * 60, 1440 + 7 * 60), [1]);
  assert.deepEqual(crossedDays(29 * 1440 + 22 * 60, 30 * 1440 + 7 * 60), [30]);
  assert.deepEqual(crossedDays(0, 3 * 1440), [1, 2, 3]);
  const loan = { dueDay: 5, status: "active", remaining: 1000 };
  assert.equal(loanDueForDay(loan, 5), false);
  assert.equal(loanDueForDay(loan, 35), true);
  assert.equal(loanDueForDay(loan, 36), false);
  assert.equal(loanDueForDay({ ...loan, status: "paid" }, 35), false);
});

test("食物与售卖点：三处售卖点有货，其它场景不出售", () => {
  assert.equal(FOODS.food_rice_ball!.price, 6);
  assert.equal(FOODS.food_rice_ball!.satiety, 25);
  assert.ok(foodsAtScene("scene_univ_convenience").length >= 4);
  assert.ok(foodsAtScene("scene_univ_canteen").some((f) => f.itemId === "food_canteen_set"));
  assert.ok(foodsAtScene("scene_oldtown_street").some((f) => f.itemId === "food_beef_noodles"));
  assert.deepEqual(foodsAtScene("scene_oldtown_rental"), []);
  assert.deepEqual(foodsAtScene("scene_univ_dorm_3"), []);
});

test("玩家出租屋场景：440 基线场景+Wave9 内部场景，合租小屋 fixedOnly 且 0 人", () => {
  assert.equal(Object.values(SCENES).filter((sc) => !sc.interior).length, 440);
  const rental = SCENES.scene_oldtown_rental!;
  assert.equal(rental.name, "站前·合租小屋");
  assert.equal(rental.type, "residence_interior");
  assert.equal(rental.defaultAnchorId, "a_rental_room");
  const rule = capacityRuleOf("scene_oldtown_rental");
  assert.equal(rule?.fixedOnly, true);
  for (const minute of [480, 720, 1260, 1440 + 60]) {
    const presence = getScenePresence("seed-life", "scene_oldtown_rental", minute);
    assert.equal(presence.people.length, 0, `合租小屋 ${minute} 分钟应 0 人`);
    assert.equal(presence.capacity, 0);
  }
});
