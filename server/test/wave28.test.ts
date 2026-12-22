/** Wave 28：名牌刚性锚定（手势冻结布局+同帧同步）+ 面包屑避让 + 你在这里徽标。 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const pz = readFileSync(new URL("../../client/src/map/usePanZoom.ts", import.meta.url), "utf8");
const css = readFileSync(new URL("../../client/src/theme.css", import.meta.url), "utf8");

test("拖拽中冻结名牌布局，只更新刚性 transform", () => {
  assert.ok(pz.includes("if (!forceLayout && gesturing) return;"), "手势中未冻结布局");
  assert.ok(!pz.includes("140"), "仍有 140ms 避让重算节流");
  assert.ok(!pz.includes("requestAnimationFrame"), "仍有 rAF 延迟一帧");
});

test("世界层与名牌层同组整数像素 translate3d", () => {
  assert.ok(pz.includes("translate3d(${tx}px, ${ty}px, 0) scale("), "世界层未整数 translate3d");
  assert.ok(pz.includes("Math.round(tx + mx * ws)"), "名牌未同组整数锚定");
});

test("名牌避开标题顶部保留区（Wave 29 面包屑取消后收窄）", () => {
  assert.ok(pz.includes("TOP_RESERVE = 76"), "无顶部保留区");
  assert.ok(pz.includes("clearTop"), "无下移避让");
});

test("你在这里徽标不换行", () => {
  const wave28 = css.slice(css.indexOf("Wave 28"));
  assert.ok(wave28.includes(".map-hotspot.here em"), "徽标样式缺失");
  assert.ok(wave28.includes("white-space: nowrap"), "徽标可换行");
  assert.ok(wave28.includes("transition: none !important"), "名牌仍有过渡");
});
