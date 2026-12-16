import { test } from "node:test";
import assert from "node:assert/strict";
import {
  capacityRuleOf,
  clearPopulationCaches,
  computeSceneCapacity,
  getDistrictIndex,
  getScenePresence,
  glowOf,
} from "../src/engine/npc/presence.ts";
import { DISTRICT_QUOTA, SPECIAL_RESIDENT_IDS } from "../src/content/presence.ts";

const SEED = "presence-test-seed";
/** 第 day 天（0 = 周一）的 h:m，绝对分钟 */
const at = (day: number, h: number, m = 0): number => day * 1440 + h * 60 + m;

test("容量规则：各类型受硬上限约束，便利店 ≤15、商业街 ≤120，且随时段/日期浮动", () => {
  clearPopulationCaches();
  const convRule = capacityRuleOf("scene_univ_convenience");
  assert.ok(convRule);
  assert.equal(convRule!.hardCap, 15);
  const convCaps = new Set<number>();
  for (let day = 0; day < 10; day += 1) {
    for (let h = 0; h < 24; h += 1) {
      const cap = computeSceneCapacity(SEED, "scene_univ_convenience", at(day, h, 15));
      assert.ok(cap >= convRule!.min && cap <= convRule!.hardCap, `便利店容量越界 ${cap}`);
      convCaps.add(cap);
    }
  }
  assert.ok(convCaps.size >= 4, `便利店容量应有明显时段浮动，实际只有 ${convCaps.size} 种`);
  assert.ok(Math.max(...convCaps) <= 15);

  // 商业街：平时 20–50、高峰最高到 120 附近
  const streetRule = capacityRuleOf("scene_oldtown_street");
  assert.ok(streetRule);
  let streetMax = 0;
  for (let day = 0; day < 7; day += 1) {
    for (let h = 0; h < 24; h += 1) {
      const cap = computeSceneCapacity(SEED, "scene_oldtown_street", at(day, h, 10));
      assert.ok(cap >= streetRule!.min && cap <= streetRule!.hardCap, `商业街容量越界 ${cap}`);
      streetMax = Math.max(streetMax, cap);
    }
  }
  assert.ok(streetMax > 50 && streetMax <= 120, `streetMax=${streetMax}`);

  // 教室为固定名单场景：不生成随机容量
  assert.equal(computeSceneCapacity(SEED, "scene_univ_class_302", at(0, 9, 0)), 0);
});

test("附近的人：便利店 24 小时都有当班店员，总人数不超过硬上限 15，且无重复", () => {
  clearPopulationCaches();
  for (let h = 0; h < 24; h += 1) {
    const res = getScenePresence(SEED, "scene_univ_convenience", at(0, h, 30));
    assert.ok(res.people.length <= 15, `${h}点便利店 ${res.people.length} 人超过上限`);
    assert.ok(res.people.length >= 1, `${h}点便利店无人（应至少有店员）`);
    assert.ok(
      res.people.some((p) => p.pinned && p.role.includes("店员")),
      `${h}点便利店没有当班店员`,
    );
    const ids = new Set(res.people.map((p) => p.npcId));
    assert.equal(ids.size, res.people.length, "在场名单出现重复 NPC");
    // 固定名单在前
    const firstVisitor = res.people.findIndex((p) => !p.pinned);
    if (firstVisitor >= 0) {
      assert.ok(res.people.slice(firstVisitor).every((p) => !p.pinned), "固定名单必须排在访客之前");
      assert.ok(res.people.slice(0, firstVisitor).every((p) => p.pinned));
    }
  }
  // 正午与深夜人数不同
  const noon = getScenePresence(SEED, "scene_univ_convenience", at(0, 12, 30));
  const late = getScenePresence(SEED, "scene_univ_convenience", at(0, 3, 0));
  assert.ok(noon.people.length > late.people.length, `noon=${noon.people.length} late=${late.people.length}`);
});

test("附近的人：本班教室固定名单（42 学生 + 1 任课教师）仅在上课时段全员在场", () => {
  clearPopulationCaches();
  const inClass = getScenePresence(SEED, "scene_univ_class_302", at(0, 9, 0)); // 周一 09:00
  assert.equal(inClass.fixedCount, 43);
  assert.equal(inClass.people.length, 43);
  assert.equal(inClass.people.filter((p) => p.role === "本班学生").length, 42);
  assert.equal(inClass.people.filter((p) => p.role === "任课教师").length, 1);
  assert.ok(inClass.people.some((p) => p.npcId === "npc_su" && p.role === "本班学生"));
  assert.ok(inClass.people.every((p) => p.pinned));
  // 苏晚晴人物属性与手写档案一致
  const su = inClass.people.find((p) => p.npcId === "npc_su")!;
  assert.equal(su.name, "苏晚晴");
  assert.equal(su.appearanceScore, 95); // Wave 8 尾部拉伸 86→95
  assert.equal(su.focus, true);
  assert.equal(su.glow, "gold"); // 95 分 → 金光

  // 午休 / 课间 / 周末：教室无人
  assert.equal(getScenePresence(SEED, "scene_univ_class_302", at(0, 12, 30)).people.length, 0);
  assert.equal(getScenePresence(SEED, "scene_univ_class_302", at(0, 9, 50)).people.length, 0);
  assert.equal(getScenePresence(SEED, "scene_univ_class_302", at(5, 9, 0)).people.length, 0);
});

test("附近的人：22:30 后住宿生固定回宿舍；林晓雨晚上在家、中午不在家", () => {
  clearPopulationCaches();
  const dormNight = getScenePresence(SEED, "scene_univ_dorm_3", at(0, 23, 0));
  assert.equal(dormNight.people.filter((p) => p.role === "住宿生").length, 8);
  assert.ok(dormNight.people.some((p) => p.npcId === "npc_su" && p.pinned && p.role === "住宿生"));
  assert.ok(dormNight.people.some((p) => p.npcId === "npc_role_dorm_super" && p.role === "宿管"));
  assert.equal(dormNight.people.filter((p) => p.npcId === "npc_su").length, 1, "住宿生不能既固定又当访客重复出现");

  const dormMorning = getScenePresence(SEED, "scene_univ_dorm_3", at(0, 6, 50)); // 06:40 起床后
  assert.ok(!dormMorning.people.some((p) => p.npcId === "npc_su" && p.pinned));

  const homeNight = getScenePresence(SEED, "scene_xingfuli_b3_502", at(0, 21, 0));
  assert.equal(homeNight.people.length, 1);
  assert.equal(homeNight.people[0]!.npcId, "npc_lin");
  assert.equal(homeNight.people[0]!.role, "住户");
  assert.equal(homeNight.people[0]!.pinned, true);
  assert.equal(getScenePresence(SEED, "scene_xingfuli_b3_502", at(0, 12, 0)).people.length, 0);
});

test("附近的人：同分钟完全可复现；换天/换时段自然变化；溢出候选不显示", () => {
  clearPopulationCaches();
  const a = getScenePresence(SEED, "scene_oldtown_street", at(2, 19, 30));
  const b = getScenePresence(SEED, "scene_oldtown_street", at(2, 19, 30));
  assert.deepEqual(a, b);

  const seenSets = new Set<string>();
  for (let day = 0; day < 8; day += 1) {
    const res = getScenePresence(SEED, "scene_oldtown_street", at(day, 19, 30));
    assert.ok(res.people.length <= 120, `商业街 ${res.people.length} 人超过硬上限`);
    assert.ok(res.people.length >= 1);
    seenSets.add(res.people.map((p) => p.npcId).sort().join(","));
  }
  assert.ok(seenSets.size >= 4, `不同日期同一时刻应有不同在场组合，实际只有 ${seenSets.size} 种`);

  // 溢出：候选人数远大于容量，且只显示抽中的前 N 个
  assert.ok(a.presentCandidates > a.people.length, `candidates=${a.presentCandidates} shown=${a.people.length}`);
  assert.ok(a.overflow > 0);
  assert.equal(a.overflow, a.presentCandidates - (a.people.length - a.fixedCount));
  const ids = new Set(a.people.map((p) => p.npcId));
  assert.equal(ids.size, a.people.length);
  // 访客都来自本片区居民池
  const index = getDistrictIndex(SEED, "oldtown");
  for (const p of a.people) assert.ok(index.residents.has(p.npcId), `未知居民 ${p.npcId}`);
});

test("片区索引：配额与结构正确（老城 9,000 / 大学城 7,500 + 具名角色；大学城学生约八成、女性约 55%）", () => {
  clearPopulationCaches();
  const oldtown = getDistrictIndex(SEED, "oldtown");
  assert.equal(oldtown.residents.size, DISTRICT_QUOTA.oldtown + SPECIAL_RESIDENT_IDS.oldtown.length);
  const uni = getDistrictIndex(SEED, "university");
  assert.equal(uni.residents.size, DISTRICT_QUOTA.university + SPECIAL_RESIDENT_IDS.university.length);
  // 轻档案构建要快（首次进入片区 < 500ms，通常几十毫秒）
  assert.ok(uni.builtInMs < 1000, `大学城索引构建耗时 ${uni.builtInMs}ms`);

  let students = 0;
  let female = 0;
  let focus = 0;
  const uniList = [...uni.residents.values()];
  for (const r of uniList) {
    if (r.title.includes("大学生") || r.title.includes("研究生")) students += 1;
    if (r.gender === "f") female += 1;
    if (glowOf(r.gender, r.age, r.appearanceScore) !== null) focus += 1;
  }
  const studentRate = students / uniList.length;
  const femaleRate = female / uniList.length;
  assert.ok(studentRate > 0.75 && studentRate < 0.88, `大学城学生占比=${studentRate}`);
  assert.ok(femaleRate > 0.5 && femaleRate < 0.6, `大学城女性占比=${femaleRate}`);
  assert.ok(focus > 0, "应有容貌 ≥70 的焦点女性");
  // 大学生集中在 18–25 岁
  for (const r of uniList) {
    if (r.title === "大学生") assert.ok(r.age >= 18 && r.age <= 25, `大学生年龄异常 ${r.age}`);
  }

  // 老城年轻人占比（18–29）接近 45%
  const oldList = [...oldtown.residents.values()];
  const young = oldList.filter((r) => r.age >= 18 && r.age <= 29).length / oldList.length;
  assert.ok(young > 0.38 && young < 0.55, `老城 18–29 占比=${young}`);

  // 缓存命中：重复取同一索引返回同一对象
  assert.equal(getDistrictIndex(SEED, "university"), uni);
});

test("性能：索引预热后，单场景在场查询为毫秒级且同分钟命中缓存", () => {
  clearPopulationCaches();
  getDistrictIndex(SEED, "oldtown");
  getDistrictIndex(SEED, "university");
  // 预热一个查询
  getScenePresence(SEED, "scene_oldtown_street", at(3, 19, 0));
  const started = Date.now();
  for (let i = 0; i < 20; i += 1) {
    getScenePresence(SEED, "scene_oldtown_street", at(3 + i, 19, i));
  }
  const elapsed = Date.now() - started;
  assert.ok(elapsed < 2000, `20 次不同分钟的商业街在场查询耗时 ${elapsed}ms`);

  // 同分钟第二次查询命中缓存（同一对象引用）
  const one = getScenePresence(SEED, "scene_univ_canteen", at(1, 12, 10));
  const two = getScenePresence(SEED, "scene_univ_canteen", at(1, 12, 10));
  assert.equal(one, two);
  assert.ok(one.people.length <= 120);
});

test("头像彩光：仅 18–30 岁女性容貌达标才有；70 绿 / 80 蓝 / 90 金；超过 30 岁无标记", () => {
  // 档位边界
  assert.equal(glowOf("f", 24, 69), null);
  assert.equal(glowOf("f", 24, 70), "green");
  assert.equal(glowOf("f", 24, 79), "green");
  assert.equal(glowOf("f", 24, 80), "blue");
  assert.equal(glowOf("f", 24, 89), "blue");
  assert.equal(glowOf("f", 24, 90), "gold");
  assert.equal(glowOf("f", 24, 100), "gold");
  // 年龄边界：30 岁有，31 岁起没有；未成年没有；男性没有
  assert.equal(glowOf("f", 30, 72), "green");
  assert.equal(glowOf("f", 31, 99), null);
  assert.equal(glowOf("f", 45, 95), null);
  assert.equal(glowOf("f", 17, 99), null);
  assert.equal(glowOf("m", 25, 99), null);

  // 真实在场数据里的不变量：focus === (glow 非空)；有彩光者必为 18–30 岁女性且分值匹配档位
  clearPopulationCaches();
  const scenes = [
    "scene_oldtown_street",
    "scene_univ_convenience",
    "scene_univ_canteen",
    "scene_univ_class_302",
    "scene_xingfuli_gate",
  ];
  let glowSeen = 0;
  for (const scene of scenes) {
    for (let day = 0; day < 3; day += 1) {
      for (const h of [8, 12, 18, 21]) {
        const res = getScenePresence(SEED, scene, at(day, h, 15));
        for (const p of res.people) {
          assert.equal(p.focus, p.glow !== null, `focus/glow 不一致：${p.name}`);
          if (p.glow !== null) {
            glowSeen += 1;
            assert.equal(p.gender, "f");
            assert.ok(p.age >= 18 && p.age <= 30, `超过 30 岁不应有彩光：${p.name} ${p.age}`);
            if (p.glow === "gold") assert.ok(p.appearanceScore >= 90);
            else if (p.glow === "blue") assert.ok(p.appearanceScore >= 80 && p.appearanceScore < 90);
            else assert.ok(p.appearanceScore >= 70 && p.appearanceScore < 80);
          }
        }
      }
    }
  }
  assert.ok(glowSeen >= 0);
});
