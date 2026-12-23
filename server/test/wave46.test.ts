import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  assertSceneFunction,
  sceneFunctionGate,
  sceneFunctionKinds,
  sceneFunctionsOf,
} from "../src/engine/scene-actions.ts";
import { SCENES } from "../src/content/world.ts";
import { EQUIP_SLOTS, EQUIPMENT } from "../src/content/equipment.ts";
import { stripLegacySystemFlags } from "../src/engine/migrate.ts";
import { parseIntent } from "../src/engine/story/parser.ts";
import { buildStoryState } from "../src/engine/story/world.ts";
import { generateNpcProfile } from "../src/engine/npc/profile.ts";

const actionsSrc = readFileSync(new URL("../src/actions.ts", import.meta.url), "utf8");
const appSrc = readFileSync(new URL("../../client/src/App.tsx", import.meta.url), "utf8");

test("Wave46 地点门控：店员在场可买、不在场关门（超市/餐馆）", () => {
  const market = SCENES["scene_oldtown_jianshe_market"]!;
  const on = sceneFunctionGate(market, "shop", 480);
  assert.equal(on.available, true);
  assert.ok(on.staffName, "在场店员姓名");
  const off = sceneFunctionGate(market, "shop", 9360);
  assert.equal(off.available, false);
  assert.match(off.reason, /店员不在场/);
  assert.throws(() => assertSceneFunction(market, "shop", 9360), /店员不在场/);

  const restaurant = SCENES["scene_oldtown_nanhu_restaurant"]!;
  assert.equal(sceneFunctionGate(restaurant, "order", 600).available, true);
  const offOrder = sceneFunctionGate(restaurant, "order", 9360);
  assert.equal(offOrder.available, false);
  assert.match(offOrder.reason, /不在场/);
});

test("Wave46 地点门控：医生不在场不可看病、保安不在场不可登记", () => {
  const hospital = SCENES["scene_oldtown_oldtown_hospital"]!;
  assert.equal(sceneFunctionGate(hospital, "heal", 450).available, true);
  const offHeal = sceneFunctionGate(hospital, "heal", 8640);
  assert.equal(offHeal.available, false);
  assert.match(offHeal.reason, /医生不在场/);
  assert.throws(() => assertSceneFunction(hospital, "heal", 8640), /医生不在场/);

  const gate = SCENES["scene_xingfuli_gate"]!;
  assert.equal(sceneFunctionGate(gate, "register", 480).available, true);
  const offReg = sceneFunctionGate(gate, "register", 8640);
  assert.equal(offReg.available, false);
  assert.match(offReg.reason, /保安不在场/);
});

test("Wave46 地点门控：非营业时段不可用；无岗位场景无人值守自助；非功能场景无按钮", () => {
  const market = SCENES["scene_oldtown_jianshe_market"]!;
  const night = sceneFunctionGate(market, "shop", 180); // 凌晨 3 点
  assert.equal(night.available, false);

  const unmanned = SCENES["scene_liuxi_linjiang_huayuan_gate"]!;
  const g = sceneFunctionGate(unmanned, "register", 2 * 1440 + 600);
  assert.equal(g.available, true, "名单未配保安的门口按无人值守自助");
  assert.equal(g.staffName, null);

  const home = Object.values(SCENES).find((s) => s.type === "residence_interior")!;
  assert.deepEqual(sceneFunctionKinds(home.type), []);
  assert.deepEqual(sceneFunctionsOf(home, 600), []);
  assert.equal(sceneFunctionGate(home, "shop", 600).available, false);
});

test("Wave46 战斗/警察/偷窃/拾取/专属交互 actions 不存在，地点与人物页 actions 存在", () => {
  for (const name of [
    "startCombat", "combatAction", "getCombatState", "getWanted",
    "respondPoliceVisit", "surrender", "settlePoliceDay",
    "pickupItem", "stealEquipment", "getNpcInteractions", "npcInteract",
  ]) {
    assert.ok(!actionsSrc.includes(`  ${name}: defineAction`), `${name} 应已删除`);
    assert.ok(!appSrc.includes(`api.${name}`), `客户端不应再调用 ${name}`);
  }
  for (const name of ["getPersonPage", "getSceneActions", "registerAtScene", "healAtScene", "giveGift"]) {
    assert.ok(actionsSrc.includes(`  ${name}: defineAction`), `${name} 应存在`);
  }
  assert.ok(appSrc.includes("getPersonPage") && appSrc.includes("getSceneActions"));
  assert.ok(appSrc.includes("今日已送"), "送礼灰色文案");
  assert.ok(!appSrc.includes("CombatStage"), "战斗舞台已删");
});

test("Wave46 送礼每日一次：giftedToday 字段贯通服务端与人物页", () => {
  assert.ok(actionsSrc.includes("giftedToday"), "服务端 giftedToday");
  assert.ok(actionsSrc.includes("lastGiftDay === day"), "服务端每日一次校验");
  assert.ok(appSrc.includes("interact.giftedToday"), "人物页灰色判定");
});

test("Wave46 装备无武器槽/违禁品，旧存档遗留 flags 清理", () => {
  assert.ok(!(EQUIP_SLOTS as string[]).includes("weapon"));
  for (const def of Object.values(EQUIPMENT)) {
    assert.notEqual((def as { slot: string }).slot, "weapon");
    assert.ok(!("contraband" in def) && !("attack" in def) && !("defense" in def));
  }
  const cleaned = stripLegacySystemFlags({
    combat: { phase: "active" }, wanted: { level: 2 }, policeVisit: {},
    record: { count: 1 }, detainedUntilDay: 9, pickupTaken: {}, stolen: {},
    equipment: { weapon: "x", head: "y" }, money: 5,
  });
  for (const k of ["combat", "wanted", "policeVisit", "record", "detainedUntilDay", "pickupTaken", "stolen"]) {
    assert.ok(!(k in cleaned), `${k} 应被清理`);
  }
  assert.deepEqual(cleaned.equipment, { head: "y" });
  assert.equal(cleaned.money, 5);
});

test("Wave46 冲突只走对话：硬动词不命中本地 parser", () => {
  const state = buildStoryState({
    seed: "wave46",
    minute: 600,
    districtId: "oldtown",
    startAnchorId: "a_street",
    target: generateNpcProfile("wave46", "npc_lin", "oldtown"),
    player: {
      name: "陈默", money: 100, inventory: [],
      stats: { physique: 50, agility: 50, charm: 50, intellect: 50, nerve: 50, health: 100 },
    },
  });
  for (const text of ["打她", "抢她的钱", "威胁她", "搜她的身", "把她绑起来"]) {
    const parsed = parseIntent(text, state);
    assert.ok(!parsed.ok || !parsed.intent, `「${text}」不应命中本地硬动作`);
  }
});
