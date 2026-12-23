import { test } from "node:test";
import assert from "node:assert/strict";
import { ANCHORS, SCENES } from "../src/content/world.ts";
import { EXPANDED_SCENES } from "../src/content/world-expand.generated.ts";
import { DISTRICTS, DISTRICT_HOTSPOTS } from "../src/content/map.ts";
import { getScenePresence } from "../src/engine/npc/presence.ts";
import { NPC_ROSTER, rosterOfDistrict } from "../src/content/npc-roster.ts";
import { transportPlans } from "../src/engine/transport.ts";

const EXPECTED_SCENES: Record<string, number> = {
  oldtown: 38,
  university: 11,
  downtown: 97,
  binjiang: 88,
  anping: 68,
  linjiangtown: 63,
  liuxi: 53,
};
// Wave45 固定名单片区分工（废除 5 万配额投放）
const EXPECTED_QUOTA: Record<string, number> = {
  downtown: 1350,
  oldtown: 650,
  university: 350,
  binjiang: 1300,
  anping: 975,
  linjiangtown: 825,
  liuxi: 550,
};
// client/src/backdrops.ts TYPE_BACKDROPS 覆盖的类型（新增类型须同步两处）
const BACKDROP_TYPES = new Set([
  "commercial_street", "alley", "residential_gate", "residential_building",
  "residence_interior", "residential_corner", "campus_gate", "campus_path",
  "dormitory", "canteen", "classroom", "convenience_store", "office", "library",
  "cafe", "milk_tea", "restaurant", "hospital", "gov", "bank", "mall",
  "supermarket", "park", "plaza", "stadium", "bus_stop", "internet_cafe",
  "billiards", "bar", "factory", "logistics", "rural", "village_gate",
  "school_gate", "primary_school", "middle_school", "high_school",
  "vocational_school", "university_gate", "office_lobby", "hotel",
  "compound_shop", "hospital_ward", "pharmacy", "factory_zone", "logistics_zone",
]);

test("世界扩容：418 非内部场景（Wave44 瘦身后）、各片区计数、id/名称唯一且非占位名", () => {
  assert.equal(Object.values(SCENES).filter((sc) => !sc.interior).length, 418);
  assert.equal(EXPANDED_SCENES.length, 426);
  const counts: Record<string, number> = {};
  const names = new Set<string>();
  for (const scene of Object.values(SCENES).filter((sc) => !sc.interior)) {
    counts[scene.districtId] = (counts[scene.districtId] ?? 0) + 1;
    assert.ok(!names.has(scene.name), `场景名重复 ${scene.name}`);
    names.add(scene.name);
    assert.ok(!/^场景\d+$/.test(scene.name), `占位名 ${scene.name}`);
    assert.ok(scene.name.length >= 3, `场景名过短 ${scene.name}`);
  }
  assert.deepEqual(counts, EXPECTED_SCENES);
  const generatedIds = new Set<string>();
  for (const [sceneId, , districtId] of EXPANDED_SCENES) {
    assert.ok(sceneId.startsWith(`scene_${districtId}_`), `${sceneId} id 前缀`);
    assert.ok(!generatedIds.has(sceneId), `${sceneId} 重复`);
    generatedIds.add(sceneId);
    // Wave44 被删基线场景不在 SCENES 中（走别名迁移），保留场景片区一致
    if (SCENES[sceneId]) assert.equal(SCENES[sceneId]?.districtId, districtId);
  }
});

test("锚点完整：每场景 defaultAnchor 存在且归属一致，parent 引用有效", () => {
  for (const scene of Object.values(SCENES)) {
    const anchor = ANCHORS[scene.defaultAnchorId];
    assert.ok(anchor, `${scene.id} defaultAnchor ${scene.defaultAnchorId} 不存在`);
    assert.equal(anchor!.sceneId, scene.id, `${scene.id} defaultAnchor 归属`);
    assert.equal(anchor!.districtId, scene.districtId, `${scene.id} defaultAnchor 片区`);
    assert.ok(BACKDROP_TYPES.has(scene.type), `${scene.id} 类型 ${scene.type} 无底图映射`);
  }
  for (const anchor of Object.values(ANCHORS)) {
    assert.ok(SCENES[anchor.sceneId], `${anchor.id} scene 不存在`);
    assert.equal(SCENES[anchor.sceneId]!.districtId, anchor.districtId, `${anchor.id} 片区`);
    if (anchor.parentId) assert.ok(ANCHORS[anchor.parentId], `${anchor.id} parent 不存在`);
  }
});

test("固定名单：七片区合计 6,000 人（Wave45，废除5万配额）", () => {
  assert.equal(NPC_ROSTER.length, 6000);
  assert.equal(Object.values(EXPECTED_QUOTA).reduce((a, b) => a + b, 0), 6000);
  for (const district of DISTRICTS) {
    assert.equal(rosterOfDistrict(district.id).length, EXPECTED_QUOTA[district.id], district.id);
  }
});

test("在场抽查（Wave45查轨迹表）：便利店有店员、宿舍深夜有人、教室上课有人周末空、小学有师生", () => {
  const seed = "seed-wave45-presence";
  const firstOfType = (type: string) => Object.values(SCENES).find((sc) => sc.type === type && !sc.interior)!.id;

  const convenience = firstOfType("convenience_store");
  for (const minute of [3 * 60, 10 * 60, 15 * 60, 23 * 60]) {
    const presence = getScenePresence(seed, convenience, minute);
    assert.ok(presence.people.length >= 1, `便利店 ${minute} 应有店员`);
    assert.ok(presence.people.some((p) => p.pinned), `便利店 ${minute} 应有当班店员`);
    assert.equal(presence.capacity, presence.people.length, "容量概念废除=实际人数");
  }

  const dorm = firstOfType("dormitory");
  const dormNight = getScenePresence(seed, dorm, 23 * 60);
  assert.ok(dormNight.people.length >= 4, "宿舍深夜应有住宿生");

  const classroom = firstOfType("classroom");
  const classTime = getScenePresence(seed, classroom, 10 * 60); // 周一 10:00
  assert.ok(classTime.people.length >= 31, "教室上课时段应有教师+学生");
  assert.ok(getScenePresence(seed, classroom, 12 * 60).people.length < classTime.people.length / 3, "教室午休明显减少");
  assert.equal(getScenePresence(seed, classroom, 5 * 1440 + 10 * 60).people.length, 0, "教室周六应空");

  const school = EXPANDED_SCENES.find((row) => row[0] === "scene_liuxi_primary_school")![0];
  const schoolClass = getScenePresence(seed, school, 9 * 60);
  assert.ok(schoolClass.people.length >= 33, "小学上课时段应有教师+学生");
  assert.ok(schoolClass.people.some((p) => p.age < 18), "小学应有未成年学生（仅普通互动）");

  const street = firstOfType("commercial_street");
  assert.ok(getScenePresence(seed, street, 19 * 60).people.length >= 1, "商业街晚间有人");

  // 代表场景在相关时段不应系统性空场
  const representatives: Array<[string, number]> = [
    ["scene_downtown_renmin_plaza", 10 * 60],
    ["scene_downtown_central_mall", 15 * 60],
    ["scene_downtown_first_hospital", 10 * 60],
    ["scene_binjiang_yunhu_mall", 19 * 60],
    ["scene_anping_old_street", 15 * 60],
    ["scene_linjiangtown_logistics_park", 10 * 60],
    ["scene_liuxi_tea_garden", 10 * 60],
    ["scene_university_library", 15 * 60],
    ["scene_oldtown_station_south_plaza", 9 * 60],
  ];
  for (const [sceneId, minute] of representatives) {
    const presence = getScenePresence(seed, sceneId, minute);
    assert.ok(presence.people.length > 0, `${sceneId} 不应空场`);
  }
});

test("交通：任意片区代表场景之间五种方式可查", () => {
  const representatives = DISTRICTS.map((district) => DISTRICT_HOTSPOTS[district.id]![0]!.sceneId);
  for (const from of representatives) {
    for (const to of representatives) {
      if (from === to) continue;
      const result = transportPlans(from, to, {
        gameMinute: 10 * 60,
        money: 1000,
        ebikeBattery: 100,
        carFuel: 100,
      });
      assert.deepEqual(
        result.plans.map((plan) => plan.mode),
        ["walk", "bus", "ridehail", "ebike", "car"],
        `${from}->${to}`,
      );
      assert.ok(result.plans.every((plan) => plan.minutes > 0), `${from}->${to} 耗时`);
    }
  }
});

test("地图筛选覆盖：每片区有主要热点且少于全部，全部类型可被筛选归类", () => {
  const categorized = new Set([
    // 生活
    "residential_gate", "residential_building", "residence_interior", "residential_corner",
    "dormitory", "convenience_store", "supermarket", "canteen", "restaurant", "cafe",
    "milk_tea", "park", "rural", "village_gate", "alley", "campus_path",
    // 商业
    "commercial_street", "mall", "internet_cafe", "billiards", "bar", "hotel", "bank",
    "office", "office_lobby",
    // 公共
    "hospital", "gov", "library", "plaza", "stadium", "bus_stop", "school_gate",
    "primary_school", "middle_school", "high_school", "vocational_school",
    "university_gate", "campus_gate", "classroom", "factory", "logistics",
  ]);
  for (const district of DISTRICTS) {
    const hotspots = DISTRICT_HOTSPOTS[district.id]!;
    assert.equal(hotspots.length, EXPECTED_SCENES[district.id]);
    const major = hotspots.filter((h) => h.major).length;
    assert.ok(major > 0 && major < hotspots.length, `${district.id} major ${major}`);
    for (const hotspot of hotspots) {
      assert.ok(categorized.has(SCENES[hotspot.sceneId]!.type), `${hotspot.sceneId} 类型未归类`);
    }
  }
});

test("presence 查询性能：预索引下重复查询毫秒级（宽松断言）", () => {
  const seed = "seed-wave45-perf";
  const started = performance.now();
  let total = 0;
  for (let i = 0; i < 50; i += 1) {
    total += getScenePresence(seed, "scene_downtown_renmin_plaza", (8 + (i % 12)) * 60).people.length;
  }
  const elapsed = performance.now() - started;
  assert.ok(total > 0);
  assert.ok(elapsed < 1000, `50 次 presence 查询 ${Math.round(elapsed)}ms`);
});
