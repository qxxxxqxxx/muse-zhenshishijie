/**
 * Wave 10 地图资产测试：键映射完整性 / 清单预算 / 提示词记录 / 回退逻辑。
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { PLACE_NODE_BY_ID } from "../src/content/places.ts";
import { DISTRICTS } from "../src/content/map.ts";
import {
  compoundTemplateOf, mapAssetKeyForNode, mapAssetKeysForNode, MAP_ASSET_MANIFEST,
} from "../src/content/mapAssets.ts";
import { MAP_ASSET_PROMPTS, MAP_STYLE_BIBLE, BUILDING_TEMPLATES } from "../src/content/mapPrompts.ts";

test("大世界九瓦片 + 总览 key", () => {
  const world = PLACE_NODE_BY_ID["place_world"]!;
  assert.deepEqual(mapAssetKeysForNode(world),
    Array.from({ length: 9 }, (_, i) => `map_tile_${i + 1}`));
  assert.equal(mapAssetKeyForNode(world), "map_overview");
});

test("七片区区图 key 与片区一一对应", () => {
  for (const d of DISTRICTS) {
    const node = PLACE_NODE_BY_ID[`place_district_${d.id}`]!;
    assert.deepEqual(mapAssetKeysForNode(node), [`district_map:${d.id}`]);
    assert.equal(mapAssetKeyForNode(node), `district_map:${d.id}`);
  }
});

test("小区按片区档次分图", () => {
  assert.equal(compoundTemplateOf("binjiang"), "compound_luxury");
  assert.equal(compoundTemplateOf("downtown"), "compound_modern");
  assert.equal(compoundTemplateOf("oldtown"), "compound_old");
  assert.equal(compoundTemplateOf("anping"), "compound_county");
  assert.equal(compoundTemplateOf("linjiangtown"), "compound_township");
  assert.equal(compoundTemplateOf("liuxi"), "compound_village");
  const compounds = Object.values(PLACE_NODE_BY_ID).filter((n) => n.type === "compound");
  assert.equal(compounds.length, 63);
  for (const c of compounds) {
    assert.deepEqual(mapAssetKeysForNode(c), [`place_map:${compoundTemplateOf(c.districtId)}`]);
  }
});

test("全部节点都有底图 key 或明确回退（空数组）", () => {
  let mapped = 0;
  for (const node of Object.values(PLACE_NODE_BY_ID)) {
    const keys = mapAssetKeysForNode(node);
    if (keys.length > 0) mapped += 1;
    for (const k of keys) {
      assert.match(k, /^(map_tile_[1-9]|district_map:[a-z]+|place_map:[a-z_]+)$/);
    }
  }
  // L0/L1/L2 全覆盖；深层节点至少回退到楼栋/楼层模板
  assert.equal(mapped, Object.keys(PLACE_NODE_BY_ID).length);
});

test("清单条目预算与字段完整，键与映射/提示词对齐", () => {
  const entries = Object.values(MAP_ASSET_MANIFEST);
  assert.ok(entries.length >= 34, `清单至少 34 条，实际 ${entries.length}`);
  for (const e of entries) {
    assert.equal(MAP_ASSET_MANIFEST[e.key], e);
    assert.match(e.sha256, /^[0-9a-f]{64}$/);
    assert.ok(e.width > 0 && e.height > 0 && e.bytes > 0);
    assert.ok(e.version >= 1);
    if (e.key.startsWith("map_tile_")) assert.ok(e.bytes <= 800_000, `${e.key} 超瓦片预算`);
    else if (e.key.startsWith("district_map:")) assert.ok(e.bytes <= 500_000, `${e.key} 超区图预算`);
    else if (e.key.startsWith("place_map:")) assert.ok(e.bytes <= 350_000, `${e.key} 超小图预算`);
    assert.ok(MAP_ASSET_PROMPTS[e.key], `${e.key} 缺提示词记录`);
  }
  // 九瓦片 + 七区图 + 小地图模板齐全
  for (let i = 1; i <= 9; i += 1) assert.ok(MAP_ASSET_MANIFEST[`map_tile_${i}`]);
  for (const d of DISTRICTS) assert.ok(MAP_ASSET_MANIFEST[`district_map:${d.id}`]);
  for (const t of Object.keys(BUILDING_TEMPLATES)) {
    assert.ok(MAP_ASSET_MANIFEST[`place_map:${t}`], `缺小地图 place_map:${t}`);
  }
});

test("风格圣经含无文字要求，提示词全部带风格后缀", () => {
  assert.match(MAP_STYLE_BIBLE, /不要任何文字/);
  for (const [key, prompt] of Object.entries(MAP_ASSET_PROMPTS)) {
    assert.ok(prompt.endsWith(MAP_STYLE_BIBLE), `${key} 提示词未带风格圣经`);
  }
});
