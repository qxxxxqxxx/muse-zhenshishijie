/**
 * Wave 14 工作/技能/创业引擎测试：职业库完整性、升级曲线、工资区间、
 * 面试门槛、岗位刷新确定性、创业前置条件、日结亏损与倒闭口径、
 * 经济模拟器 30/90 天、未成年限制（纯函数层：年龄条件与兼职比例）。
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  PROFESSIONS,
  SKILLS,
  npcProfessionOf,
  professionOf,
  professionsBySkill,
  professionsForScene,
  skillOf,
} from "../src/content/professions.ts";
import {
  LEVEL_CUMULATIVE_EXP,
  addSkillExp,
  agencyJobsForDay,
  bossJobsForDay,
  businessDaySettlement,
  businessProjectOf,
  expandCostOf,
  expSpanOf,
  feedPostsForDay,
  interviewChance,
  interviewRoll,
  isWorkDay,
  normalizeBusiness,
  normalizeEmployment,
  normalizeSkills,
  sceneJobsForDay,
  shiftWage,
  simulateEconomy,
  skillTitleOf,
  type BusinessState,
} from "../src/engine/work.ts";

test("职业库完整性：36 技能 / 352 职业 / 引用与区间合法", () => {
  assert.equal(SKILLS.length, 36);
  assert.equal(PROFESSIONS.length, 352);
  const skillIds = new Set(SKILLS.map((s) => s.id));
  assert.equal(skillIds.size, 36);
  assert.equal(new Set(PROFESSIONS.map((p) => p.id)).size, 352);
  for (const skill of SKILLS) {
    assert.equal(skill.titles.length, 10, `${skill.id} titles`);
    assert.ok(professionsBySkill(skill.id).length >= 6, `${skill.id} 职业数`);
  }
  for (const prof of PROFESSIONS) {
    assert.ok(skillIds.has(prof.skill), `${prof.id} 主技能引用`);
    if (prof.subSkill) assert.ok(skillIds.has(prof.subSkill), `${prof.id} 副技能引用`);
    assert.ok(prof.dailyPay[0] > 0 && prof.dailyPay[1] > prof.dailyPay[0], `${prof.id} 工资区间`);
    assert.ok(prof.tier >= 1 && prof.tier <= 5);
    assert.ok(prof.districtBias.length > 0 && prof.sceneTypes.length > 0);
  }
  assert.ok(PROFESSIONS.filter((p) => p.partTime).length >= 90, "可兼职职业数");
});

test("技能升级曲线：累计门槛与当前级进度、每 3 级五维奖励", () => {
  assert.deepEqual([...LEVEL_CUMULATIVE_EXP], [0, 100, 250, 500, 900, 1500, 2400, 3800, 5800, 8800]);
  assert.equal(expSpanOf(1), 100);
  assert.equal(expSpanOf(2), 150);
  assert.equal(expSpanOf(10), 0);
  const skills = normalizeSkills(undefined);
  assert.equal(Object.keys(skills).length, 36);
  assert.deepEqual(skills.cooking, { level: 1, exp: 0 });
  // 旧档坏数据兼容
  assert.deepEqual(normalizeSkills({ cooking: { level: 99, exp: 999 } }).cooking, { level: 10, exp: 0 });
  assert.deepEqual(normalizeSkills("junk").cooking, { level: 1, exp: 0 });

  let r = addSkillExp(skills, "cooking", 99);
  assert.equal(r.level, 1);
  assert.equal(r.skills.cooking!.exp, 99);
  r = addSkillExp(r.skills, "cooking", 1);
  assert.equal(r.level, 2);
  assert.equal(r.leveledUp, true);
  assert.equal(r.statReward, 0);
  // 一次加到 3 级：五维奖励 +1
  r = addSkillExp(normalizeSkills(undefined), "cooking", 250);
  assert.equal(r.level, 3);
  assert.equal(r.statReward, 1);
  assert.equal(skillTitleOf("cooking", 3), skillOf("cooking")!.titles[2]);
  // 满级封顶
  r = addSkillExp(normalizeSkills(undefined), "cooking", 999999);
  assert.equal(r.level, 10);
  assert.equal(r.skills.cooking!.exp, 0);
  assert.equal(r.statReward, 3); // 3/6/9 级各 +1
});

test("班次工资：区间内、技能加成封顶、伤势与兼职比例打折", () => {
  const prof = professionOf("cooking_08")!; // tier3 日结 478–631
  for (let day = 1; day <= 30; day += 1) {
    const wage = shiftWage({ prof, skillLevel: 4, seed: "wage-test", day });
    assert.ok(wage >= prof.dailyPay[0] * 0.95 && wage <= prof.dailyPay[1] * 1.05, `day${day} wage ${wage}`);
  }
  const base = shiftWage({ prof, skillLevel: 4, seed: "s", day: 3 });
  const skilled = shiftWage({ prof, skillLevel: 14, seed: "s", day: 3 });
  assert.ok(skilled > base && skilled <= Math.round(base * 1.31), "技能加成封顶 30%");
  const injured = shiftWage({ prof, skillLevel: 4, workFactor: 0.4, seed: "s", day: 3 });
  assert.ok(injured < base * 0.45, "骨折 workFactor 0.4");
  const part = shiftWage({ prof, skillLevel: 4, ratio: 0.55, seed: "s", day: 3 });
  assert.ok(Math.abs(part - base * 0.55) <= 1, "兼职比例");
  // 同种子同日恒定
  assert.equal(shiftWage({ prof, skillLevel: 4, seed: "s", day: 3 }), base);
});

test("面试：技能硬门槛、魅力/声誉/案底修正、掷骰确定性", () => {
  const prof = PROFESSIONS.find((p) => p.reqSkillLevel >= 4)!;
  const input = {
    prof,
    skillLevel: prof.reqSkillLevel - 1,
    charm: 90,
    statValue: 90,
    reputation: 30,
    hasRecord: false,
  };
  assert.equal(interviewChance(input), 0, "不达标硬门槛");
  const ok = interviewChance({ ...input, skillLevel: prof.reqSkillLevel });
  assert.ok(ok >= 5 && ok <= 95);
  const withRecord = interviewChance({ ...input, skillLevel: prof.reqSkillLevel, hasRecord: true });
  assert.ok(withRecord < ok, "案底扣成功率");
  const lowCharm = interviewChance({ ...input, skillLevel: prof.reqSkillLevel, charm: 20 });
  assert.ok(lowCharm < ok, "魅力修正");
  assert.equal(interviewRoll("seed", 5, prof.id, "boss"), interviewRoll("seed", 5, prof.id, "boss"));
  const roll = interviewRoll("seed", 5, prof.id, "boss");
  assert.ok(roll >= 1 && roll <= 100);
});

test("岗位每日刷新确定性：场景/中介/Boss/小红书同日恒定、跨日变化", () => {
  const a = sceneJobsForDay("seed", 7, "scene_x", "restaurant", "oldtown");
  const b = sceneJobsForDay("seed", 7, "scene_x", "restaurant", "oldtown");
  assert.deepEqual(a, b);
  assert.ok(a.length > 0 && a.length <= 6);
  for (const job of a) {
    const prof = professionOf(job.professionId)!;
    assert.ok(professionsForScene("restaurant", "oldtown").some((p) => p.id === prof.id));
  }
  assert.deepEqual(sceneJobsForDay("seed", 7, "scene_home", "household_door", "oldtown"), []);
  assert.deepEqual(
    agencyJobsForDay("seed", 7).map((p) => p.id),
    agencyJobsForDay("seed", 7).map((p) => p.id),
  );
  assert.equal(agencyJobsForDay("seed", 7).length, 8);
  const boss = bossJobsForDay("seed", 7);
  assert.equal(boss.length, 10);
  for (let tier = 1; tier <= 5; tier += 1) {
    assert.equal(boss.filter((p) => p.tier === tier).length, 2, `tier${tier} 各 2 个`);
  }
  const posts = feedPostsForDay("seed", 7);
  assert.deepEqual(posts, feedPostsForDay("seed", 7));
  assert.equal(posts.length, 12);
  assert.equal(posts.filter((p) => p.kind === "job").length, 5);
  assert.ok(posts.some((p) => p.kind === "rent") && posts.some((p) => p.kind === "roommate"));
  assert.notDeepEqual(
    feedPostsForDay("seed", 7).map((p) => p.id),
    feedPostsForDay("seed", 8).map((p) => p.id),
  );
});

const baseCtx = {
  age: 25,
  money: 100000,
  skillLevel: 8,
  managementLevel: 5,
  hasHome: true,
  hasOffice: false,
  hasComputer: true,
  hasTricycle: true,
  hasStallEquipment: true,
  hasBusinessEquipment: true,
  hasEmployment: false,
};

test("创业前置条件：电商需场地+电脑、摆摊需三轮车+设备、hint 指明去哪补", () => {
  const ecom = PROFESSIONS.find((p) => p.skill === "ecommerce" && p.tier === 2)!;
  const noComputer = businessProjectOf(ecom, { ...baseCtx, hasComputer: false });
  assert.equal(noComputer.eligible, false);
  const computerReq = noComputer.requirements.find((r) => r.key === "computer")!;
  assert.equal(computerReq.met, false);
  assert.match(computerReq.hint, /buyItem item_computer/);
  assert.equal(businessProjectOf(ecom, baseCtx).eligible, true);
  // 无住房无办公室：启动金含办公室首月租，现金覆盖即 met（显示与扣费一致）
  const noHome = businessProjectOf(ecom, { ...baseCtx, hasHome: false });
  assert.ok(noHome.requirements.some((r) => r.key === "office" && r.met));
  assert.ok(noHome.startupCost > businessProjectOf(ecom, baseCtx).startupCost);

  const stall = professionOf("cooking_01")!; // 烤肠摊主
  const noTricycle = businessProjectOf(stall, { ...baseCtx, skillLevel: 2, managementLevel: 1, hasTricycle: false });
  assert.equal(noTricycle.eligible, false);
  assert.match(noTricycle.requirements.find((r) => r.key === "tricycle")!.hint, /三轮车/);
  assert.ok(noTricycle.requirements.some((r) => r.key === "stall_equipment"));
  assert.equal(
    businessProjectOf(stall, { ...baseCtx, skillLevel: 2, managementLevel: 1 }).eligible,
    true,
  );
  // 有全职在职 → 不 eligible（先辞职）
  assert.equal(businessProjectOf(stall, { ...baseCtx, hasEmployment: true }).eligible, false);
  // 未成年创业条件不满足
  const minor = businessProjectOf(stall, { ...baseCtx, age: 17 });
  assert.equal(minor.requirements.find((r) => r.key === "age")!.met, false);
  assert.equal(minor.eligible, false);
});

function makeBiz(profId: string): BusinessState {
  return {
    professionId: profId,
    sceneId: "scene_x",
    districtId: "oldtown",
    scale: 1,
    branches: 0,
    categories: 1,
    online: false,
    reputation: 50,
    employees: [],
    startedDay: 0,
    lastRevenue: 0,
    lastProfit: 0,
    lossStreak: 0,
    totalProfit: 0,
    status: "active",
  };
}

test("创业日结：亏损概率区间、确定性、连续亏损倒闭口径、发展路径成本", () => {
  const prof = PROFESSIONS.find((p) => p.skill === "cooking" && p.tier === 3)!;
  let loss = 0;
  let profit = 0;
  const n = 20 * 90;
  for (let seed = 0; seed < 20; seed += 1) {
    for (let day = 1; day <= 90; day += 1) {
      const r = businessDaySettlement(`seed${seed}`, day, prof, makeBiz(prof.id), 5);
      if (r.loss) loss += 1;
      profit += r.profit;
      assert.equal(r.profit, r.revenue - r.costs);
    }
  }
  const lossRate = loss / n;
  assert.ok(lossRate > 0.1 && lossRate < 0.45, `亏损率 ${lossRate}`);
  assert.ok(profit / n > 0, "期望利润为正");
  // 同种子同日恒定（rollover 重跑不漂移）
  assert.deepEqual(
    businessDaySettlement("s", 9, prof, makeBiz(prof.id), 5),
    businessDaySettlement("s", 9, prof, makeBiz(prof.id), 5),
  );
  // 员工工资计入成本
  const withEmp = makeBiz(prof.id);
  withEmp.employees = [{ npcId: "npc_emp_1", name: "阿强", professionId: prof.id, dailyWage: 200, skillLevel: 3 }];
  const r0 = businessDaySettlement("s", 9, prof, makeBiz(prof.id), 5);
  const r1 = businessDaySettlement("s", 9, prof, withEmp, 5);
  assert.equal(r1.employeeWages, 200);
  assert.ok(r1.costs > r0.costs);
  // 发展路径：成本为正、达上限 null
  const biz = makeBiz(prof.id);
  assert.ok((expandCostOf(prof, biz, "scale") ?? 0) > 0);
  assert.ok((expandCostOf(prof, biz, "online") ?? 0) > 0);
  assert.equal(expandCostOf(prof, { ...biz, scale: 5 }, "scale"), null);
  assert.equal(expandCostOf(prof, { ...biz, online: true }, "online"), null);
  // 旧档兼容
  assert.equal(normalizeBusiness(undefined), null);
  assert.equal(normalizeEmployment(null), null);
  assert.equal(normalizeBusiness({ professionId: "nope" }), null);
});

test("经济模拟器 30/90 天：兼职覆盖吃饭账单、全职结余为正、创业期望与亏损", () => {
  for (const days of [30, 90]) {
    const part = simulateEconomy(days, "parttime");
    assert.equal(part.overdue, false, `兼职 ${days} 天不逾期`);
    assert.ok(part.endMoney >= part.startMoney, `兼职 ${days} 天覆盖吃饭+账单`);
    const full = simulateEconomy(days, "fulltime");
    assert.equal(full.overdue, false);
    assert.ok(full.avgDailyNet > 0, `全职 ${days} 天结余为正`);
    assert.ok(full.endMoney > part.endMoney);
  }
  const biz30 = simulateEconomy(30, "business");
  const biz90 = simulateEconomy(90, "business");
  assert.ok(biz90.lossDays > 0 && biz90.lossDays < 45, `创业 90 天亏损天数 ${biz90.lossDays}`);
  assert.ok(biz90.endMoney > biz30.endMoney, "创业长期期望向上");
  assert.ok(biz90.avgDailyNet > 0, "创业 90 天摊薄启动金后期望为正");
});

test("未成年限制与排班口径（纯函数层）", () => {
  // 创业 age 条件（16–17 兼职时长减半在 actions 层，工资比例同口径）
  const stall = professionOf("cooking_01")!;
  assert.equal(businessProjectOf(stall, { ...baseCtx, age: 15 }).eligible, false);
  assert.equal(businessProjectOf(stall, { ...baseCtx, age: 18 }).eligible, true);
  const prof = professionOf("retail_01")!;
  const adultPart = shiftWage({ prof, skillLevel: 1, ratio: 0.55, seed: "s", day: 2 });
  const minorPart = shiftWage({ prof, skillLevel: 1, ratio: 0.55 * 0.5, seed: "s", day: 2 });
  assert.ok(Math.abs(minorPart - adultPart * 0.5) <= 1, "16–17 兼职工资减半");
  // 全职排班周一至周五（day0=周一）
  assert.equal(isWorkDay(0), true);
  assert.equal(isWorkDay(4), true);
  assert.equal(isWorkDay(5), false);
  assert.equal(isWorkDay(6), false);
});

test("NPC 职业派生：成年有职业称号、未成年/学生为 null、确定性", () => {
  const a = npcProfessionOf("seed", "npc_x", "oldtown", 32, "居民");
  assert.ok(a);
  assert.ok(professionOf(a!.professionId));
  assert.equal(a!.skillTitle, skillTitleOf(a!.skillId, a!.skillLevel));
  assert.deepEqual(a, npcProfessionOf("seed", "npc_x", "oldtown", 32, "居民"));
  assert.equal(npcProfessionOf("seed", "npc_kid", "oldtown", 12, "小学生"), null);
  assert.equal(npcProfessionOf("seed", "npc_stu", "university", 20, "大学生"), null);
});
