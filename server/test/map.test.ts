import { test } from "node:test";
import assert from "node:assert/strict";
import { DISTRICTS, DISTRICT_HOTSPOTS } from "../src/content/map.ts";
import { SCENES } from "../src/content/world.ts";

// Wave49：getCityMap/getDistrictMap 旧接口与 CityMap/DistrictMap 组件已删，
// map.ts 只剩片区中心 + 热点坐标供 walkMinutes；本测试守数据完整性。

test("片区中心：7 片区坐标在 0–1、id 集合固定", () => {
  assert.equal(DISTRICTS.length, 7);
  for (const d of DISTRICTS) {
    assert.ok(d.x >= 0 && d.x <= 1, `${d.id} x`);
    assert.ok(d.y >= 0 && d.y <= 1, `${d.id} y`);
  }
  assert.deepEqual(
    DISTRICTS.map((d) => d.id).sort(),
    ["anping", "binjiang", "downtown", "linjiangtown", "liuxi", "oldtown", "university"],
  );
  const byId = Object.fromEntries(DISTRICTS.map((d) => [d.id, d]));
  assert.deepEqual([byId.university!.x, byId.university!.y], [0.2, 0.22]);
  assert.deepEqual([byId.oldtown!.x, byId.oldtown!.y], [0.17, 0.52]);
  assert.deepEqual([byId.downtown!.x, byId.downtown!.y], [0.5, 0.5]);
});

test("片区热点：418 场景全覆盖、id 存在于 world、坐标 0–1、片区归属一致、主要热点标记", () => {
  const all = Object.entries(DISTRICT_HOTSPOTS).flatMap(([districtId, hs]) =>
    hs.map((h) => ({ districtId, ...h })),
  );
  assert.equal(all.length, 418);
  assert.equal(all.length, Object.values(SCENES).filter((sc) => !sc.interior).length);
  const seen = new Set<string>();
  for (const h of all) {
    const scene = SCENES[h.sceneId];
    assert.ok(scene, `热点场景不存在 ${h.sceneId}`);
    assert.equal(scene!.districtId, h.districtId, `${h.sceneId} 片区归属`);
    assert.ok(h.x >= 0 && h.x <= 1 && h.y >= 0 && h.y <= 1, `${h.sceneId} 坐标`);
    assert.equal(typeof h.major, "boolean", `${h.sceneId} major`);
    assert.ok(!seen.has(h.sceneId), `${h.sceneId} 重复热点`);
    seen.add(h.sceneId);
  }
  const conv = DISTRICT_HOTSPOTS.university!.find((h) => h.sceneId === "scene_univ_convenience")!;
  assert.deepEqual([conv.x, conv.y], [0.76, 0.32]);
  const rental = DISTRICT_HOTSPOTS.oldtown!.find((h) => h.sceneId === "scene_oldtown_rental")!;
  assert.deepEqual([rental.x, rental.y], [0.34, 0.7]);
});

test("场景计数：七片区 38/11/97/88/68/63/53（Wave44 瘦身后），热点数与场景数一致", () => {
  const expected: Record<string, number> = {
    oldtown: 38, university: 11, downtown: 97, binjiang: 88,
    anping: 68, linjiangtown: 63, liuxi: 53,
  };
  for (const d of DISTRICTS) {
    const sceneCount = Object.values(SCENES).filter(
      (sc) => sc.districtId === d.id && !sc.interior,
    ).length;
    assert.equal(sceneCount, expected[d.id], d.id);
    const hotspots = DISTRICT_HOTSPOTS[d.id] ?? [];
    assert.equal(hotspots.length, expected[d.id], `${d.id} hotspots`);
    assert.ok(hotspots.some((h) => h.major), `${d.id} 应有主要热点`);
    assert.ok(hotspots.filter((h) => h.major).length < expected[d.id]!, `${d.id} 主要热点应少于全部`);
  }
});
