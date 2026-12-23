import { test } from "node:test";
import assert from "node:assert/strict";
import {
  generateNpcProfile,
  generateResidentLightBase,
  mapAppearanceScore,
} from "../src/engine/npc/profile.ts";
import { glowOf } from "../src/engine/npc/presence.ts";
import { NPC_ROSTER, rosterSceneIndex } from "../src/content/npc-roster.ts";
import { hash32, mix32 } from "../src/engine/rng.ts";
import { normalizeLegacyPlayer, normalizeLegacySave } from "../src/engine/compat.ts";

test("金档尾部拉伸映射边界：79→79、80→80、82→85、84→90、86→95、封顶 95", () => {
  assert.equal(mapAppearanceScore(0), 0);
  assert.equal(mapAppearanceScore(69), 69);
  assert.equal(mapAppearanceScore(79), 79);
  assert.equal(mapAppearanceScore(80), 80);
  assert.equal(mapAppearanceScore(81), 83); // 80+round(2.5)=83（JS round .5 进位）
  assert.equal(mapAppearanceScore(82), 85);
  assert.equal(mapAppearanceScore(84), 90);
  assert.equal(mapAppearanceScore(86), 95);
  assert.equal(mapAppearanceScore(99), 95);
});

test("手写 NPC 同过映射：苏晚晴 86→95 金档，林晓雨 72 不变绿档", () => {
  const su = generateNpcProfile("any-seed", "npc_su", "university");
  assert.equal(su.appearanceScore, 95);
  assert.equal(glowOf(su.gender, su.age, su.appearanceScore), "gold");
  const suLight = generateResidentLightBase("any-seed", "npc_su", "university");
  assert.equal(suLight.appearanceScore, 95);
  const lin = generateNpcProfile("any-seed", "npc_lin", "oldtown");
  assert.equal(lin.appearanceScore, 72);
  assert.equal(glowOf(lin.gender, lin.age, lin.appearanceScore), "green");
});

test("完整档案与轻档案容貌分一致（同种子同人）", () => {
  for (const districtId of ["oldtown", "university", "downtown", "liuxi"]) {
    for (let i = 1; i <= 200; i += 1) {
      const npcId = `npc_${districtId}_${String(i).padStart(4, "0")}`;
      const full = generateNpcProfile("wave8-seed", npcId, districtId);
      const light = generateResidentLightBase("wave8-seed", npcId, districtId);
      assert.equal(light.appearanceScore, full.appearanceScore, npcId);
      assert.equal(light.name, full.name, npcId);
      assert.equal(light.age, full.age, npcId);
    }
  }
});

test("固定名单分布（Wave45）：重点525金蓝绿分档，18-30女性725人", () => {
  const eligible = NPC_ROSTER.filter((n) => n.gender === "f" && n.age >= 18 && n.age <= 30);
  assert.equal(eligible.length, 725);
  let green = 0;
  let blue = 0;
  let gold = 0;
  for (const n of eligible) {
    const glow = glowOf(n.gender, n.age, n.appearance);
    if (glow === "green") green += 1;
    else if (glow === "blue") blue += 1;
    else if (glow === "gold") gold += 1;
  }
  assert.equal(green + blue + gold, 525, "重点525人全部有彩光");
  // Wave50 容貌分档回调：绿315/蓝158/金52
  assert.equal(green, 315, `绿${green}`);
  assert.equal(blue, 158, `蓝${blue}`);
  assert.equal(gold, 52, `金档 ${gold}`);
});

test("mix32 无分配实现与旧 join 实现同输出", () => {
  const oldMix = (seed: string | number, ...parts: Array<string | number>): number => {
    const key = [String(seed), ...parts.map((p) => String(p))].join("|");
    let h = hash32(key);
    h ^= h >>> 16;
    h = Math.imul(h, 0x7feb352d);
    h ^= h >>> 15;
    h = Math.imul(h, 0x846ca68b);
    h ^= h >>> 16;
    return h >>> 0;
  };
  const cases: Array<[string | number, Array<string | number>]> = [
    ["seed", ["npc", "npc_downtown_0001"]],
    ["lj-abc", ["hangout", 3]],
    [42, []],
    ["s", [0, "x", 999]],
    ["", ["a"]],
  ];
  for (const [seed, parts] of cases) {
    assert.equal(mix32(seed, ...parts), oldMix(seed, ...parts));
  }
});

test("存档兼容基线：旧版玩家行形状回填不崩", () => {
  // Wave 1 之前形状：无 home/housing、数值缺失、flags 坏 JSON
  const legacy = normalizeLegacyPlayer({
    homeSceneId: null,
    housingId: null,
    money: null,
    energy: undefined,
    currentSceneId: "scene_deleted_old",
    gameMinute: null,
    flags: "{broken json",
  });
  assert.equal(legacy.homeSceneId, "scene_oldtown_rental");
  assert.ok(legacy.housingId.length > 0);
  assert.equal(legacy.money, 1200);
  assert.equal(legacy.energy, 80);
  assert.equal(legacy.currentSceneId, "scene_oldtown_street");
  assert.equal(legacy.gameMinute, 480);
  assert.deepEqual(legacy.flags, {});

  // 现行形状原样保留
  const current = normalizeLegacyPlayer({
    homeSceneId: "scene_oldtown_rental",
    housingId: "rental_1",
    money: 3456,
    energy: 55,
    satiety: 66,
    mood: 77,
    health: 88,
    reputation: 3,
    currentSceneId: "scene_univ_canteen",
    gameMinute: 12345,
    flags: JSON.stringify({ wanted: { caseId: 1 } }),
  });
  assert.equal(current.money, 3456);
  assert.equal(current.currentSceneId, "scene_univ_canteen");
  assert.deepEqual(current.flags, { wanted: { caseId: 1 } });

  assert.deepEqual(normalizeLegacySave({}), { adultMode: true, seed: "" });
  assert.deepEqual(normalizeLegacySave({ adultMode: 0, seed: "lj-x" }), {
    adultMode: false,
    seed: "lj-x",
  });
});

test("预索引（Wave45）：场景索引覆盖全部公共场景，查询不全表扫", () => {
  const index = rosterSceneIndex();
  assert.ok(index.size >= 870, `预索引场景数 ${index.size}`);
  assert.ok((index.get("scene_oldtown_street") ?? []).length > 0);
});
