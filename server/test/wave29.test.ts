/** Wave 29：取消面包屑快捷方式 / Dock 地图回最近小层级 / 人物卡取消容貌等级文字。 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { PLACE_NODE_BY_ID, nodeOfScene } from "../src/content/places.ts";

const app = readFileSync(new URL("../../client/src/App.tsx", import.meta.url), "utf8");
const phone = readFileSync(new URL("../../client/src/phone/PhoneShell.tsx", import.meta.url), "utf8");
const mapView = readFileSync(new URL("../../client/src/map/MapNodeView.tsx", import.meta.url), "utf8");

test("地图左上角面包屑快捷方式取消，返回箭头保留逐级返回", () => {
  assert.ok(!mapView.includes("map-breadcrumb"), "面包屑导航仍在");
  assert.ok(!mapView.includes("data.breadcrumb"), "仍渲染面包屑链");
  assert.ok(mapView.includes("data.parent ? onOpenNode(data.parent.id) : onClose()"), "返回箭头逐级返回丢失");
});

test("Dock 地图打开玩家所在最近小地图层级，不回大世界", () => {
  assert.ok(app.includes("openMapNode(p.currentNodeId)"), "Dock 地图未打开当前位置父级节点");
  assert.ok(!app.includes('openMapNode("place_world")'), "Dock 地图仍回大世界");
  // currentNodeId 语义（server getGameState）：场景节点的父级——急诊科→医院内部地图
  const emergency = Object.values(PLACE_NODE_BY_ID).find(
    (n) => n.type === "hospital_emergency" && n.name.includes("安平县人民医院"),
  );
  assert.ok(emergency?.sceneId, "安平县人民医院急诊科节点缺失");
  const node = nodeOfScene(emergency!.sceneId!);
  const parent = node?.parentId ? PLACE_NODE_BY_ID[node.parentId] : null;
  assert.ok(parent && parent.name.includes("安平县人民医院"), "急诊科父级应为医院内部地图");
  assert.ok(parent!.level >= 2, "父级不应是片区/大世界");
});

test("人物卡/名册/剧情牌取消容貌等级文字，彩光保留", () => {
  for (const src of [app, phone]) {
    assert.ok(!src.includes("绿档") && !src.includes("蓝档") && !src.includes("金档"), "容貌等级文字仍在");
    assert.ok(!src.includes("appearanceLabel"), "容貌标签函数仍在");
    assert.ok(src.includes("glowClass(person.glow)"), "彩光徽标被误删");
  }
});
