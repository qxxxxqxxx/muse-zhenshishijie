/**
 * Wave 44 地点瘦身层级：L0–L5（小区栋/层/间）父链无环、场景全挂载、返回链完整、
 * 跨层耗时口径、布局坐标 0–1、内部场景锚点完整、内部在场。
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  PLACE_NODE_BY_ID,
  WORLD_NODE_ID,
  breadcrumbOf,
  districtNodeId,
  layoutOf,
  nodeOfScene,
  placeChildren,
} from "../src/content/places.ts";
import { INTERIOR_SCENES, PLACE_NODES, PLACES_CHECKSUM } from "../src/content/places.generated.ts";
import { ANCHORS, SCENES } from "../src/content/world.ts";
import { walkMinutes } from "../src/engine/movement.ts";
import { getScenePresence } from "../src/engine/npc/presence.ts";

const baseScenes = Object.values(SCENES).filter((s) => !s.interior);
const interiorScenes = Object.values(SCENES).filter((s) => s.interior);

test("层级树：节点父链无环、层级递增、根为大世界", () => {
  assert.ok(/^[0-9a-f]{64}$/.test(PLACES_CHECKSUM));
  assert.equal(PLACE_NODES.length, Object.keys(PLACE_NODE_BY_ID).length, "节点 id 唯一");
  for (const node of Object.values(PLACE_NODE_BY_ID)) {
    const chain = breadcrumbOf(node.id);
    assert.equal(chain[0]?.id, WORLD_NODE_ID, `${node.id} 返回链应抵大世界`);
    assert.equal(chain[chain.length - 1]?.id, node.id);
    for (let i = 1; i < chain.length; i += 1) {
      assert.equal(chain[i]!.parentId, chain[i - 1]!.id, `${node.id} 父链断裂`);
      assert.ok(chain[i]!.level >= chain[i - 1]!.level, `${node.id} 层级倒退`);
    }
    assert.ok(node.x >= 0 && node.x <= 1 && node.y >= 0 && node.y <= 1, `${node.id} 坐标越界`);
    if (node.sceneId) assert.ok(SCENES[node.sceneId], `${node.id} 场景 ${node.sceneId} 不存在`);
  }
  // 七片区为 L1
  for (const d of ["oldtown", "university", "downtown", "binjiang", "anping", "linjiangtown", "liuxi"]) {
    const node = PLACE_NODE_BY_ID[districtNodeId(d)];
    assert.ok(node && node.level === 1 && node.parentId === WORLD_NODE_ID, `${d} 片区节点`);
    assert.ok(placeChildren(node!.id).length > 0, `${d} 片区应有子地点`);
  }
});

test("瘦身后场景全挂载；内部场景锚点完整；楼层/房间只在小区栋内", () => {
  assert.equal(baseScenes.length, 418);
  assert.equal(interiorScenes.length, INTERIOR_SCENES.length);
  assert.equal(interiorScenes.length, 601);
  assert.ok(Object.values(PLACE_NODE_BY_ID).every((n) => n.level <= 5), "层级应止于 L5");
  for (const scene of baseScenes) {
    assert.ok(nodeOfScene(scene.id), `${scene.id} 未挂载到地图节点`);
  }
  for (const scene of interiorScenes) {
    assert.ok(scene.id.length <= 80, `${scene.id} id 过长`);
    const anchor = ANCHORS[scene.defaultAnchorId];
    assert.ok(anchor && anchor.sceneId === scene.id, `${scene.id} defaultAnchor 不完整`);
    assert.equal(scene.placeNodeId, nodeOfScene(scene.id)?.id, `${scene.id} 节点归属一致`);
  }
  // 小区结构：63 小区全有门口+楼下+楼栋内+底商环带，无物业/快递柜/角落独立场景
  const compounds = Object.values(PLACE_NODE_BY_ID).filter((n) => n.type === "compound");
  assert.equal(compounds.length, 63);
  for (const c of compounds) {
    const kids = placeChildren(c.id);
    assert.equal(kids.filter((k) => k.type === "residential_gate").length, 1, `${c.name} 门口`);
    const entrances = kids.filter((k) => k.type === "residential_building");
    assert.ok(entrances.length >= 1, `${c.name} 应有楼栋`);
    for (const e of entrances) {
      const floors = placeChildren(e.id).filter((k) => k.type === "building_floor");
      assert.equal(floors.length, 1, `${e.name} 楼层节点`);
      const rooms = placeChildren(floors[0]!.id).filter((k) => k.type === "residence_interior");
      assert.equal(rooms.length, 1, `${e.name} 房间场景`);
    }
    const shops = kids.filter((k) => !["residential_gate", "residential_building"].includes(k.type));
    assert.ok(shops.length >= 2 && shops.length <= 5, `${c.name} 底商 ${shops.length}`);
  }
  for (const dead of ["household_door", "property_center", "express_locker",
    "residential_corner", "parking_lot", "mall_floor", "hospital_emergency", "campus_path"]) {
    assert.equal(Object.values(PLACE_NODE_BY_ID).filter((n) => n.type === dead).length, 0, `${dead} 应已删除`);
  }
});

test("布局 JSON：坐标 0–1、道路/建筑块齐全", () => {
  for (const node of Object.values(PLACE_NODE_BY_ID)) {
    if (placeChildren(node.id).length === 0) continue;
    const layout = layoutOf(node.id);
    assert.ok(layout.terrain.length > 0);
    assert.ok(layout.roads.length > 0, `${node.id} 无道路`);
    assert.ok(layout.blocks.length > 0, `${node.id} 无建筑块`);
    for (const road of layout.roads) {
      for (const v of road) assert.ok(v >= 0 && v <= 1, `${node.id} 道路坐标越界`);
    }
    for (const [x, y, w, h] of layout.blocks) {
      assert.ok(x >= -0.05 && y >= -0.05 && x + w <= 1.05 && y + h <= 1.05, `${node.id} 建筑块越界`);
    }
  }
});

test("跨层耗时：同小区 1–5、进出大地点加时、原手写场景不变", () => {
  // 原手写场景两两口径（存档兼容）
  const legacy = [
    "scene_oldtown_street", "scene_xingfuli_gate", "scene_univ_gate", "scene_univ_class_302",
  ];
  for (const a of legacy) {
    for (const b of legacy) {
      if (a === b) continue;
      const m = walkMinutes(a, b);
      assert.equal(m, walkMinutes(b, a));
      const same = SCENES[a]!.districtId === SCENES[b]!.districtId;
      if (same) assert.ok(m >= 4 && m <= 10, `${a}->${b} ${m}`);
      else assert.ok(m >= 14 && m <= 24, `${a}->${b} ${m}`);
    }
  }
  // 同小区内部：底商 ↔ 门口 1–5 分钟；楼下 ↔ 楼栋内 1–5 分钟
  const compound = Object.values(PLACE_NODE_BY_ID).find(
    (n) => n.type === "compound" && placeChildren(n.id).some((k) => k.type === "compound_shop"),
  )!;
  const kids = placeChildren(compound.id);
  const shop = kids.find((k) => k.type === "compound_shop")!;
  const gateNode = kids.find((k) => k.type === "residential_gate")!;
  const inner = walkMinutes(shop.sceneId!, gateNode.sceneId!);
  assert.ok(inner >= 1 && inner <= 5, `同小区耗时 ${inner}`);
  assert.equal(inner, walkMinutes(gateNode.sceneId!, shop.sceneId!));
  const entrance = kids.find((k) => k.type === "residential_building")!;
  const inside = placeChildren(placeChildren(entrance.id)[0]!.id)[0]!;
  const up = walkMinutes(entrance.sceneId!, inside.sceneId!);
  assert.ok(up >= 1 && up <= 5, `楼下到楼内耗时 ${up}`);
  // 进出大地点：小区商铺 → 同片区基线场景，比基线两两更久（含进出 2–5）
  const gate = kids.find((k) => k.type === "residential_gate" && k.sceneId);
  if (gate) {
    const street = baseScenes.find(
      (s) => s.districtId === compound.districtId && s.id !== gate.sceneId && !nodeOfScene(s.id)?.parentId?.includes("compound"),
    );
    if (street) {
      const viaGate = walkMinutes(gate.sceneId!, street.id);
      const viaShop = walkMinutes(shop.sceneId!, street.id);
      assert.ok(viaShop >= viaGate + 2, `进出小区应加时：${viaShop} vs ${viaGate}`);
    }
  }
});

test("内部场景在场：底商有店员、门口有保安、楼栋内晚间有住户", () => {
  const at = (hour: number) => 2 * 1440 + hour * 60; // 第 3 天
  const shop = interiorScenes.find((s) => s.type === "compound_shop")!;
  assert.ok(getScenePresence("seed-w9", shop.id, at(10)).people.length >= 1, "底商白天应有店员");
  const gateScene = interiorScenes.find((s) => s.type === "residential_gate")!;
  assert.ok(getScenePresence("seed-w9", gateScene.id, at(10)).people.length >= 1, "小区门口白天应有保安");
  const inside = interiorScenes.find((s) => s.type === "residence_interior")!;
  assert.ok(getScenePresence("seed-w9", inside.id, at(21)).people.length >= 1, "楼栋内晚间应有住户");
  const ward = interiorScenes.find((s) => s.type === "hospital_ward");
  if (ward) assert.ok(getScenePresence("seed-w9", ward.id, at(10)).people.length >= 1, "住院部应有医护");
});
