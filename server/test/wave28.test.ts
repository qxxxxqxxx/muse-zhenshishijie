/** Wave 28：名牌刚性锚定（手势冻结布局+同帧同步）+ 面包屑避让 + 你在这里徽标。 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const pz = readFileSync(new URL("../../client/src/map/usePanZoom.ts", import.meta.url), "utf8");
const css = readFileSync(new URL("../../client/src/theme.css", import.meta.url), "utf8");

test("拖拽中冻结名牌布局，只更新刚性 transform", () => {
  assert.ok(pz.includes("tier !== layoutTierRef.current"), "布局未冻结到缩放档位变化（Wave41）");
  assert.ok(!pz.includes("140"), "仍有 140ms 避让重算节流");
  assert.ok(!pz.includes("requestAnimationFrame"), "仍有 rAF 延迟一帧");
});

test("世界层与名牌层同组整数像素 translate3d", () => {
  assert.ok(pz.includes("translate3d(${tx}px, ${ty}px, 0) scale("), "世界层未整数 translate3d");
  assert.ok(pz.includes("Math.round(tx + mx * ws)"), "名牌未同组整数锚定");
});

test("名牌无位置偏移避让（Wave 41 刚性锚定取代顶部保留区下移）", () => {
  assert.ok(!pz.includes("TOP_RESERVE"), "仍有顶部保留区下移偏移");
  assert.ok(!pz.includes("clearTop"), "仍有下移避让");
});

test("名牌无过渡（Wave 31 起「你在这里」徽标取消）", () => {
  const wave28 = css.slice(css.indexOf("Wave 28"));
  assert.ok(wave28.includes("transition: none !important"), "名牌仍有过渡");
});

test("Wave31 所在地名牌黑字绿描边、无徽标、标题无地点数", () => {
  const wave31 = css.slice(css.indexOf("Wave 31"));
  assert.ok(wave31.includes(".map-hotspot.here .map-bubble"), "所在地名牌样式缺失");
  assert.ok(wave31.includes("border: 2px solid #2e9e4f"), "绿描边缺失");
  assert.ok(wave31.includes("color: var(--ink)"), "黑字缺失");
  for (const f of ["MapNodeView.tsx"]) {
    const src = readFileSync(new URL(`../../client/src/map/${f}`, import.meta.url), "utf8");
    assert.ok(!src.includes("<em>你在这里</em>"), `${f} 仍有徽标`);
    assert.ok(!src.includes("地点</p>"), `${f} 标题仍有地点数`);
  }
});

test("Wave32 对话建议芯片取消、头像竖长方形不裁切", () => {
  const app = readFileSync(new URL("../../client/src/App.tsx", import.meta.url), "utf8");
  assert.ok(!app.includes("聊两句") && !app.includes("chip-row"), "建议芯片仍在");
  const wave32 = css.slice(css.indexOf("Wave 32"), css.indexOf("Wave 33"));
  assert.ok(wave32.includes(".stage-head img"), "大头照样式缺失");
  assert.ok(wave32.includes("height: 58px") && css.includes("width: 42px; height: 56px"), "大头照非竖长方形（Wave40 统一 3:4）");
  assert.ok(wave32.includes("object-fit: contain"), "头像仍裁切");
  assert.ok(!wave32.includes("border-radius: 50%"), "头像仍圆形");
});

test("Wave33 HUD 黑字鲜艳、金额让宽、状态气泡、场景主角长方形", () => {
  const app = readFileSync(new URL("../../client/src/App.tsx", import.meta.url), "utf8")
    + readFileSync(new URL("../../client/src/HudBar.tsx", import.meta.url), "utf8");
  assert.ok(app.includes("hudTip") && app.includes("hud-tip-"), "状态气泡缺失");
  assert.ok(!app.includes("点击显示"), "不应有点击注释文字");
  const wave33 = css.slice(css.indexOf("Wave 33"));
  assert.ok(wave33.includes(".hud-money b { font-size: 12px; color: #111; }"), "金额未缩小黑字");
  assert.ok(wave33.includes("#f43f5e") && wave33.includes("#22c55e"), "颜色未鲜艳化");
  const wave32 = css.slice(css.indexOf("Wave 32"), css.indexOf("Wave 33"));
  assert.ok(wave32.includes(".scene-hero { width: 38px; height: 54px;"), "场景主角头像非长方形");
});

test("Wave34 手机全屏 4×4、去小部件/Dock/底部行、壁纸 App", () => {
  const shell = readFileSync(new URL("../../client/src/phone/PhoneShell.tsx", import.meta.url), "utf8");
  assert.ok(!shell.includes("phone-widget") && !shell.includes("phone-dock"), "小部件/Dock 仍在");
  assert.ok(!shell.includes("phone-home-foot") && !shell.includes("换壁纸"), "底部文字行仍在");
  assert.ok(shell.includes('"wallpaper"') && shell.includes("WallpaperCell"), "壁纸 App 缺失");
  assert.ok(shell.includes("icon_${appKey}") && shell.includes("phone_icon_"), "新图标/回退缺失");
  const wave34 = css.slice(css.indexOf("Wave 34"));
  assert.ok(wave34.includes("height: 100dvh"), "手机未全屏");
  assert.ok(wave34.includes("repeat(4, minmax(0, 1fr))"), "图标非 4 列");
  assert.ok(wave34.includes(".phone-close") && wave34.includes("width: 28px"), "小 X 缺失");
});

test("Wave35 全局低饱和（覆盖鲜艳色、黑字保留）", () => {
  const wave35 = css.slice(css.indexOf("Wave 35"));
  assert.ok(wave35.includes("--accent: #b07a5e"), "主题色未降饱和");
  assert.ok(wave35.includes(".hud-health { color: #b57a84; }"), "HUD 未降饱和");
  assert.ok(wave35.includes("#6f9a76"), "地图绿描边未降饱和");
  assert.ok(!wave35.includes("#f43f5e") && !wave35.includes("#22c55e"), "仍有鲜艳色");
});

test("Wave36 App 页签整页切换、属性气泡、人物详情送礼", () => {
  const shell = readFileSync(new URL("../../client/src/phone/PhoneShell.tsx", import.meta.url), "utf8");
  assert.ok(shell.includes("statusTab") && shell.includes("app-tabs"), "状态页签缺失");
  assert.ok(!shell.includes("scrollIntoView"), "仍是滚动锚点");
  assert.ok(shell.includes('"属性"') && !shell.includes("五维"), "五维未改属性");
  assert.ok(shell.includes("statTip"), "属性气泡缺失");
  assert.ok(shell.includes("getNpcDetail") && !shell.includes("giveGift"), "人物详情缺失或 App 内仍有送礼");
  assert.ok(shell.includes("walletTab"), "钱包页签缺失");
});

test("Wave37 送礼当面：背包礼物+场景送出，App 无送礼", () => {
  const app = readFileSync(new URL("../../client/src/App.tsx", import.meta.url), "utf8");
  assert.ok(app.includes("giveGift") && app.includes("item_gift_"), "场景当面送礼缺失");
  const life = readFileSync(new URL("../../client/src/phone/LifeApp.tsx", import.meta.url), "utf8");
  assert.ok(!life.includes("giveGift"), "App 内仍有送礼");
  const actions = readFileSync(new URL("../src/actions.ts", import.meta.url), "utf8");
  assert.ok(actions.includes("送礼要当面送") && actions.includes("item_gift_${gift.id}"), "服务端当面/背包校验缺失");
});

test("Wave38 状态 HUD 统一组件 + 回家交通选择", () => {
  const app = readFileSync(new URL("../../client/src/App.tsx", import.meta.url), "utf8");
  const shell = readFileSync(new URL("../../client/src/phone/PhoneShell.tsx", import.meta.url), "utf8");
  assert.ok(app.includes("<HudBar") && shell.includes("<HudBar"), "HUD 未统一组件");
  assert.ok(shell.includes("onGoHome") && shell.includes("回家（"), "回家入口缺失");
  assert.ok(app.includes("openTransport(game.home.homeSceneId)"), "回家未弹交通选择");
  assert.ok(shell.includes("暂无住所 · 先租房"), "无家提示缺失");
});

test("Wave39 门禁/交互/格子商店/手机去商店/背景场景优先", async () => {
  const { ACCESS_RULES, checkAccess, passKey, placeIdOfScene } = await import("../src/content/access.ts");
  const { SCENES } = await import("../src/content/world.ts");
  const types = new Set(Object.values(SCENES).map((s) => s.type));
  for (const t of types) assert.ok(ACCESS_RULES[t], `地点类型 ${t} 无门禁规则`);
  const base = { age: 22, minuteOfDay: 600, isWeekend: false, day: 5, passes: {}, homeSceneId: null, currentSceneId: "x" };
  const building = Object.values(SCENES).find((s) => s.type === "residential_building")!;
  assert.ok(checkAccess(building, base)?.includes("登记"), "未登记应拦小区内部");
  assert.equal(checkAccess(building, { ...base, passes: { [passKey("compound", placeIdOfScene(building.id)!)]: 5 } }), null);
  // Wave44：旧按片区通行证不再通用
  assert.ok(checkAccess(building, { ...base, passes: { [`compound:${building.districtId}`]: 5 } })?.includes("登记"));
  const door = Object.values(SCENES).find((s) => s.type === "residence_interior" && s.id !== "scene_oldtown_rental")!;
  assert.ok(checkAccess(door, base)?.includes("私人住宅"));
  const bar = Object.values(SCENES).find((s) => s.type === "bar")!;
  assert.ok(checkAccess(bar, { ...base, age: 16, minuteOfDay: 1200 })?.includes("18"));
  // Wave46：身份专属交互表已删，人物页只剩对话+送礼，购物/登记等为地点按钮
  const app = readFileSync(new URL("../../client/src/App.tsx", import.meta.url), "utf8");
  assert.ok(app.includes("getPersonPage") && app.includes("getSceneActions") && app.includes("shop-grid"), "人物页/地点按钮/格子商店缺失");
  assert.ok(!app.includes("getNpcInteractions") && !app.includes("npcInteract"), "旧人物交互入口应已删除");
  assert.ok(!app.includes("npcBgUrl"), "剧情背景仍用角色卡背景");
  const shell = readFileSync(new URL("../../client/src/phone/PhoneShell.tsx", import.meta.url), "utf8");
  assert.ok(!shell.includes("装备商店") && !shell.includes("礼物商店") && !shell.includes("chatBgUrl"), "手机商店/微聊卡背景未清");
});
