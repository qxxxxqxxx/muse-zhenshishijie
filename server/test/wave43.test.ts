import { test } from "node:test";
import assert from "node:assert/strict";
import { PLACE_NODE_BY_ID, placeChildren, uniformDisplayCoords } from "../src/content/places.ts";

test("Wave43 显示坐标确定性稳定", () => {
  const a = uniformDisplayCoords("place_district_anping", ["a", "b", "c", "d", "e"]);
  const b = uniformDisplayCoords("place_district_anping", ["e", "d", "c", "b", "a"]);
  for (const id of ["a", "b", "c", "d", "e"]) assert.deepEqual(a.get(id), b.get(id));
});

test("Wave43 片区子节点均匀覆盖且有最小间距", () => {
  for (const district of ["anping", "downtown", "oldtown", "binjiang"]) {
    const kids = placeChildren(`place_district_${district}`);
    assert.ok(kids.length >= 30, district);
    // 4x4 网格占用 >= 13/16（无大片空白）
    const cells = new Set(kids.map((k) => `${Math.min(3, Math.floor(k.displayX * 4))},${Math.min(3, Math.floor(k.displayY * 4))}`));
    assert.ok(cells.size >= 13, `${district} 占用 ${cells.size}/16`);
    let min = Infinity;
    for (let i = 0; i < kids.length; i++)
      for (let j = i + 1; j < kids.length; j++)
        min = Math.min(min, Math.hypot(kids[i]!.displayX - kids[j]!.displayX, kids[i]!.displayY - kids[j]!.displayY));
    assert.ok(min > 0.03, `${district} 最小间距 ${min}`);
    for (const k of kids) {
      assert.ok(k.displayX >= 0.05 && k.displayX <= 0.95 && k.displayY >= 0.05 && k.displayY <= 0.95);
    }
  }
});

test("Wave43 原始坐标与片区锚点不变（存档/距离兼容）", () => {
  const anping = PLACE_NODE_BY_ID["place_district_anping"]!;
  assert.equal(anping.displayX, anping.x);
  assert.equal(anping.displayY, anping.y);
  assert.equal(anping.x, 0.8);
});

test("Wave44 小区内部语义布局：门口南、楼栋北、底商环带（不洗牌）", () => {
  const compounds = Object.values(PLACE_NODE_BY_ID).filter((p) => p.type === "compound");
  assert.equal(compounds.length, 63);
  for (const p of compounds) {
    const kids = placeChildren(p.id);
    const gate = kids.find((k) => k.type === "residential_gate")!;
    assert.ok(gate.displayY >= 0.85 && Math.abs(gate.displayX - 0.5) < 0.01, `${p.name} 门口应在南侧中央`);
    for (const k of kids.filter((x) => x.type === "residential_building" || x.type === "residence_interior")) {
      assert.ok(k.displayY <= 0.45, `${p.name} 楼栋应在北侧`);
      assert.equal(k.displayX, k.x, "语义坐标不被均匀洗牌覆盖");
    }
    const shops = kids.filter((k) => !["residential_gate", "residential_building", "residence_interior"].includes(k.type));
    assert.ok(shops.length >= 2 && shops.length <= 5, `${p.name} 底商 ${shops.length} 间`);
    for (const shop of shops) {
      assert.ok(shop.displayX <= 0.25 || shop.displayX >= 0.75 || shop.displayY >= 0.85,
        `${p.name} 底商 ${shop.name} 应在四周环带`);
    }
  }
});

test("Wave43 选中/悬停/按下名牌置顶不被圆点遮挡", async () => {
  const { readFileSync } = await import("node:fs");
  const css = readFileSync(new URL("../../client/src/theme.css", import.meta.url), "utf8");
  assert.match(css, /\.map-hotspot\.sel,\s*\.map-hotspot:hover,\s*\.map-hotspot:active,\s*\.map-hotspot:focus-visible\s*\{\s*z-index: 50;/);
});

test("Wave43 地点卡无 X，点空白关闭", async () => {
  const { readFileSync } = await import("node:fs");
  for (const f of ["MapNodeView.tsx"]) {
    const src = readFileSync(new URL(`../../client/src/map/${f}`, import.meta.url), "utf8");
    assert.ok(!src.includes("map-card-x"), f);
    assert.match(src, /closest\("\.map-hotspot, \.map-card/);
    assert.match(src, /wasDragged\(\)\) return;/);
  }
});
