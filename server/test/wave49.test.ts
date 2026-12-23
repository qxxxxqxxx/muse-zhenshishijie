/**
 * Wave 49 清理验收：死代码/死载荷删除、老存档迁移全链
 * （Wave43 存档形状 fixture → v3：站位/住房/工作/钱不丢、旧关系清零、
 * 林晓雨/苏晚晴保留、幂等）、最终数量审计锚点。
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import {
  migratePlayerFlags,
  needsWorldMigration,
  npcIdsToClear,
  WORLD_VERSION,
} from "../src/engine/migrate.ts";
import { resolveSceneAlias, PLACE_NODE_BY_ID } from "../src/content/places.ts";
import { SCENES } from "../src/content/world.ts";
import {
  NPC_ROSTER,
  NPC_BY_ID,
  employeePoolOf,
  isRosterOrDerivedNpcId,
} from "../src/content/npc-roster.ts";

const actionsSrc = readFileSync(new URL("../src/actions.ts", import.meta.url), "utf8");
const appSrc = readFileSync(new URL("../../client/src/App.tsx", import.meta.url), "utf8");

test("Wave49 死载荷已删：旧地图组件文件、三个死 action、客户端拉取", () => {
  for (const f of ["CityMap.tsx", "DistrictMap.tsx", "mapFallback.tsx"]) {
    assert.ok(!existsSync(new URL(`../../client/src/map/${f}`, import.meta.url)), `${f} 应已删除`);
  }
  for (const name of ["getCityMap", "getDistrictMap", "listTravelOptions"]) {
    assert.ok(!actionsSrc.includes(`  ${name}: defineAction`), `${name} 应已删除`);
    assert.ok(!appSrc.includes(`api.${name}`), `客户端不应再调用 ${name}`);
  }
  // actions 总数：Wave43 基线 114 → Wave48 108 → Wave49 105 → Wave50 111（银行/图书馆 +6）
  assert.equal((actionsSrc.match(/: defineAction\(\{/g) ?? []).length, 111);
  // 迁移清零接线在读档路径上
  assert.ok(actionsSrc.includes("npcIdsToClear("), "NPC 清零应接线");
  assert.ok(actionsSrc.includes("isRosterOrDerivedNpcId"), "保留口径应接线");
});

test("Wave49 老存档迁移全链：Wave43 fixture → 站位/住房/工作/钱不丢", () => {
  // Wave43 形状：站位在已删子场景、租约门牌旧 sceneId、工作在已删宿舍场景、
  // 创业员工派生 id、战斗/通缉遗留 flags、按片区通行证
  const player = {
    currentSceneId: "scene_binjiang_tinglan_supermarket_fresh",
    homeSceneId: "scene_oldtown_compound1_b3_301",
    money: 12345,
    flags: {
      lease: {
        compoundId: "place_oldtown_compound1",
        doorSceneId: "scene_oldtown_compound1_b3_301",
        doorName: "幸福里3栋301室",
        monthlyRent: 900,
        landlordNpcId: "npc_landlord_place_oldtown_compound1",
        roommate: { npcId: "npc_roommate_place_oldtown_compound1_0_0", name: "合租者" },
      },
      employment: { professionId: "teacher", sceneId: "scene_university_dorm_5", monthlySalary: 6000 },
      business: {
        professionId: "cafe",
        sceneId: "scene_binjiang_tinglan_supermarket_fresh",
        employees: [{ npcId: "npc_emp_1_10_0_12345", name: "员工甲" }],
      },
      combat: { phase: "active" },
      wanted: { level: 3 },
      detainedUntilDay: 9,
      equipment: { weapon: "旧武器", head: "帽子" },
      accessPasses: { "compound:oldtown": 5, "compound:place_oldtown_compound1": 5 },
    } as Record<string, unknown>,
  };
  assert.ok(needsWorldMigration(player.flags));
  // 站位/住处别名落到现存场景
  assert.ok(SCENES[resolveSceneAlias(player.currentSceneId)], "站位迁移后场景存在");
  assert.ok(SCENES[resolveSceneAlias(player.homeSceneId)], "住处迁移后场景存在");

  const next = migratePlayerFlags(player.flags);
  assert.equal(next.worldVersion, WORLD_VERSION);
  assert.equal(WORLD_VERSION, 3);
  const lease = next.lease as Record<string, unknown>;
  assert.equal(lease.doorName, "幸福里3栋301室", "门牌文本保留");
  assert.equal(lease.monthlyRent, 900, "租约不丢");
  assert.ok(SCENES[lease.doorSceneId as string], "住房场景迁移后存在");
  const employment = next.employment as Record<string, unknown>;
  assert.ok(SCENES[employment.sceneId as string], "工作地点迁移后存在");
  assert.equal(employment.monthlySalary, 6000, "工作不丢");
  const business = next.business as Record<string, unknown>;
  assert.ok(SCENES[business.sceneId as string], "创业地点迁移后存在");
  assert.equal(player.money, 12345, "钱不在 flags 迁移范围、不动");
  // 删除系统遗留清零、旧片区证作废、按地点证保留
  for (const k of ["combat", "wanted", "detainedUntilDay"]) assert.ok(!(k in next), k);
  assert.deepEqual(next.equipment, { head: "帽子" });
  assert.deepEqual(next.accessPasses, { "compound:place_oldtown_compound1": 5 });
  // 幂等：再迁移一遍结果不变
  assert.deepEqual(migratePlayerFlags(next), next);
  assert.ok(!needsWorldMigration(next));
});

test("Wave49 NPC 关系清零：旧生成式清零，林晓雨/苏晚晴/派生/名单内保留，幂等", () => {
  const rosterSample = NPC_ROSTER.find((n) => n.tier === "key")!.id;
  const rows = [
    { npcId: "npc_lin", affection: 42 }, // 林晓雨沿用旧 id
    { npcId: "npc_su", affection: 37 }, // 苏晚晴沿用旧 id
    { npcId: rosterSample, affection: 10 }, // 名单内
    { npcId: "npc_landlord_place_oldtown_compound1", affection: 5 },
    { npcId: "npc_roommate_place_oldtown_compound1_0_0", affection: 8 },
    { npcId: "npc_emp_1_10_0_12345", affection: 3 }, // 创业员工
    { npcId: "npc_emp_0001", affection: 1 }, // 员工池
    { npcId: "npc_oldtown_shopkeeper_7", affection: 99 }, // 旧岗位生成式
    { npcId: "npc_resident_seed_50001", affection: 88 }, // 5 万抽签居民
    { npcId: "npc_univ_roommate", affection: 66 }, // 旧手写宿舍 id（不在名单）
    { npcId: "npc_role_conv_3", affection: 55 },
  ];
  const clear = npcIdsToClear(rows.map((r) => r.npcId), isRosterOrDerivedNpcId);
  assert.deepEqual(clear.sort(), [
    "npc_oldtown_shopkeeper_7",
    "npc_resident_seed_50001",
    "npc_role_conv_3",
    "npc_univ_roommate",
  ]);
  const kept = rows.filter((r) => !clear.includes(r.npcId));
  assert.equal(kept.find((r) => r.npcId === "npc_lin")!.affection, 42, "林晓雨好感保留");
  assert.equal(kept.find((r) => r.npcId === "npc_su")!.affection, 37, "苏晚晴好感保留");
  assert.ok(NPC_BY_ID.has("npc_lin") && NPC_BY_ID.has("npc_su"), "两人都在固定名单");
  // 幂等：清零后再跑无可清
  assert.deepEqual(npcIdsToClear(kept.map((r) => r.npcId), isRosterOrDerivedNpcId), []);
});

test("Wave49 最终数量锚点：地点 1290/1019、名单 6000+500、重点 525/普通 5475/员工重点 126", () => {
  assert.equal(Object.keys(PLACE_NODE_BY_ID).length, 1290);
  assert.equal(Object.keys(SCENES).length, 1019);
  assert.equal(Object.values(SCENES).filter((s) => s.type !== "residence_interior").length, 878);
  assert.equal(NPC_ROSTER.length, 6000);
  const key = NPC_ROSTER.filter((n) => n.tier === "core" || n.tier === "key");
  assert.equal(key.length, 525);
  assert.equal(NPC_ROSTER.length - key.length, 5475);
  assert.ok(key.every((n) => n.gender === "f" && n.age >= 18 && n.age <= 30 && n.appearance > 69));
  assert.ok(NPC_ROSTER.filter((n) => n.age < 18).every((n) => n.tier !== "core" && n.tier !== "key"));
  assert.ok(NPC_ROSTER.every((n) => !n.plotId), "正式剧情内容后置，plotId 全空");
  const emp = employeePoolOf();
  assert.equal(emp.length, 500);
  assert.equal(
    emp.filter((n) => n.gender === "f" && n.age >= 18 && n.age <= 30 && n.appearance > 69).length,
    126,
  );
  // 关系网双向一致（全量边）
  let asym = 0;
  for (const n of NPC_ROSTER) {
    for (const r of n.relations) {
      const other = NPC_BY_ID.get(r.npcId);
      if (!other || !other.relations.some((x) => x.npcId === n.id)) asym += 1;
    }
  }
  assert.equal(asym, 0, "关系网应双向一致");
});
