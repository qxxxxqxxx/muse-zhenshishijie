import assert from "node:assert/strict";
import test from "node:test";
import {
  PLACE_NODE_BY_ID,
  nodeOfScene,
  placeChildren,
  resolveSceneAlias,
} from "../src/content/places.ts";
import { INTERIOR_TEMPLATE, MAP_ASSET_MANIFEST, mapAssetKeysForNode } from "../src/content/mapAssets.ts";

test("Wave44 小建筑单场景：超市/酒店/图书馆单场景，旧子场景走别名", () => {
  const sm = Object.values(PLACE_NODE_BY_ID).find((n) => n.name === "拾光生鲜超市·听澜店")!;
  assert.equal(placeChildren(sm.id).length, 0);
  assert.equal(sm.sceneId, "scene_binjiang_tinglan_supermarket");
  // 旧存档兼容：生鲜区旧 id 别名到超市本体
  assert.equal(resolveSceneAlias("scene_binjiang_tinglan_supermarket_fresh"), "scene_binjiang_tinglan_supermarket");
  assert.ok(nodeOfScene(resolveSceneAlias("scene_binjiang_tinglan_supermarket_fresh")));
  for (const n of Object.values(PLACE_NODE_BY_ID)) {
    if (n.level === 2 && ["supermarket", "hotel", "library"].includes(n.type)) {
      assert.ok(n.sceneId, `${n.name} 应有主场景`);
      assert.equal(placeChildren(n.id).length, 0);
    }
  }
});

test("Wave44 大建筑层级：医院/学校/小区/写字楼可下钻，商场/政务单场景", () => {
  for (const t of ["hospital", "school"]) {
    const n = Object.values(PLACE_NODE_BY_ID).find((x) => x.level === 2 && x.type === t)!;
    assert.equal(placeChildren(n.id).length, 2, `${t} 应为两场景`);
  }
  // 写字楼：大堂 + 逐层公司
  const ob = Object.values(PLACE_NODE_BY_ID).find((x) => x.level === 2 && x.type === "office_building")!;
  const obKids = placeChildren(ob.id);
  assert.ok(obKids.length >= 5, "写字楼应大堂+逐层公司");
  assert.equal(obKids.filter((k) => k.type === "office_lobby").length, 1);
  const compound = Object.values(PLACE_NODE_BY_ID).find((x) => x.level === 2 && x.type === "compound")!;
  assert.ok(placeChildren(compound.id).length >= 5, "小区应保留门口/楼栋/底商");
  for (const t of ["mall", "gov"]) {
    const n = Object.values(PLACE_NODE_BY_ID).find((x) => x.level === 2 && x.type === t)!;
    assert.equal(placeChildren(n.id).length, 0, `${t} 应单场景`);
    assert.ok(n.sceneId, `${t} 应有主场景`);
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
