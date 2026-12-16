import assert from "node:assert/strict";
import test from "node:test";
import {
  cameraCoverageOf,
  cameraEvidenceBonus,
  checkpointChance,
  computeWanted,
  detentionPlan,
  hideChance,
  isCheckpointScene,
  isPoliceStationScene,
  normalizeRecord,
  normalizeWanted,
  policeProfileIdOf,
  policeSquad,
  policeVisitChance,
  policeVisitToday,
  recordLicenseFactor,
  wantedLevelOf,
  witnessSpread,
  type WantedCaseLike,
} from "../src/engine/police-arrest.ts";

const solved = (id: string, severity: number, day = 0): WantedCaseLike => ({
  id, severity, tier: severity >= 45 ? "major" : "ordinary", status: "solved",
  createdAtMinute: day * 1440, solvedAtMinute: day * 1440 + 600,
});

test("监控覆盖：市中心高、柳溪村低，证据加成随覆盖走", () => {
  assert.ok(cameraCoverageOf("downtown") > 0.8);
  assert.ok(cameraCoverageOf("liuxi") < 0.1);
  assert.ok(cameraEvidenceBonus("downtown") > cameraEvidenceBonus("liuxi"));
  assert.equal(policeProfileIdOf("downtown"), "cbd");
  assert.equal(policeProfileIdOf("liuxi"), "liuxicun");
  assert.equal(policeProfileIdOf("oldtown"), "oldtown");
});

test("通缉升级与衰减：多案累计、随天降热度但不洗掉大案", () => {
  assert.equal(computeWanted([], 0), null);
  const one = computeWanted([solved("a", 30)], 0)!;
  assert.equal(one.points, 30);
  assert.equal(one.level, 1);
  const multi = computeWanted([solved("a", 30), solved("b", 50), solved("c", 60)], 0)!;
  assert.equal(multi.points, 140);
  assert.equal(multi.level, 4);
  assert.equal(multi.caseIds.length, 3);
  const decayed = computeWanted([solved("a", 30), solved("b", 50), solved("c", 60)], 20)!;
  assert.ok(decayed.points < multi.points);
  assert.ok(decayed.points >= Math.ceil(60 * 0.4)); // 下限
  const escaped = computeWanted([solved("a", 30)], 0, 2)!;
  assert.equal(escaped.points, 80);
  assert.equal(wantedLevelOf(0), 0);
  assert.equal(wantedLevelOf(200), 5);
  // 未破案件不计通缉
  assert.equal(computeWanted([{ ...solved("x", 90), status: "active" }], 0), null);
});

test("旧 wanted 口径兼容", () => {
  const w = normalizeWanted({ caseId: "case_1", sinceMinute: 100, level: "major" })!;
  assert.equal(w.points, 60);
  assert.deepEqual(w.caseIds, ["case_1"]);
  assert.equal(normalizeWanted(null), null);
  assert.equal(normalizeWanted({ points: 0 }), null);
});

test("上门与临检概率：等级门槛、间隔、场景识别", () => {
  assert.equal(policeVisitChance(1), 0);
  assert.ok(policeVisitChance(5) > policeVisitChance(2));
  const w = computeWanted([solved("a", 90)], 0)!;
  let visits = 0;
  for (let d = 1; d <= 60; d += 1) if (policeVisitToday("seed", d, { ...w, lastVisitDay: -10 })) visits += 1;
  assert.ok(visits > 0 && visits < 60);
  assert.equal(policeVisitToday("seed", 5, { ...w, lastVisitDay: 4 }), false); // 间隔内不上门
  assert.ok(isCheckpointScene("hospital", "市医院"));
  assert.ok(isCheckpointScene("government", "政务大厅"));
  assert.ok(isCheckpointScene("street", "临江火车站"));
  assert.ok(!isCheckpointScene("street", "东风商业街"));
  assert.ok(isPoliceStationScene("government", "政务大厅"));
  assert.ok(checkpointChance(3, "downtown") > checkpointChance(3, "liuxi"));
  assert.equal(checkpointChance(0, "downtown"), 0);
});

test("躲藏判定：敏捷/室内/在家加成，通缉越高越难", () => {
  assert.ok(hideChance(80, 2, true, true) > hideChance(40, 2, false, false));
  assert.ok(hideChance(60, 5, true, true) < hideChance(60, 1, true, true));
});

test("拘留罚款分档、自首打折、拒捕加刑、未成年训诫", () => {
  const minor = detentionPlan(12, 1);
  assert.equal(minor.days, 0);
  const ordinary = detentionPlan(35, 1);
  assert.ok(ordinary.days >= 1 && ordinary.days <= 3);
  const major = detentionPlan(65, 1);
  assert.ok(major.days >= 4 && major.days <= 7);
  const severe = detentionPlan(140, 3);
  assert.ok(severe.days >= 8 && severe.days <= 15);
  assert.ok(severe.fine > major.fine && major.fine > ordinary.fine);
  const surrender = detentionPlan(65, 1, { surrender: true });
  assert.ok(surrender.days < major.days);
  assert.ok(surrender.fine < major.fine);
  assert.ok(Math.abs(surrender.fine / major.fine - 0.6) < 0.02);
  const resisted = detentionPlan(65, 1, { resisted: true });
  assert.ok(resisted.days > major.days);
  const teen = detentionPlan(90, 2, { minor: true });
  assert.equal(teen.days, 0);
  assert.ok(teen.label.includes("训诫"));
});

test("案底影响：证照费上浮、归一化", () => {
  assert.equal(recordLicenseFactor(null), 1);
  const rec = normalizeRecord({ count: 2, totalDays: 9, totalFine: 5000, lastDay: 3, labels: ["抢劫"], minorWarnings: 0 })!;
  assert.ok(recordLicenseFactor(rec) > 1);
  assert.equal(normalizeRecord({ count: 0, minorWarnings: 0 }), null);
  assert.ok(normalizeRecord({ count: 0, minorWarnings: 1 }));
});

test("目击传播与上门警力", () => {
  assert.deepEqual(witnessSpread(0), { reputationLoss: 0, affectionLossEach: 0 });
  assert.ok(witnessSpread(3).reputationLoss > witnessSpread(1).reputationLoss);
  assert.equal(policeSquad(2).length, 2);
  assert.equal(policeSquad(5).length, 3);
  assert.ok(policeSquad(2).every((p) => p.weaponName === "警棍" && p.armorDefense === 10));
});
