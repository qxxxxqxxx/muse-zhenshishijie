/** Wave 12 五维与装备测试：补掷兼容/派生公式/换装加成/三渠道/耐久维修/套装 */
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  addStatExp,
  derivedOf,
  expForNext,
  npcStatsOf,
  seedPlayerStats,
} from "../src/engine/stats.ts";
import { normalizeLegacyPlayer } from "../src/engine/compat.ts";
import {
  EQUIPMENT_LIST,
  EQUIP_SLOTS,
  equipmentOf,
} from "../src/content/equipment.ts";
import {
  canRepairAt,
  effectiveStats,
  equipmentStockAt,
  exerciseAt,
  pickupLootAt,
  repairCost,
  stealLootAt,
  stealWitnessCount,
  summarizeEquipment,
} from "../src/engine/equipment.ts";
import { assessCrime, getPoliceProfile } from "../src/engine/story/police.ts";

test("装备库：六槽位每槽 ≥12 件，加成口径合规", () => {
  for (const slot of EQUIP_SLOTS) {
    const items = EQUIPMENT_LIST.filter((d) => d.slot === slot);
    assert.ok(items.length >= 12, `${slot} 只有 ${items.length} 件`);
  }
  for (const d of EQUIPMENT_LIST) {
    assert.ok(d.price > 0 && d.durabilityMax > 0, d.id);
    if (d.slot === "weapon") assert.ok(d.attack >= 2 && d.attack <= 20, `${d.id} 攻击 ${d.attack}`);
    if (d.defense >= 8) assert.ok(d.defense <= 25, `${d.id} 防御 ${d.defense}`);
    const charm = d.bonus.charm ?? 0;
    if (["head", "torso", "legs"].includes(d.slot) && charm > 0) {
      if (d.tier === 1) assert.ok(charm <= 5, `${d.id} 普通服饰魅力 ${charm}`);
      if (d.tier === 4) assert.ok(charm >= 11 && charm <= 15, `${d.id} 奢侈魅力 ${charm}`);
    }
    if (d.slot === "feet" && (d.bonus.agility ?? 0) > 0) {
      assert.ok((d.bonus.agility ?? 0) <= 8, `${d.id} 鞋敏捷超限`);
    }
  }
  assert.ok(equipmentOf("eq_bulletproof")!.defense === 25);
  assert.ok(equipmentOf("eq_stun_gun")!.contraband);
});

test("老档补掷兼容：旧列沿用、力量种子确定、坏 flags 不崩", () => {
  const legacy = normalizeLegacyPlayer(
    { money: 500, flags: "坏json", knowledge: 66, charm: 44, physique: 55, agility: 77 },
    "seed-a",
  );
  assert.equal(legacy.stats.intelligence, 66);
  assert.equal(legacy.stats.charm, 44);
  assert.equal(legacy.stats.constitution, 55);
  assert.equal(legacy.stats.agility, 77);
  assert.ok(legacy.stats.strength >= 35 && legacy.stats.strength <= 65);
  assert.deepEqual(legacy.equipment, {});
  const again = seedPlayerStats("seed-a", { knowledge: 66, charm: 44, physique: 55, agility: 77 });
  assert.deepEqual(again, legacy.stats);
  const withStats = normalizeLegacyPlayer(
    {
      flags: JSON.stringify({
        stats: { strength: 80, agility: 70, constitution: 60, charm: 50, intelligence: 40, exp: { strength: 12 } },
        equipment: { head: 3, weapon: "x", bogus: 9 },
      }),
    },
    "seed-a",
  );
  assert.equal(withStats.stats.strength, 80);
  assert.equal(withStats.stats.exp.strength, 12);
  assert.deepEqual(withStats.equipment, { head: 3 });
});

test("派生公式与成长经验", () => {
  const d = derivedOf({ strength: 50, agility: 60, constitution: 50, charm: 65, intelligence: 40 }, 10, 5);
  assert.equal(d.attack, 40);
  assert.equal(d.defense, 20);
  assert.equal(d.maxHp, 160);
  assert.equal(d.initiative, 60);
  assert.equal(d.carryKg, 35);
  assert.equal(d.socialBonus, 3);
  assert.ok(d.moveFactor < 1);
  let state = seedPlayerStats("grow", {});
  const before = state.strength;
  const res = addStatExp(state, "strength", expForNext(before));
  assert.equal(res.gained, 1);
  assert.equal(res.state.strength, before + 1);
  assert.equal(state.strength, before, "纯函数不改入参");
  const capped = addStatExp({ ...state, strength: 100 }, "strength", 99999);
  assert.equal(capped.state.strength, 100);
  assert.equal(capped.gained, 0);
});

test("NPC 五维派生：确定性、年龄与职业修正", () => {
  const a = npcStatsOf("s", "npc_1", 30, "保安");
  assert.deepEqual(a, npcStatsOf("s", "npc_1", 30, "保安"));
  const clerk = npcStatsOf("s", "npc_1", 30, "店员");
  assert.ok(a.strength > clerk.strength, "保安力量应高于店员");
  const kid = npcStatsOf("s", "npc_2", 10, "学生");
  const adult = npcStatsOf("s", "npc_2", 30, "学生");
  assert.ok(kid.strength < adult.strength, "未成年力量应更低");
  const elder = npcStatsOf("s", "npc_3", 80, "退休教师");
  const mid = npcStatsOf("s", "npc_3", 40, "退休教师");
  assert.ok(elder.agility < mid.agility);
  assert.ok(elder.intelligence >= 30);
});

test("换装加成即时生效、耐久归零失效、套装加成", () => {
  const base = { strength: 50, agility: 50, constitution: 50, charm: 50, intelligence: 50 };
  const none = summarizeEquipment([]);
  assert.equal(effectiveStats(base, none).charm, 50);
  const dressed = summarizeEquipment([
    { slot: "head", itemId: "eq_cap_plain", durability: 80 },
    { slot: "torso", itemId: "eq_hoodie", durability: 80 },
    { slot: "legs", itemId: "eq_jeans_plain", durability: 80 },
  ]);
  // 街头套装 3 件：魅力 1+3+2 + 套装 2 = 8
  assert.equal(dressed.bonus.charm, 8);
  assert.equal(dressed.activeSets.length, 1);
  assert.equal(effectiveStats(base, dressed).charm, 58);
  const broken = summarizeEquipment([{ slot: "weapon", itemId: "eq_baseball_bat", durability: 0 }]);
  assert.equal(broken.attack, 0, "耐久归零武器不生效");
  const armed = summarizeEquipment([
    { slot: "weapon", itemId: "eq_baseball_bat", durability: 50 },
    { slot: "torso", itemId: "eq_protective_vest", durability: 50 },
  ]);
  assert.equal(armed.attack, 7);
  assert.equal(armed.defense, 10);
});

test("商店渠道：场景挂靠与片区档位", () => {
  const mall = equipmentStockAt("mall", "downtown");
  assert.ok(mall.some((d) => d.slot === "torso" && d.tier === 4), "市中心商场应有奢侈品");
  assert.ok(mall.some((d) => d.id === "eq_bulletproof"), "商场安保专柜售防弹衣");
  const village = equipmentStockAt("compound_shop", "liuxi");
  assert.ok(village.length > 0 && village.every((d) => d.tier === 1), "柳溪村只有普通货");
  assert.equal(equipmentStockAt("park", "downtown").length, 0, "公园没商店");
  const hardware = equipmentStockAt("supermarket", "oldtown");
  assert.ok(hardware.some((d) => d.id === "eq_kitchen_knife"), "超市五金区有菜刀");
});

test("拾取与偷窃渠道：确定性 loot 与治安链", () => {
  let found = 0;
  let total = 0;
  for (let s = 0; s < 20; s += 1) {
    for (let day = 0; day < 30; day += 3) {
      total += 1;
      const loot = pickupLootAt("seed", `scene_park_${s}`, day);
      if (loot) {
        found += 1;
        assert.equal(loot.item.tier, 1);
        assert.notEqual(loot.item.slot, "weapon");
        assert.deepEqual(pickupLootAt("seed", `scene_park_${s}`, day), loot, "同周期恒定");
      }
    }
  }
  assert.ok(found / total > 0.55 && found / total < 0.85, `拾取点 loot 率 ${found}/${total} 应约七成`);
  const steal = stealLootAt("seed", "scene_door_1", 5);
  assert.deepEqual(stealLootAt("seed", "scene_door_1", 5), steal);
  assert.ok(["head", "torso", "legs", "accessory"].includes(steal.item.slot));
  assert.ok(steal.durability > 0 && steal.durability <= steal.item.durabilityMax);
  const witnesses = stealWitnessCount("seed", "scene_door_1", 600);
  assert.ok(witnesses >= 0 && witnesses <= 2);
  const disposition = assessCrime(
    {
      id: "steal_test_1",
      kind: "burglary",
      label: "入室盗窃（测试）",
      districtId: "oldtown",
      sceneId: "scene_door_1",
      anchorId: "a_door",
      weapon: false,
      injuries: "none",
      stolenAmount: steal.item.price,
      timeMinute: 600,
      witnessCount: 2,
      notes: [],
    },
    getPoliceProfile("oldtown"),
    "seed",
  );
  assert.ok(["unreported", "dismissed", "registered", "active"].includes(disposition.status));
  assert.ok(disposition.note.length > 0);
});

test("耐久维修价与锻炼场景", () => {
  const def = equipmentOf("eq_hoodie")!;
  assert.equal(repairCost(def, def.durabilityMax), 0);
  const half = repairCost(def, Math.floor(def.durabilityMax / 2));
  assert.ok(half >= 10 && half < def.price);
  assert.ok(canRepairAt("commercial_street"));
  assert.ok(!canRepairAt("park"));
  assert.deepEqual(exerciseAt("stadium", "市体育场"), { ok: true, gym: false });
  assert.deepEqual(exerciseAt("commercial_street", "乐刻健身房"), { ok: true, gym: true });
  assert.equal(exerciseAt("mall", "万达广场").ok, false);
});
