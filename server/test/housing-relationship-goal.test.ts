/**
 * Wave 17 生活深化测试：买房房源/房价档位/首付月供/卖房波动/家具加成、
 * 关系阶段（未成年封顶）/里程碑/生日送礼、长期目标、节日日历与客流加成。
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  DISTRICT_PRICE_PER_SQM,
  FESTIVALS,
  FURNITURE_ITEMS,
  GIFTS,
  birthdayDayOfYear,
  dateOfDay,
  daysUntilBirthday,
  evaluateGoals,
  favoriteGiftCategory,
  festivalOfDay,
  festivalWageFactor,
  furnitureBonuses,
  giftAffection,
  giftOf,
  houseById,
  houseSellQuote,
  housesForSale,
  milestoneEvent,
  mortgageMonthly,
  nextFestival,
  normalizeFurniture,
  normalizeOwnedHome,
  relationStageOf,
  type OwnedHomeState,
} from "../src/engine/life-deep.ts";
import { COMPOUNDS } from "../src/engine/rent.ts";

test("买房房源：63 小区全有在售、同种子同月恒定、总价=单价×面积、首付三成", () => {
  const a = housesForSale("seed-house", 3);
  const b = housesForSale("seed-house", 29);
  assert.deepEqual(a, b, "同 30 天周期恒定");
  assert.ok(a.length >= COMPOUNDS.length && a.length <= COMPOUNDS.length * 2, `房源 ${a.length}`);
  assert.equal(new Set(a.map((h) => h.id)).size, a.length, "id 唯一");
  for (const h of a) {
    assert.ok(h.doorSceneId.startsWith("scene_"), h.id);
    assert.ok(h.route.length >= 3 && h.route[0] === h.compoundName);
    assert.ok(Math.abs(h.totalPrice - h.pricePerSqm * h.area) <= 1000, `${h.id} 总价`);
    assert.equal(h.downPayment, Math.round(h.totalPrice * 0.3));
    assert.ok(h.area >= 35 && h.area <= 168);
  }
  const next = housesForSale("seed-house", 35);
  assert.notDeepEqual(next.map((h) => h.id), a.map((h) => h.id), "下月刷新");
  assert.equal(houseById("seed-house", 35, a[0]!.id)?.id, a[0]!.id, "可查上月房源");
  assert.equal(houseById("seed-house", 3, "house_nope"), null);
});

test("房价档位：市中心 > 滨江 > 大学城 > 老城 > 安平 > 临江镇 > 柳溪；月供随期数递减", () => {
  const order = ["downtown", "binjiang", "university", "oldtown", "anping", "linjiangtown", "liuxi"];
  for (let i = 1; i < order.length; i += 1) {
    assert.ok(DISTRICT_PRICE_PER_SQM[order[i - 1]!]! > DISTRICT_PRICE_PER_SQM[order[i]!]!, order[i]);
  }
  const pool = housesForSale("seed-house", 0);
  const avg = (d: string) => {
    const arr = pool.filter((h) => h.districtId === d);
    return arr.reduce((s, h) => s + h.pricePerSqm, 0) / Math.max(1, arr.length);
  };
  assert.ok(avg("downtown") > avg("liuxi") * 3, "市中心单价远高于柳溪");
  const m60 = mortgageMonthly(1000000, 60);
  const m120 = mortgageMonthly(1000000, 120);
  const m240 = mortgageMonthly(1000000, 240);
  assert.ok(m60 > m120 && m120 > m240, `月供 ${m60}/${m120}/${m240}`);
  // 70万贷款 120 期 5% ≈ 7423
  assert.ok(Math.abs(m120 - 7423) <= 5, `月供口径 ${m120}`);
});

test("卖房波动与家具：估价 -12%~+18%、中介费2%、家具折价五成、加成汇总", () => {
  const home: OwnedHomeState = {
    listingId: "house_x", compoundId: "compound_a", compoundName: "幸福里",
    districtId: "oldtown", doorSceneId: "scene_door", doorName: "1栋502室",
    layout: "两居室", area: 70, buyPrice: 800000, buyDay: 0, loanId: 1, utilitiesMonthly: 234,
  };
  for (const day of [0, 30, 90, 365, 720]) {
    const q = houseSellQuote("seed-house", home, day, 10000);
    assert.ok(q.swing >= -0.12 && q.swing <= 0.18, `波动 ${q.swing}`);
    assert.equal(q.fee, Math.round(q.marketPrice * 0.02));
    assert.equal(q.furnitureCredit, 5000);
  }
  assert.deepEqual(houseSellQuote("s", home, 10, 0), houseSellQuote("s", home, 20, 0), "同期估价恒定");
  const bonus = furnitureBonuses(["bed", "desk", "gym", "bed", "nope"]);
  assert.equal(bonus.sleepEnergy, 8);
  assert.equal(bonus.studyFactor, 0.25);
  assert.equal(bonus.exerciseFactor, 0.5);
  assert.equal(bonus.value, 3800 + 1600 + 4200);
  assert.deepEqual(normalizeFurniture(["bed", "bed", "x", 3]), ["bed"]);
  assert.equal(normalizeOwnedHome(null), null);
  assert.equal(normalizeOwnedHome({ doorSceneId: "scene_a", buyPrice: 1 })?.layout, "两居室");
  assert.ok(FURNITURE_ITEMS.length >= 8);
});

test("关系阶段：阈值晋升、未成年封顶朋友、里程碑三类事件", () => {
  assert.equal(relationStageOf(0, 25), "stranger");
  assert.equal(relationStageOf(5, 25), "acquaintance");
  assert.equal(relationStageOf(20, 25), "friend");
  assert.equal(relationStageOf(40, 25), "close_friend");
  assert.equal(relationStageOf(60, 25), "ambiguous");
  assert.equal(relationStageOf(80, 25), "lover");
  assert.equal(relationStageOf(100, 16), "friend", "未成年封顶朋友");
  assert.equal(relationStageOf(100, 17), "friend");
  for (const stage of ["friend", "close_friend", "ambiguous", "lover"] as const) {
    const e = milestoneEvent("seed-rel", "npc_a", "小梅", stage);
    assert.ok(e && e.text.includes("小梅") && e.affectionBonus > 0, stage);
    assert.deepEqual(e, milestoneEvent("seed-rel", "npc_a", "小梅", stage), "模板确定性");
  }
  assert.equal(milestoneEvent("s", "npc_a", "小梅", "acquaintance"), null);
});

test("生日与送礼：生日确定性、偏好翻倍、生日加成、未成年礼物口径", () => {
  const b = birthdayDayOfYear("seed-rel", "npc_a");
  assert.ok(b >= 0 && b < 365);
  assert.equal(daysUntilBirthday("seed-rel", "npc_a", b), 0, "生日当天");
  assert.equal(daysUntilBirthday("seed-rel", "npc_a", b + 365), 0, "次年生日");
  const fav = favoriteGiftCategory("seed-rel", "npc_a");
  const favGift = GIFTS.find((g) => g.category === fav)!;
  const normalDay = (b + 100) % 365;
  const r1 = giftAffection("seed-rel", "npc_a", favGift, normalDay);
  assert.equal(r1.favorite, true);
  assert.equal(r1.affection, favGift.baseAffection * 2);
  const r2 = giftAffection("seed-rel", "npc_a", favGift, b);
  assert.equal(r2.birthday, true);
  assert.equal(r2.affection, favGift.baseAffection * 2 + 5);
  const other = GIFTS.find((g) => g.category !== fav)!;
  assert.equal(giftAffection("seed-rel", "npc_a", other, normalDay).affection, other.baseAffection);
  assert.ok(GIFTS.filter((g) => g.minorOk).length >= 3, "未成年普通礼物");
  assert.equal(giftOf("flowers")?.minorOk, false);
});

test("长期目标：进度判定、奖励、已领取标记", () => {
  const goals = evaluateGoals(
    {
      money: 12000, vehicleCount: 1, hasCar: false, housingTier: 1,
      reputation: 35, maxSkillLevel: 5, businessScale: 0, friendCount: 3,
    },
    ["save_10k"],
  );
  const byId = Object.fromEntries(goals.map((g) => [g.id, g]));
  assert.equal(byId.save_10k!.done, true);
  assert.equal(byId.save_10k!.claimed, true);
  assert.equal(byId.rent_home!.done, true);
  assert.equal(byId.own_home!.done, false);
  assert.equal(byId.own_vehicle!.done, true);
  assert.equal(byId.own_car!.done, false);
  assert.equal(byId.skill_5!.done, true);
  assert.equal(byId.friends_5!.value, 3);
  assert.ok(goals.every((g) => g.reward > 0));
});

test("节日日历：日期映射、春节/中秋命中、客流加成、下一节日", () => {
  assert.deepEqual(dateOfDay(0), { year: 1, month: 1, date: 1, dayOfYear: 0 });
  assert.equal(festivalOfDay(0)?.id, "new_year");
  // 2月10日 = dayOfYear 40
  assert.equal(festivalOfDay(40)?.id, "spring_festival");
  assert.equal(festivalOfDay(42)?.id, "spring_festival", "春节持续3天");
  assert.equal(festivalOfDay(43), null);
  // 9月17日
  const midAutumn = 31 + 28 + 31 + 30 + 31 + 30 + 31 + 31 + 16;
  assert.equal(festivalOfDay(midAutumn)?.id, "mid_autumn");
  assert.equal(festivalWageFactor(40), 1.5);
  assert.equal(festivalWageFactor(100), 1);
  assert.ok(FESTIVALS.length >= 8);
  const next = nextFestival(1);
  assert.equal(next.festival.id, "spring_festival");
  assert.equal(next.inDays, 39);
  // 次年循环
  assert.equal(festivalOfDay(365)?.id, "new_year");
});
