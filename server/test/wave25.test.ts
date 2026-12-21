import assert from "node:assert/strict";
import test from "node:test";
import {
  MERGED_PLACE_COUNT,
  PLACE_NODE_BY_ID,
  breadcrumbOf,
  nodeOfScene,
  placeChildren,
} from "../src/content/places.ts";
import { INTERIOR_TEMPLATE, MAP_ASSET_MANIFEST, mapAssetKeysForNode } from "../src/content/mapAssets.ts";

test("Wave25 小建筑合并：超市/酒店/图书馆单场景，子场景 id 保留", () => {
  assert.equal(MERGED_PLACE_COUNT, 31);
  const sm = Object.values(PLACE_NODE_BY_ID).find((n) => n.name === "拾光生鲜超市·听澜店")!;
  assert.equal(placeChildren(sm.id).length, 0);
  assert.equal(sm.sceneId, "scene_binjiang_tinglan_supermarket");
  // 旧存档兼容：子场景仍可定位、面包屑完整
  const fresh = nodeOfScene("scene_binjiang_tinglan_supermarket_fresh");
  assert.ok(fresh);
  assert.equal(breadcrumbOf(fresh!.id).at(-2)?.id, sm.id);
  for (const n of Object.values(PLACE_NODE_BY_ID)) {
    if (n.level === 2 && ["supermarket", "hotel", "library"].includes(n.type)) {
      assert.ok(n.sceneId, `${n.name} 应有主场景`);
      assert.equal(placeChildren(n.id).length, 0);
    }
  }
});

test("Wave25 大建筑保留层级：医院/商场/学校/小区仍可下钻", () => {
  for (const t of ["hospital", "mall", "school", "compound", "office_building", "gov"]) {
    const n = Object.values(PLACE_NODE_BY_ID).find((x) => x.level === 2 && x.type === t)!;
    assert.ok(placeChildren(n.id).length >= 3, `${t} 应保留子场景`);
  }
});

test("Wave25 背景纠正：内视模板覆盖且清单齐全", () => {
  const sm = Object.values(PLACE_NODE_BY_ID).find((n) => n.name === "拾光生鲜超市·听澜店")!;
  assert.deepEqual(mapAssetKeysForNode(sm), ["interior_map_supermarket"]);
  for (const key of Object.values(INTERIOR_TEMPLATE)) {
    assert.ok(MAP_ASSET_MANIFEST[key], `${key} 应在清单`);
  }
  assert.equal(Object.keys(INTERIOR_TEMPLATE).length >= 12, true);
});
