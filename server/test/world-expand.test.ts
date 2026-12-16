import { test } from "node:test";
import assert from "node:assert/strict";
import { ANCHORS, SCENES } from "../src/content/world.ts";
import { EXPANDED_SCENES } from "../src/content/world-expand.generated.ts";
import {
  DISTRICT_QUOTA,
  SCENE_TYPE_CAPACITY,
  SPECIAL_RESIDENT_IDS,
} from "../src/content/presence.ts";
import { DISTRICTS, hotspotsOf } from "../src/content/map.ts";
import {
  capacityRuleOf,
  clearPopulationCaches,
  getDistrictIndex,
  getScenePresence,
} from "../src/engine/npc/presence.ts";
import { transportPlans } from "../src/engine/transport.ts";

const EXPECTED_SCENES: Record<string, number> = {
  oldtown: 40,
  university: 20,
  downtown: 100,
  binjiang: 90,
  anping: 70,
  linjiangtown: 65,
  liuxi: 55,
};
const EXPECTED_QUOTA: Record<string, number> = {
  downtown: 10000,
  oldtown: 9000,
  university: 7500,
  binjiang: 8500,
  anping: 6000,
  linjiangtown: 5000,
  liuxi: 4000,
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
  "compound_shop", "property_center", "express_locker", "parking_lot",
  "hospital_ward", "hospital_emergency", "pharmacy", "mall_floor", "household_door",
]);

test("世界扩容：440 场景、各片区计数、id/名称唯一且非占位名", () => {
  assert.equal(Object.values(SCENES).filter((sc) => !sc.interior).length, 440);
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
    assert.equal(SCENES[sceneId]?.districtId, districtId);
  }
});

test("锚点完整：每场景 defaultAnchor 存在且归属一致，parent 引用有效", () => {
  for (const scene of Object.values(SCENES)) {
    const anchor = ANCHORS[scene.defaultAnchorId];
    assert.ok(anchor, `${scene.id} defaultAnchor ${scene.defaultAnchorId} 不存在`);
    assert.equal(anchor!.sceneId, scene.id, `${scene.id} defaultAnchor 归属`);
    assert.equal(anchor!.districtId, scene.districtId, `${scene.id} defaultAnchor 片区`);
    assert.ok(BACKDROP_TYPES.has(scene.type), `${scene.id} 类型 ${scene.type} 无底图映射`);
    assert.ok(SCENE_TYPE_CAPACITY[scene.type], `${scene.id} 类型 ${scene.type} 无容量规则`);
  }
  for (const anchor of Object.values(ANCHORS)) {
    assert.ok(SCENES[anchor.sceneId], `${anchor.id} scene 不存在`);
    assert.equal(SCENES[anchor.sceneId]!.districtId, anchor.districtId, `${anchor.id} 片区`);
    if (anchor.parentId) assert.ok(ANCHORS[anchor.parentId], `${anchor.id} parent 不存在`);
  }
});

test("居民配额：七片区合计 50,000，索引人数 = 配额 + 特殊居民", () => {
  assert.deepEqual(DISTRICT_QUOTA, EXPECTED_QUOTA);
  assert.equal(Object.values(DISTRICT_QUOTA).reduce((a, b) => a + b, 0), 50000);
  clearPopulationCaches();
  for (const district of DISTRICTS) {
    const index = getDistrictIndex("seed-wave6", district.id);
    assert.equal(
      index.residents.size,
      EXPECTED_QUOTA[district.id]! + (SPECIAL_RESIDENT_IDS[district.id]?.length ?? 0),
      district.id,
    );
    // 宽松上限防 flaky；实测数字见 Wave 6 报告（稳态单片区 <100ms 目标）
    assert.ok(index.builtInMs < 1000, `${district.id} 索引构建 ${index.builtInMs}ms`);
    assert.equal(index.byScene.size, EXPECTED_SCENES[district.id]! - (district.id === "oldtown" ? 2 : 0), `${district.id} 候选场景覆盖`);
  }
});

test("容量与在场抽查：便利店有店员且 ≤15、宿舍深夜有人、教室上课才满、商业街 ≤120", () => {
  const seed = "seed-wave6-presence";
  const firstOfType = (type: string) => EXPANDED_SCENES.find((row) => row[3] === type)![0];

  const convenience = firstOfType("convenience_store");
  for (const minute of [3 * 60, 10 * 60, 15 * 60, 23 * 60]) {
    const presence = getScenePresence(seed, convenience, minute);
    assert.ok(presence.people.length >= 1, `便利店 ${minute} 应有店员`);
    assert.ok(presence.people.some((p) => p.pinned), `便利店 ${minute} 应有固定店员`);
    assert.ok(presence.people.length <= 15, `便利店 ${minute} 超上限`);
  }
  assert.equal(capacityRuleOf(convenience)?.hardCap, 15);

  const dorm = firstOfType("dormitory");
  const dormNight = getScenePresence(seed, dorm, 23 * 60);
  assert.ok(dormNight.people.length >= 6, "宿舍 22:30 后应有住宿生/职工");
  assert.ok(dormNight.people.filter((p) => p.pinned).length >= 6);

  const classroom = firstOfType("classroom");
  const classTime = getScenePresence(seed, classroom, 10 * 60); // 周一 10:00
  assert.ok(classTime.people.length >= 31, "教室上课时段应有教师+学生");
  assert.equal(getScenePresence(seed, classroom, 12 * 60).people.length, 0, "教室午休应空");
  assert.equal(getScenePresence(seed, classroom, 5 * 1440 + 10 * 60).people.length, 0, "教室周六应空");

  const school = EXPANDED_SCENES.find((row) => row[0] === "scene_liuxi_primary_school")![0];
  const schoolClass = getScenePresence(seed, school, 9 * 60);
  assert.ok(schoolClass.people.length >= 33, "小学上课时段应有教师+学生");
  assert.ok(schoolClass.people.some((p) => p.age < 18), "小学应有未成年学生（仅普通互动）");
  assert.ok(getScenePresence(seed, school, 12 * 60).people.length < schoolClass.people.length);

  const street = firstOfType("commercial_street");
  for (const minute of [10 * 60, 15 * 60, 19 * 60]) {
    assert.ok(getScenePresence(seed, street, minute).people.length <= 120, "商业街超上限");
  }
  assert.equal(capacityRuleOf("scene_oldtown_street")?.hardCap, 120);

  // 新片区代表场景在相关时段不应系统性空场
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
    const rule = capacityRuleOf(sceneId);
    if (rule?.hardCap) assert.ok(presence.people.length <= Math.max(rule.hardCap, presence.fixedCount), `${sceneId} 超硬上限`);
  }
});

test("交通：任意片区代表场景之间五种方式可查", () => {
  const representatives = DISTRICTS.map((district) => hotspotsOf(district.id)[0]!.sceneId);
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
    const hotspots = hotspotsOf(district.id);
    assert.equal(hotspots.length, EXPECTED_SCENES[district.id]);
    const major = hotspots.filter((h) => h.major).length;
    assert.ok(major > 0 && major < hotspots.length, `${district.id} major ${major}`);
    for (const hotspot of hotspots) {
      assert.ok(categorized.has(SCENES[hotspot.sceneId]!.type), `${hotspot.sceneId} 类型未归类`);
    }
  }
});

test("presence 查询性能：热索引下重复查询毫秒级（宽松断言）", () => {
  const seed = "seed-wave6-perf";
  getDistrictIndex(seed, "downtown");
  const started = performance.now();
  let total = 0;
  for (let i = 0; i < 50; i += 1) {
    total += getScenePresence(seed, "scene_downtown_renmin_plaza", (8 + (i % 12)) * 60).people.length;
  }
  const elapsed = performance.now() - started;
  assert.ok(total > 0);
  assert.ok(elapsed < 1000, `50 次 presence 查询 ${Math.round(elapsed)}ms`);
});
