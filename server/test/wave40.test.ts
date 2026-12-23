import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const app = readFileSync(new URL("../../client/src/App.tsx", import.meta.url), "utf8");
const css = readFileSync(new URL("../../client/src/theme.css", import.meta.url), "utf8");
const phone = readFileSync(new URL("../../client/src/phone/PhoneShell.tsx", import.meta.url), "utf8");

test("Wave40 场景页只显示人物卡：无卡下冲突/送礼按钮行", () => {
  assert.ok(!app.includes("person-actions"), "场景页不应再有卡下按钮行");
  assert.ok(app.includes('className="person-page"'), "应有人物独立页");
  assert.ok(app.includes("InteractIcon"), "交互选项应带图标");
});

test("Wave40/46 交互选项只在独立页：对话/送礼在页内，购物移地点按钮、冲突已删", () => {
  const pageStart = app.indexOf('className="person-page"');
  const gridStart = app.indexOf('className="people-grid"');
  assert.ok(gridStart >= 0 && pageStart > gridStart);
  for (const marker of ["gift-picker", "今日已送"]) {
    assert.ok(app.indexOf(marker) > pageStart, `${marker} 应在独立页内`);
  }
  assert.ok(!app.includes("startCombat"), "冲突/战斗入口已删");
  assert.ok(app.includes("getSceneActions") && app.includes("scene-actions"), "购物/点餐/看病/登记为地点按钮");
});

test("Wave40 头像比例统一 3:4，立绘 contain 不拉伸、空白卡 cover", () => {
  assert.match(css, /\.person-card \{ aspect-ratio: 3 \/ 4; \}/);
  assert.match(css, /\.person-card \.portrait-img\.sprite-img \{[^}]*object-fit: contain/);
  assert.match(css, /\.portrait-img\.blankcard-img[^}]*object-fit: cover/);
  assert.match(css, /\.chat-avatar \{ width: 48px; aspect-ratio: 3 \/ 4;/);
  assert.match(css, /\.stage-head img, \.stage-head i \{ width: 42px; height: 56px; \}/);
  assert.ok(app.includes('avatarId.startsWith("blankcard_")'));
  assert.ok(phone.includes('avatarId.startsWith("blankcard_")'));
});

const panZoom = readFileSync(new URL("../../client/src/map/usePanZoom.ts", import.meta.url), "utf8");

test("Wave41 标签刚性锚定：无 edge/shift 偏移、布局只随缩放档位", () => {
  assert.ok(!panZoom.includes('setProperty("--edge", `${'), "不得再按位置写 --edge 偏移");
  assert.ok(!panZoom.includes('setProperty("--shift", `${'), "不得再按位置写 --shift 偏移");
  assert.ok(panZoom.includes("tier !== layoutTierRef.current"), "布局只在缩放档位变化时重算");
  assert.ok(panZoom.includes('translate(-50%, -100%)'), "气泡以定位圆点为锚");
  assert.match(css, /\.map-bubble, \.map-pointer \{ transform: none; \}/);
});

test("Wave41 圆点图标放大高对比 + 所在地高亮（Wave42 改同尺寸）", () => {
  assert.match(css, /width: 34px; height: 34px; border-radius: 50%/);
  assert.match(css, /\.map-hotspot\.here \.map-bubble \{[^}]*linear-gradient\(180deg, #d9f2de, #bfe8c9\)/);
});
