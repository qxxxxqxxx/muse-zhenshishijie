import { test } from "node:test";
import assert from "node:assert/strict";
import {
  busInService,
  downPaymentFor,
  monthlyPaymentFor,
  nextLoanDueDay,
  transportPlans,
  type TransportContext,
} from "../src/engine/transport.ts";
import { loanDueForDay } from "../src/engine/life.ts";
import { walkMinutes } from "../src/engine/movement.ts";
import { mix32 } from "../src/engine/rng.ts";

const DAYTIME: TransportContext = {
  gameMinute: 10 * 60, // 第1天 10:00
  money: 100000,
  ebikeBattery: 100,
  carFuel: 100,
};

function planOf(result: ReturnType<typeof transportPlans>, mode: string) {
  const plan = result.plans.find((p) => p.mode === mode);
  assert.ok(plan, `missing plan ${mode}`);
  return plan;
}

test("5 种方式公式：耗时/花费按方案公式，km=max(0.3, 步行/5)", () => {
  const from = "scene_oldtown_street";
  const to = "scene_univ_convenience";
  const w = walkMinutes(from, to);
  const km = Math.max(0.3, Math.round((w / 5) * 10) / 10);
  const pairHash = mix32("travel", from < to ? from : to, from < to ? to : from);
  const result = transportPlans(from, to, DAYTIME);

  assert.equal(result.distanceMin, w);
  assert.equal(result.km, km);
  assert.deepEqual(
    result.plans.map((p) => p.mode),
    ["walk", "bus", "ridehail", "ebike", "car"],
  );

  const walk = planOf(result, "walk");
  assert.equal(walk.minutes, w);
  assert.equal(walk.cost, 0);
  assert.equal(walk.available, true);

  const bus = planOf(result, "bus");
  assert.equal(bus.minutes, Math.round(w * 0.62) + 9 + (pairHash % 5));
  assert.equal(bus.cost, 2);
  assert.equal(bus.available, true);

  const ride = planOf(result, "ridehail");
  assert.equal(ride.minutes, Math.max(3, Math.round(w * 0.42) + 3));
  assert.equal(ride.cost, 8 + Math.round(km * 2.2));
  assert.equal(ride.available, true);

  const ebike = planOf(result, "ebike");
  assert.equal(ebike.minutes, Math.max(3, Math.round(w * 0.55)));
  assert.equal(ebike.cost, 0);
  assert.equal(ebike.batteryUse, Math.max(1, Math.round(ebike.minutes * 0.8)));
  assert.equal(ebike.available, true);
  assert.equal(ebike.owned, true);

  const car = planOf(result, "car");
  assert.equal(car.minutes, Math.max(3, Math.round(w * 0.38)));
  assert.equal(car.cost, Math.round(km * 0.7));
  assert.equal(car.fuelUse, Math.max(2, Math.round(km * 3)));
  assert.equal(car.available, true);
  assert.equal(car.owned, true);
});

test("同一对场景结果固定且对称（方向/日期不影响耗时与花费）", () => {
  const a = transportPlans("scene_oldtown_street", "scene_univ_convenience", DAYTIME);
  const b = transportPlans("scene_univ_convenience", "scene_oldtown_street", DAYTIME);
  const later = transportPlans("scene_oldtown_street", "scene_univ_convenience", {
    ...DAYTIME,
    gameMinute: 5 * 1440 + 10 * 60,
  });
  for (const mode of ["walk", "bus", "ridehail", "ebike", "car"]) {
    assert.equal(planOf(a, mode).minutes, planOf(b, mode).minutes, `${mode} minutes symmetric`);
    assert.equal(planOf(a, mode).cost, planOf(b, mode).cost, `${mode} cost symmetric`);
    assert.equal(planOf(a, mode).minutes, planOf(later, mode).minutes, `${mode} minutes date-stable`);
    assert.equal(planOf(a, mode).cost, planOf(later, mode).cost, `${mode} cost date-stable`);
  }
  assert.equal(a.distanceMin, b.distanceMin);
  assert.equal(a.km, b.km);
});

test("公交收班：23:30 与 05:29 不可用（已收班），05:30 与 22:59 可用", () => {
  assert.equal(busInService(23 * 60 + 30), false);
  assert.equal(busInService(5 * 60 + 29), false);
  assert.equal(busInService(23 * 60), false);
  assert.equal(busInService(5 * 60 + 30), true);
  assert.equal(busInService(22 * 60 + 59), true);
  assert.equal(busInService(1440 + 23 * 60 + 30), false);

  const night = transportPlans("scene_oldtown_street", "scene_univ_convenience", {
    ...DAYTIME,
    gameMinute: 23 * 60 + 30,
  });
  const bus = planOf(night, "bus");
  assert.equal(bus.available, false);
  assert.equal(bus.reason, "已收班");
});

test("无车时 ebike/car 不可用且 reason=未购买；低电量/低油量/现金不足各有中文原因", () => {
  const noVehicle = transportPlans("scene_oldtown_street", "scene_univ_convenience", {
    ...DAYTIME,
    ebikeBattery: null,
    carFuel: null,
  });
  for (const mode of ["ebike", "car"]) {
    const plan = planOf(noVehicle, mode);
    assert.equal(plan.available, false);
    assert.equal(plan.reason, "未购买");
    assert.equal(plan.owned, false);
  }

  const lowBattery = transportPlans("scene_oldtown_street", "scene_univ_convenience", {
    ...DAYTIME,
    ebikeBattery: 14,
  });
  assert.equal(planOf(lowBattery, "ebike").available, false);
  assert.match(planOf(lowBattery, "ebike").reason ?? "", /电量不足/);
  const justEnough = transportPlans("scene_oldtown_street", "scene_univ_convenience", {
    ...DAYTIME,
    ebikeBattery: 15,
  });
  assert.equal(planOf(justEnough, "ebike").available, true);

  const lowFuel = transportPlans("scene_oldtown_street", "scene_univ_convenience", {
    ...DAYTIME,
    carFuel: 1,
  });
  assert.equal(planOf(lowFuel, "car").available, false);
  assert.match(planOf(lowFuel, "car").reason ?? "", /油量不足/);

  const broke = transportPlans("scene_oldtown_street", "scene_univ_convenience", {
    ...DAYTIME,
    money: 0,
  });
  assert.equal(planOf(broke, "ridehail").available, false);
  assert.equal(planOf(broke, "ridehail").reason, "现金不足");
  assert.equal(planOf(broke, "bus").available, false);
  assert.equal(planOf(broke, "bus").reason, "现金不足");
  assert.equal(planOf(broke, "walk").available, true);
});

test("返回对象不含任何 wait/等车字段", () => {
  const result = transportPlans("scene_oldtown_street", "scene_univ_convenience", DAYTIME);
  const serialized = JSON.stringify(result);
  assert.equal(/wait/i.test(serialized), false);
  assert.equal(serialized.includes("等车"), false);
  for (const plan of result.plans) {
    for (const key of Object.keys(plan)) {
      assert.equal(/wait/i.test(key), false, `plan key ${key}`);
    }
  }
});

test("贷款月供公式：首付 30%，年利率 6% 等额本息取整到元", () => {
  assert.equal(downPaymentFor(38000), 11400);
  assert.equal(downPaymentFor(98000), 29400);
  // 二手朗逸贷款本金 26600，24 期月供 ¥1179；12 期 ¥2289；36 期 ¥809
  assert.equal(monthlyPaymentFor(26600, 6, 24), 1179);
  assert.equal(monthlyPaymentFor(26600, 6, 12), 2289);
  assert.equal(monthlyPaymentFor(26600, 6, 36), 809);
  // 临江牌家轿本金 68600，24 期月供 ¥3040
  assert.equal(monthlyPaymentFor(68600, 6, 24), 3040);
  assert.equal(monthlyPaymentFor(0, 6, 24), 0);
  // 期数越长月供越低、总还款越高
  assert.ok(monthlyPaymentFor(26600, 6, 36) < monthlyPaymentFor(26600, 6, 12));
  assert.ok(monthlyPaymentFor(26600, 6, 36) * 36 > monthlyPaymentFor(26600, 6, 12) * 12);
});

test("还款日口径：购车 day 起每 30 天一个，nextLoanDueDay 取未来最近一个", () => {
  const loan = { dueDay: 5, status: "active", remaining: 10000 };
  assert.equal(loanDueForDay(loan, 5), false);
  assert.equal(loanDueForDay(loan, 34), false);
  assert.equal(loanDueForDay(loan, 35), true);
  assert.equal(loanDueForDay(loan, 65), true);
  assert.equal(loanDueForDay({ ...loan, status: "paid" }, 35), false);
  assert.equal(loanDueForDay({ ...loan, remaining: 0 }, 35), false);

  assert.equal(nextLoanDueDay(5, 5), 35);
  assert.equal(nextLoanDueDay(5, 34), 35);
  assert.equal(nextLoanDueDay(5, 35), 65);
  assert.equal(nextLoanDueDay(0, 0), 30);
});
