import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const app = readFileSync(new URL("../../client/src/App.tsx", import.meta.url), "utf8");
const css = readFileSync(new URL("../../client/src/theme.css", import.meta.url), "utf8");
const phone = readFileSync(new URL("../../client/src/phone/PhoneShell.tsx", import.meta.url), "utf8");
const hero = readFileSync(new URL("../../client/src/hero.tsx", import.meta.url), "utf8");
const mapView = readFileSync(new URL("../../client/src/map/MapNodeView.tsx", import.meta.url), "utf8");
const panZoom = readFileSync(new URL("../../client/src/map/usePanZoom.ts", import.meta.url), "utf8");
const bbox = readFileSync(new URL("../../client/src/spriteBbox.generated.ts", import.meta.url), "utf8");
const fit = readFileSync(new URL("../../client/src/spriteFit.ts", import.meta.url), "utf8");

test("Wave42 所在地名牌与普通名牌同尺寸，只保留绿色背景高亮", () => {
  const wave42 = css.slice(css.indexOf("Wave 42"));
  assert.match(wave42, /\.map-hotspot\.here \.map-bubble \{[^}]*padding: 5px 11px; font-size: 12\.5px/);
  assert.match(wave42, /\.map-hotspot\.here \.map-bubble \{[^}]*border: 1\.5px solid #1f8a43/);
  assert.match(wave42, /\.map-hotspot\.here \.map-bubble \{[^}]*linear-gradient\(180deg, #d9f2de, #bfe8c9\)/);
  assert.match(wave42, /\.map-badge\.here \{[^}]*padding: 8px 16px 7px/);
  assert.match(wave42, /\.map-badge\.here b \{ font-size: 14\.5px; \}/);
});

test("Wave42 小圆点点击展开白框名牌，取消选中恢复圆点", () => {
  assert.match(css, /\.map-hotspot\.sel\[data-degraded="1"\] \.map-bubble \{[^}]*display: inline-flex/);
  assert.match(css, /\.map-hotspot\.sel\[data-degraded="1"\] \.map-dot-icon \{ display: none; \}/);
  assert.ok(panZoom.includes('el.classList.contains("sel")'), "选中态按气泡锚定");
  assert.ok(panZoom.includes("const refresh"), "选中态变化可重排锚点");
  assert.ok(mapView.includes("refresh()"), "selected 变化时重排");
  assert.ok(mapView.includes("map-card map-card-slim"), "底部地点卡照常");
});

test("Wave42 立绘 alpha 包围盒清单齐全：普通人792+sprite30 54+主角10", () => {
  const count = (prefix: string) => (bbox.match(new RegExp(`"${prefix}`, "g")) ?? []).length;
  assert.equal(count("ordinary_"), 792);
  assert.equal(count("sprite30_"), 54);
  assert.equal(count("hero_"), 10);
});

test("Wave42 trim 后等比例贴满：高94%优先、宽≤96%、贴底居中，三处统一接入", () => {
  assert.ok(fit.includes("targetHeight = 0.94"));
  assert.ok(fit.includes("targetWidth = 0.96"));
  assert.ok(fit.includes("Math.min(tByHeight, tByWidth)"));
  assert.ok(app.includes("spriteFitStyle(avatarId)"), "场景/独立页卡接入");
  assert.ok(phone.includes("spriteFitStyle(avatarId)"), "名册/详情卡接入");
  assert.ok(hero.includes("spriteFitStyle(spriteId"), "主角图接入");
  assert.ok(app.includes('avatarId.startsWith("blankcard_")'), "空白卡仍整图 cover");
  assert.match(css, /\.person-card \.portrait \{ font-size: 32px; opacity: 0\.55; \}/);
});
