import { test } from "node:test";
import assert from "node:assert/strict";
import {
  DISTRICTS,
  DISTRICT_HOTSPOTS,
  MAP_LANDMARKS,
  MAP_TILE_COUNT,
  districtOf,
  hotspotsOf,
  sceneCountOf,
} from "../src/content/map.ts";
import { SCENES } from "../src/content/world.ts";

test("城市图：7 片区坐标在 0–1、九宫格 tile 不重复、仅老城/大学城开放", () => {
  assert.equal(DISTRICTS.length, 7);
  assert.equal(MAP_TILE_COUNT, 9);
  const tiles = new Set<number>();
  for (const d of DISTRICTS) {
    assert.ok(d.x >= 0 && d.x <= 1, `${d.id} x`);
    assert.ok(d.y >= 0 && d.y <= 1, `${d.id} y`);
    assert.ok(d.tile >= 1 && d.tile <= 9, `${d.id} tile`);
    assert.ok(!tiles.has(d.tile), `tile ${d.tile} 重复`);
    tiles.add(d.tile);
    assert.ok(d.color.startsWith("#"), `${d.id} color`);
  }
  assert.deepEqual(
    DISTRICTS.filter((d) => d.available).map((d) => d.id).sort(),
    ["oldtown", "university"],
  );
  // 方案坐标抽查
  assert.deepEqual([districtOf("university")!.x, districtOf("university")!.y], [0.2, 0.22]);
  assert.deepEqual([districtOf("oldtown")!.x, districtOf("oldtown")!.y], [0.17, 0.52]);
  assert.deepEqual([districtOf("downtown")!.x, districtOf("downtown")!.y], [0.5, 0.5]);
  for (const l of MAP_LANDMARKS) {
    assert.ok(l.x >= 0 && l.x <= 1 && l.y >= 0 && l.y <= 1, l.name);
  }
});

test("片区热点：14 场景全覆盖、id 存在于 world、坐标 0–1、片区归属一致", () => {
  const all = Object.entries(DISTRICT_HOTSPOTS).flatMap(([districtId, hs]) =>
    hs.map((h) => ({ districtId, ...h })),
  );
  assert.equal(all.length, 14);
  assert.equal(all.length, Object.keys(SCENES).length);
  const seen = new Set<string>();
  for (const h of all) {
    const scene = SCENES[h.sceneId];
    assert.ok(scene, `热点场景不存在 ${h.sceneId}`);
    assert.equal(scene!.districtId, h.districtId, `${h.sceneId} 片区归属`);
    assert.ok(h.x >= 0 && h.x <= 1 && h.y >= 0 && h.y <= 1, `${h.sceneId} 坐标`);
    assert.ok(!seen.has(h.sceneId), `${h.sceneId} 重复热点`);
    seen.add(h.sceneId);
  }
  // 方案热点坐标抽查
  const conv = hotspotsOf("university").find((h) => h.sceneId === "scene_univ_convenience")!;
  assert.deepEqual([conv.x, conv.y], [0.76, 0.32]);
  const rental = hotspotsOf("oldtown").find((h) => h.sceneId === "scene_oldtown_rental")!;
  assert.deepEqual([rental.x, rental.y], [0.34, 0.7]);
});

test("场景计数与未开放片区：老城 7/大学城 7，其余 0 且无热点", () => {
  assert.equal(sceneCountOf("oldtown"), 7);
  assert.equal(sceneCountOf("university"), 7);
  for (const d of DISTRICTS) {
    if (d.available) continue;
    assert.equal(sceneCountOf(d.id), 0, d.id);
    assert.deepEqual(hotspotsOf(d.id), [], d.id);
  }
  assert.equal(districtOf("不存在的片区"), undefined);
});
