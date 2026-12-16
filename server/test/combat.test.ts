/** Wave 13 回合制战斗与伤势医疗测试：确定性回放/先手命中暴击/技能/NPC AI/抢劫结算/伤势/治安回写口径 */
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  combatRound,
  createCombat,
  injuryAfterDay,
  injuryGradeOf,
  isHospitalSceneType,
  makeInjury,
  mergeInjury,
  normalizeCombatState,
  normalizeInjury,
  npcChooseAction,
  playerOf,
  type CombatState,
} from "../src/engine/combat.ts";
import { assessCrime, getPoliceProfile, scoreSeverity } from "../src/engine/story/police.ts";
import type { FiveStats } from "../src/engine/stats.ts";

const stats = (over: Partial<FiveStats> = {}): FiveStats => ({
  strength: 60, agility: 60, constitution: 60, charm: 55, intelligence: 50, ...over,
});

function makeCombat(seed = "combat-test", over: Record<string, unknown> = {}): CombatState {
  return createCombat({
    id: "c1",
    kind: "assault",
    sceneId: "scene_oldtown_street",
    sceneName: "站前商业街",
    districtId: "oldtown",
    startedMinute: 600,
    seed,
    player: { id: "player", name: "陈默", stats: stats(), energy: 100, cash: 500 },
    enemies: [
      { id: "npc_a", name: "阿强", age: 30, title: "店员", stats: stats({ strength: 45, agility: 40, constitution: 45 }), cash: 300 },
    ],
    ...over,
  } as Parameters<typeof createCombat>[0]);
}

function playToEnd(state: CombatState, action: "attack" | "heavy" = "attack"): CombatState {
  let s = state;
  for (let i = 0; i < 40 && s.phase === "active"; i += 1) {
    s = combatRound(s, { action });
  }
  return s;
}

test("创建战斗：先手按敏捷、多对一上限 3、未成年硬拦截", () => {
  const s = makeCombat();
  assert.equal(s.turnOrder[0], "player"); // 玩家敏捷 60 > 对方 40
  assert.equal(s.phase, "active");
  assert.throws(
    () =>
      createCombat({
        id: "x", kind: "assault", sceneId: "s", sceneName: "s", districtId: "oldtown",
        startedMinute: 0, seed: "x",
        player: { id: "player", name: "你", stats: stats() },
        enemies: [{ id: "kid", name: "小孩", age: 12, stats: stats() }],
      }),
    /未成年/,
  );
  const many = createCombat({
    id: "y", kind: "assault", sceneId: "s", sceneName: "s", districtId: "oldtown",
    startedMinute: 0, seed: "y",
    player: { id: "player", name: "你", stats: stats() },
    enemies: [1, 2, 3, 4].map((i) => ({ id: `n${i}`, name: `人${i}`, age: 30, stats: stats() })),
  });
  assert.equal(many.combatants.length, 4); // 玩家 + 3
});

test("确定性回放：同种子同选择，日志与结果完全一致；落库归一化可续打", () => {
  const a = playToEnd(makeCombat("replay-seed"));
  const b = playToEnd(makeCombat("replay-seed"));
  assert.deepEqual(a.log, b.log);
  assert.equal(a.outcome, b.outcome);
  assert.equal(playerOf(a).hp, playerOf(b).hp);
  const restored = normalizeCombatState(JSON.parse(JSON.stringify(makeCombat("replay-seed"))));
  assert.ok(restored);
  const continued = playToEnd(restored!);
  assert.deepEqual(continued.log, a.log);
  assert.equal(normalizeCombatState(null), null);
  assert.equal(normalizeCombatState({ bad: true }), null);
  assert.equal(normalizeCombatState("旧存档无此字段"), null);
});

test("战斗能打完：强打弱胜利，伤害/精力/回合推进合理", () => {
  const s = playToEnd(makeCombat("win-seed"));
  assert.equal(s.phase, "finished");
  assert.ok(["victory", "enemy_fled"].includes(s.outcome), s.outcome);
  assert.ok(s.round <= 12, `回合 ${s.round}`);
  assert.ok(playerOf(s).damageDealt > 0);
  assert.ok(playerOf(s).energy < 100);
  assert.ok(s.log.length > 3);
});

test("技能：格挡回精力、闪避降命中、威慑/夺械/逃跑可触发", () => {
  // 格挡
  let s = makeCombat("block-seed");
  const before = playerOf(s).energy;
  s = combatRound(s, { action: "block" });
  assert.ok(s.log.some((l) => l.action === "block" && l.actorId === "player"));
  assert.ok(playerOf(s).energy >= before - 5);
  // 闪避
  s = combatRound(makeCombat("dodge-seed"), { action: "dodge" });
  assert.ok(s.log.some((l) => l.action === "dodge"));
  // 威慑：高魅力打胆小低体质，多次种子应有吓退
  let intimidated = 0;
  for (let i = 0; i < 30; i += 1) {
    const c = createCombat({
      id: "i", kind: "robbery", sceneId: "s", sceneName: "s", districtId: "oldtown",
      startedMinute: 0, seed: `intimidate-${i}`,
      player: { id: "player", name: "你", stats: stats({ charm: 95 }), weaponAttack: 13, weaponName: "开山刀", energy: 100 },
      enemies: [{ id: "n", name: "店员", age: 25, stats: stats({ constitution: 30 }), personality: "coward", cash: 200 }],
    });
    const after = combatRound(c, { action: "intimidate" });
    if (after.outcome === "enemy_fled") intimidated += 1;
  }
  assert.ok(intimidated >= 5, `威慑成功 ${intimidated}/30`);
  // 夺械：对方持械，多次种子应有缴械成功且攻击下降
  let disarmed = 0;
  for (let i = 0; i < 30; i += 1) {
    const c = createCombat({
      id: "d", kind: "assault", sceneId: "s", sceneName: "s", districtId: "oldtown",
      startedMinute: 0, seed: `disarm-${i}`,
      player: { id: "player", name: "你", stats: stats({ agility: 90, strength: 85 }), energy: 100 },
      enemies: [{ id: "n", name: "保安", age: 35, title: "保安", stats: stats({ agility: 40 }), weaponAttack: 9, weaponName: "安保甩棍" }],
    });
    const after = combatRound(c, { action: "disarm" });
    const enemy = after.combatants.find((x) => x.id === "n")!;
    if (enemy.disarmed) {
      disarmed += 1;
      assert.equal(enemy.weaponAttack, 0);
    }
  }
  assert.ok(disarmed >= 5, `夺械成功 ${disarmed}/30`);
  // 逃跑：高敏捷多次种子应有成功
  let fled = 0;
  for (let i = 0; i < 30; i += 1) {
    const c = makeCombat(`flee-${i}`, {
      player: { id: "player", name: "陈默", stats: stats({ agility: 95 }), energy: 100 },
    });
    if (combatRound(c, { action: "flee" }).outcome === "fled") fled += 1;
  }
  assert.ok(fled >= 10, `逃跑成功 ${fled}/30`);
});

test("命中/暴击/重击：大样本有暴击，重击平均伤害高于普攻", () => {
  let crits = 0;
  let hits = 0;
  let heavyDamage = 0;
  let heavyHits = 0;
  let normalDamage = 0;
  let normalHits = 0;
  for (let i = 0; i < 60; i += 1) {
    const s = playToEnd(makeCombat(`crit-${i}`), i % 2 ? "heavy" : "attack");
    for (const l of s.log) {
      if (l.actorId !== "player" || !l.hit) continue;
      hits += 1;
      if (l.crit) crits += 1;
      if (l.action === "heavy") { heavyDamage += l.damage; heavyHits += 1; }
      if (l.action === "attack") { normalDamage += l.damage; normalHits += 1; }
    }
  }
  assert.ok(hits > 100);
  assert.ok(crits > 0, "应有暴击");
  assert.ok(heavyHits > 0 && normalHits > 0);
  assert.ok(heavyDamage / heavyHits > normalDamage / normalHits, "重击均伤应更高");
});

test("NPC AI：残血胆小倾向逃跑，优势时倾向重击", () => {
  let fleeChoices = 0;
  let heavyChoices = 0;
  for (let i = 0; i < 40; i += 1) {
    const weak = makeCombat(`ai-weak-${i}`, {
      enemies: [{ id: "npc_a", name: "阿强", age: 30, stats: stats({ strength: 40 }), personality: "coward", cash: 100 }],
    });
    const npc = weak.combatants.find((c) => c.id === "npc_a")!;
    npc.hp = Math.round(npc.maxHp * 0.15);
    if (npcChooseAction(weak, npc).action === "flee") fleeChoices += 1;

    const strong = makeCombat(`ai-strong-${i}`, {
      player: { id: "player", name: "陈默", stats: stats({ constitution: 30 }), energy: 100 },
      enemies: [{ id: "npc_a", name: "壮汉", age: 32, stats: stats({ strength: 90, constitution: 80 }), personality: "brave" }],
    });
    const npc2 = strong.combatants.find((c) => c.id === "npc_a")!;
    npc2.energy = 100;
    if (npcChooseAction(strong, npc2).action === "heavy") heavyChoices += 1;
  }
  assert.ok(fleeChoices >= 15, `残血逃跑选择 ${fleeChoices}/40`);
  assert.ok(heavyChoices >= 5, `优势重击选择 ${heavyChoices}/40`);
});

test("抢劫结算口径：胜利得全部现金，吓退得四成，打人无 loot", () => {
  const rob = playToEnd(
    createCombat({
      id: "r", kind: "robbery", sceneId: "s", sceneName: "s", districtId: "oldtown",
      startedMinute: 0, seed: "rob-win",
      player: { id: "player", name: "你", stats: stats({ strength: 90, agility: 80 }), weaponAttack: 13, weaponName: "开山刀", energy: 100 },
      enemies: [{ id: "n", name: "店员", age: 28, stats: stats({ strength: 35, constitution: 35, agility: 35 }), personality: "brave", cash: 437 }],
    }),
  );
  assert.equal(rob.outcome, "victory");
  assert.equal(rob.lootCash, 437);
  const assault = playToEnd(makeCombat("assault-loot"));
  assert.equal(assault.lootCash, 0);
});

test("伤势分级/恢复/合并/医院判定", () => {
  assert.equal(injuryGradeOf(0.9, 5, false), "none");
  assert.equal(injuryGradeOf(0.5, 30, false), "light");
  assert.equal(injuryGradeOf(0.25, 40, false), "serious");
  assert.equal(injuryGradeOf(0.05, 90, true), "fracture");
  assert.equal(injuryGradeOf(0.05, 40, true), "serious");
  const light = makeInjury("light", 3);
  assert.equal(light.recoverDay, 5);
  assert.ok(light.workFactor < 1 && light.moveFactor > 1 && light.energyRecoveryFactor < 1);
  assert.equal(injuryAfterDay(light, 4)?.grade, "light");
  assert.equal(injuryAfterDay(light, 5), null);
  const merged = mergeInjury(light, makeInjury("fracture", 4));
  assert.equal(merged.grade, "fracture");
  assert.equal(merged.recoverDay, 14);
  assert.equal(normalizeInjury({ grade: "light", sinceDay: 1, recoverDay: 3 })?.label, "轻伤");
  assert.equal(normalizeInjury({ grade: "bad" }), null);
  assert.equal(normalizeInjury(null), null);
  assert.ok(isHospitalSceneType("hospital"));
  assert.ok(!isHospitalSceneType("mall"));
});

test("治安回写口径：持械抢劫+昏迷严重度高于徒手打人，违禁标记进 notes", () => {
  const base = {
    id: "combat_x", districtId: "oldtown", sceneId: "scene_oldtown_street", anchorId: "a",
    victimNpcId: "npc_a", timeMinute: 600, witnessCount: 2,
  };
  const assault = scoreSeverity({
    ...base, kind: "assault", label: "伤人", weapon: false, injuries: "light", stolenAmount: 0, notes: [],
  });
  const robbery = scoreSeverity({
    ...base, kind: "robbery", label: "持违禁武器抢劫", weapon: true, injuries: "serious",
    stolenAmount: 437, notes: ["victim_unconscious", "contraband_weapon", "left_evidence"],
  });
  assert.ok(robbery.severity > assault.severity + 30, `${robbery.severity} vs ${assault.severity}`);
  const disposition = assessCrime(
    { ...base, kind: "robbery", label: "抢劫", weapon: true, injuries: "serious", stolenAmount: 437, notes: ["victim_unconscious"] },
    getPoliceProfile("oldtown"),
    "combat-police-seed",
  );
  assert.ok(disposition.severity >= 45);
  assert.ok(["major", "severe"].includes(disposition.tier));
});
