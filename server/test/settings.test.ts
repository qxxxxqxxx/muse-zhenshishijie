import { test } from "node:test";
import assert from "node:assert/strict";
import {
  MAX_SAVE_SLOT,
  SAVE_EXEMPT_TABLES,
  SAVE_SCOPED_TABLES,
  buildExportSummary,
  nextSaveSlot,
} from "../src/engine/settings.ts";
import { STARTING_MONEY } from "../src/content/balance.ts";
import { foodsAtScene } from "../src/content/food.ts";
import { SCENES } from "../src/content/world.ts";

test("删档关联表清单：15 张带 save_id 全覆盖（Wave46 删 police_cases），assets 豁免、story_turns 经会话清理", () => {
  assert.equal(SAVE_SCOPED_TABLES.length, 15);
  assert.equal(new Set(SAVE_SCOPED_TABLES).size, 15);
  assert.ok(!SAVE_SCOPED_TABLES.includes("police_cases" as never));
  // 18 表 = 15 scoped + saves 本身 + assets + story_turns
  assert.ok(!SAVE_SCOPED_TABLES.includes("assets" as never));
  assert.ok(!SAVE_SCOPED_TABLES.includes("story_turns" as never));
  assert.ok(SAVE_EXEMPT_TABLES.assets.includes("不删"));
  assert.ok(SAVE_EXEMPT_TABLES.story_turns.includes("story_sessions"));
  // players 在 saves 之前删（清单末位），story_sessions 在 players 之前
  assert.equal(SAVE_SCOPED_TABLES[SAVE_SCOPED_TABLES.length - 1], "players");
  assert.ok(SAVE_SCOPED_TABLES.indexOf("story_sessions") < SAVE_SCOPED_TABLES.indexOf("players"));
});

test("档位递增：空=1、已有取 max+1、满 20 返回 null", () => {
  assert.equal(nextSaveSlot([]), 1);
  assert.equal(nextSaveSlot([1, 2]), 3);
  assert.equal(nextSaveSlot([3, 7]), 8);
  assert.equal(nextSaveSlot([MAX_SAVE_SLOT]), null);
  assert.equal(nextSaveSlot([1, 20]), null);
});

test("导出摘要形状：format/version 与 save/player/progress/wallet 四段齐全", () => {
  const summary = buildExportSummary(
    {
      saveId: 9,
      slot: 3,
      saveName: "临江日常",
      seed: "lj-test",
      adultMode: false,
      createdAt: 1000,
      updatedAt: 2000,
      playerName: "陈默",
      gender: "m",
      age: 22,
      money: 1500,
      energy: 80,
      satiety: 70,
      mood: 60,
      health: 100,
      reputation: 0,
      gameMinute: 480,
      timeText: "第 1 天 08:00",
      currentSceneId: "scene_oldtown_street",
      currentSceneName: "站前商业街",
      homeSceneName: "站前·合租小屋",
      metNpcCount: 5,
      contactCount: 2,
      visitedSceneCount: 4,
      vehicleCount: 1,
      unpaidBillCount: 1,
      unpaidBillAmount: 989,
      activeLoanCount: 1,
      loanRemaining: 20000,
      inventoryKinds: 3,
    },
    3000,
  );
  assert.equal(summary.format, "linjiang-save-summary");
  assert.equal(summary.version, 1);
  assert.equal(summary.exportedAt, 3000);
  assert.equal(summary.save.slot, 3);
  assert.equal(summary.save.adultMode, false);
  assert.equal(summary.player.money, 1500);
  assert.equal(summary.progress.metNpcCount, 5);
  assert.equal(summary.wallet.unpaidBillAmount, 989);
  // 不导出全量 NPC/回合原文
  assert.ok(!("npcs" in summary) && !("turns" in summary));
});

test("平衡：起始现金撑过首月（吃饭约 ¥720 + 首期账单约 ¥989）且买不起电动车", () => {
  assert.ok(STARTING_MONEY >= 720 + 989);
  assert.ok(STARTING_MONEY < 2600);
});

test("平衡/可用性：440 场景中餐饮售卖点覆盖过百，原 3 处手写菜单不变", () => {
  const withFood = Object.values(SCENES).filter(
    (scene) => foodsAtScene(scene.id, scene.type).length > 0,
  );
  assert.ok(withFood.length >= 100, `有售卖点的场景只有 ${withFood.length}`);
  assert.deepEqual(
    foodsAtScene("scene_univ_convenience", "convenience_store").map((f) => f.itemId),
    ["food_rice_ball", "food_bread", "food_instant_noodles", "food_water", "item_milk_tea"],
  );
  assert.equal(foodsAtScene("scene_oldtown_rental", "residence_interior").length, 0);
});
