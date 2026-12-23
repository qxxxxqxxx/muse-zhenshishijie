/**
 * Wave 15 租房引擎测试：房源确定性/租金档位/签约首付/押金退还/
 * 无房睡眠恢复与风险/逾期驱逐口径/合租冲突/引导链/账单口径。
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  COMPOUNDS,
  DISTRICT_RENT_BASE,
  agencyListings,
  allListings,
  cheapestUpfront,
  compoundTierOf,
  depositSettlement,
  feedListings,
  guideSteps,
  homelessSleepOptions,
  homelessSleepOutcome,
  leaseUpfront,
  listingById,
  listingsForCompound,
  normalizeLease,
  rentOverdueStage,
  roommateConflictForDay,
  type LeaseState,
} from "../src/engine/rent.ts";
import { billScheduleForDay } from "../src/engine/life.ts";
import { feedPostsForDay } from "../src/engine/work.ts";

test("房源确定性：63 小区全有房源、同种子同周恒定、房门路线完整", () => {
  assert.equal(COMPOUNDS.length, 63);
  const a = allListings("seed-rent", 3);
  const b = allListings("seed-rent", 5);
  assert.deepEqual(a, b, "同周（0-6天）房源恒定");
  assert.ok(a.length >= 126 && a.length <= 252, `房源总数 ${a.length}`);
  assert.equal(new Set(a.map((l) => l.id)).size, a.length, "id 唯一");
  for (const l of a) {
    assert.ok(l.doorSceneId.startsWith("scene_"), l.id);
    assert.ok(l.route.length >= 2, `${l.id} 路线 ${l.route}`); // Wave44：小区→楼栋内
    assert.ok(/\d+栋\d+室$/.test(l.doorName), `${l.id} 门牌文本 ${l.doorName}`);
    assert.equal(l.route[0], l.compoundName);
    assert.equal(l.deposit, l.monthlyRent);
    assert.ok(l.area >= 10 && l.area <= 120);
    assert.ok(l.furniture.length >= 4);
    if (l.shared) assert.ok(l.roommate && l.roommate.age >= 18, "合租舍友成年");
    else assert.equal(l.roommate, null);
  }
  const nextWeek = allListings("seed-rent", 8);
  assert.notDeepEqual(nextWeek.map((l) => l.id), a.map((l) => l.id), "下周刷新新房源");
  // listingById 可查本周与上周帖子
  assert.equal(listingById("seed-rent", 8, a[0]!.id)?.id, a[0]!.id);
  assert.equal(listingById("seed-rent", 3, "rent_nope_0_0"), null);
});

test("租金档位：市中心 > 滨江 > 大学城 > 老城 > 安平 > 临江镇 > 柳溪，合租便宜", () => {
  const order = ["downtown", "binjiang", "university", "oldtown", "anping", "linjiangtown", "liuxi"];
  for (let i = 1; i < order.length; i += 1) {
    assert.ok(DISTRICT_RENT_BASE[order[i - 1]!]! > DISTRICT_RENT_BASE[order[i]!]!, order[i]);
  }
  const pool = allListings("seed-rent", 0);
  const avg = (arr: typeof pool) => arr.reduce((s, l) => s + l.monthlyRent, 0) / Math.max(1, arr.length);
  assert.ok(avg(pool.filter((l) => l.districtId === "downtown")) > avg(pool.filter((l) => l.districtId === "liuxi")) * 2);
  assert.ok(avg(pool.filter((l) => l.shared)) < avg(pool.filter((l) => !l.shared)), "合租均价低于整租");
  assert.ok(pool.every((l) => l.monthlyRent >= 200));
  // 档次判定
  for (const c of COMPOUNDS) {
    const tier = compoundTierOf(c);
    if (c.districtId === "liuxi") assert.equal(tier, "village");
    if (c.districtId === "linjiangtown") assert.equal(tier, "township");
    if (c.districtId === "anping") assert.equal(tier, "county");
  }
  // 中介单优先本片区、小红书 5 套
  const agency = agencyListings("seed-rent", 0, "oldtown");
  assert.equal(agency.length, 12);
  assert.ok(agency.slice(0, 8).every((l) => l.districtId === "oldtown"));
  assert.equal(feedListings("seed-rent", 0).length, 5);
});

test("签约首付与押金退还：押一付一/付三、损坏扣款三档", () => {
  const l = allListings("seed-rent", 0)[0]!;
  assert.equal(leaseUpfront(l, 1), l.deposit + l.monthlyRent);
  assert.equal(leaseUpfront(l, 3), l.deposit + l.monthlyRent * 3);
  const lease: LeaseState = {
    listingId: l.id, compoundId: l.compoundId, compoundName: l.compoundName, districtId: l.districtId,
    doorSceneId: l.doorSceneId, doorName: l.doorName, layout: l.layout, area: l.area,
    monthlyRent: l.monthlyRent, deposit: 1000, shared: l.shared, utilitiesMonthly: 100,
    furniture: [], landlordName: l.landlordName, landlordNpcId: l.landlordNpcId, roommate: l.roommate,
    signedDay: 0, nextRentDay: 30, paidMonths: 1, warnedDay: null,
  };
  const rates = new Set<number>();
  for (let day = 0; day < 200; day += 1) {
    const s = depositSettlement("seed-rent", lease, day);
    assert.equal(s.refund + s.damage, 1000);
    rates.add(s.damage);
  }
  assert.deepEqual([...rates].sort((x, y) => x - y), [0, 100, 250], "损坏扣款 0/10%/25% 三档");
  assert.equal(normalizeLease(lease)?.monthlyRent, l.monthlyRent);
  assert.equal(normalizeLease(null), null);
  assert.equal(normalizeLease({ junk: 1 }), null);
});

test("无房睡眠：三档恢复/费用/风险，长椅最差宾馆最好", () => {
  const opts = homelessSleepOptions("downtown");
  const cafe = opts.find((o) => o.kind === "internet_cafe")!;
  const hotel = opts.find((o) => o.kind === "hotel")!;
  const bench = opts.find((o) => o.kind === "bench")!;
  assert.equal(cafe.cost, 35);
  assert.equal(bench.cost, 0);
  assert.ok(hotel.cost > cafe.cost && hotel.energy > cafe.energy && cafe.energy > bench.energy);
  assert.ok(bench.moodDelta < 0 && bench.healthDelta < 0 && bench.riskChance > cafe.riskChance);
  assert.equal(homelessSleepOptions("liuxi").find((o) => o.kind === "hotel")!.cost, 100);
  // 风险事件种子确定性且会发生
  let cafeLossDays = 0;
  let benchHitDays = 0;
  for (let day = 0; day < 365; day += 1) {
    const c = homelessSleepOutcome("seed-rent", day, cafe, 500);
    if (c.cashLoss > 0) cafeLossDays += 1;
    assert.ok(c.cashLoss <= 80);
    const bn = homelessSleepOutcome("seed-rent", day, bench, 500);
    if (bn.eventText) benchHitDays += 1;
    assert.deepEqual(homelessSleepOutcome("seed-rent", day, bench, 500), bn, "同种子同日恒定");
  }
  assert.ok(cafeLossDays > 5 && cafeLossDays < 80, `网吧被摸天数 ${cafeLossDays}`);
  assert.ok(benchHitDays > 20 && benchHitDays < 120, `长椅被叫醒天数 ${benchHitDays}`);
  assert.equal(homelessSleepOutcome("seed-rent", 0, hotel, 500).cashLoss, 0);
});

test("逾期驱逐口径与合租冲突、引导链", () => {
  assert.equal(rentOverdueStage(0), 0);
  assert.equal(rentOverdueStage(2), 0);
  assert.equal(rentOverdueStage(3), 1, "逾期3天警告");
  assert.equal(rentOverdueStage(6), 1);
  assert.equal(rentOverdueStage(7), 2, "逾期7天驱逐");
  let conflicts = 0;
  for (let day = 0; day < 365; day += 1) {
    const c = roommateConflictForDay("seed-rent", day);
    if (c) {
      conflicts += 1;
      assert.ok(["noise", "hygiene", "guests"].includes(c.kind));
      assert.equal(c.resolved, false);
    }
  }
  assert.ok(conflicts > 15 && conflicts < 90, `年冲突 ${conflicts} 次（约12%）`);
  const guide = guideSteps({ hasIncome: false, money: 100, cheapestUpfront: 600, hasHome: false });
  assert.deepEqual(guide.map((g) => g.done), [false, false, false]);
  assert.deepEqual(
    guideSteps({ hasIncome: true, money: 5000, cheapestUpfront: 600, hasHome: true }).map((g) => g.done),
    [true, true, true],
  );
  const cheapest = cheapestUpfront("seed-rent", 0);
  assert.ok(cheapest >= 400 && cheapest <= 1600, `最便宜首付 ${cheapest}（新档 ¥2000 可负担或打工几天）`);
});

test("账单口径：无房只话费、租约水电话费、老档旧口径不变", () => {
  assert.deepEqual(billScheduleForDay("s", 0, 30, { housing: "homeless" }), [{ kind: "phone", amount: 39 }]);
  const leaseBills = billScheduleForDay("s", 0, 30, { housing: "lease", utilitiesAmount: 88 });
  assert.deepEqual(leaseBills, [
    { kind: "utilities", amount: 88 },
    { kind: "phone", amount: 39 },
  ]);
  const legacy = billScheduleForDay("s", 0, 30);
  assert.equal(legacy.length, 3);
  assert.equal(legacy[0]!.kind, "rent");
  assert.equal(legacy[0]!.amount, 800);
});

test("小红书招租合租帖挂真实房源可签约", () => {
  const posts = feedPostsForDay("seed-rent", 2);
  const rentPosts = posts.filter((p) => p.kind === "rent" || p.kind === "roommate");
  assert.equal(rentPosts.length, 5);
  for (const p of rentPosts) {
    assert.ok(p.listingId, p.title);
    const l = listingById("seed-rent", 2, p.listingId);
    assert.ok(l, `帖子房源可查 ${p.listingId}`);
    assert.equal(p.price, l!.monthlyRent);
    assert.equal(p.kind, l!.shared ? "roommate" : "rent");
  }
  assert.ok(posts.filter((p) => p.kind === "job").every((p) => p.listingId === ""));
  // 每小区房源数 2-4
  for (const c of COMPOUNDS.slice(0, 10)) {
    const n = listingsForCompound("seed-rent", c, 0).length;
    assert.ok(n >= 2 && n <= 4);
  }
});
