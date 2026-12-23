/**
 * Wave 44 地点瘦身：数量/结构、旧 sceneId 别名完整性、门禁祖先校验与
 * 按地点通行证、老存档惰性迁移（站位/住房/工作不丢）。
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  PLACE_NODE_BY_ID,
  SCENE_ALIASES,
  nodeOfScene,
  placeChildren,
  resolveSceneAlias,
} from "../src/content/places.ts";
import { SCENES } from "../src/content/world.ts";
import { checkAccess, passKey, placeIdOfScene } from "../src/content/access.ts";
import { migratePlayerFlags, needsWorldMigration, remapSceneIdsDeep } from "../src/engine/migrate.ts";
import { allListings } from "../src/engine/rent.ts";
import { housesForSale } from "../src/engine/life-deep.ts";

test("Wave44 数量：节点 4781→1290、场景 3498→1019（约1020）、L0–L5", () => {
  const nodes = Object.values(PLACE_NODE_BY_ID);
  assert.equal(nodes.length, 1290);
  assert.equal(Object.keys(SCENES).length, 1019);
  assert.deepEqual(
    [0, 1, 2, 3, 4, 5].map((l) => nodes.filter((n) => n.level === l).length),
    [1, 7, 410, 592, 140, 140],
  );
  assert.ok(nodes.every((n) => n.level <= 5));
  // 每场景恰挂一个节点
  const mounted = nodes.filter((n) => n.sceneId).map((n) => n.sceneId!);
  assert.equal(new Set(mounted).size, 1019);
  for (const sceneId of mounted) assert.ok(SCENES[sceneId], sceneId);
});

test("Wave44 结构：单场景容器/两场景容器/写字楼逐层公司/大学 6 场景", () => {
  const byType = (t: string) => Object.values(PLACE_NODE_BY_ID).filter((n) => n.level === 2 && n.type === t);
  for (const t of ["supermarket", "mall", "hotel", "library", "gov", "stadium"]) {
    for (const n of byType(t)) {
      assert.equal(placeChildren(n.id).length, 0, `${n.name} 应单场景`);
      assert.ok(n.sceneId, `${n.name} 应有场景`);
    }
  }
  for (const [t, types] of [
    ["hospital", ["hospital", "hospital_ward"]],
    ["school", ["school_gate"]],
    ["factory", ["factory", "factory_zone"]],
    ["logistics", ["logistics", "logistics_zone"]],
  ] as Array<[string, string[]]>) {
    for (const n of byType(t)) {
      const kids = placeChildren(n.id);
      assert.equal(kids.length, 2, `${n.name} 应两场景`);
      for (const type of types) assert.ok(kids.some((k) => k.type === type), `${n.name} 缺 ${type}`);
    }
  }
  // 写字楼：大堂 + 逐层公司（2层起每层一家，名称含楼层+公司）
  for (const n of byType("office_building")) {
    const kids = placeChildren(n.id);
    assert.ok(kids.length >= 5 && kids.length <= 7, `${n.name} 大堂+逐层公司 ${kids.length}`);
    assert.equal(kids.filter((k) => k.type === "office_lobby").length, 1, `${n.name} 大堂`);
    const floors = kids.filter((k) => k.type === "office");
    assert.equal(floors.length, kids.length - 1);
    floors.forEach((k, i) => {
      assert.ok(k.name.includes(`·${i + 2}层 `), `${k.name} 应含楼层与公司名`);
      assert.ok(SCENES[k.sceneId!], k.name);
    });
  }
  const university = PLACE_NODE_BY_ID["place_university_campus"]!;
  assert.deepEqual(
    placeChildren(university.id).map((k) => k.sceneId).sort(),
    [
      "scene_univ_canteen", "scene_univ_class_302", "scene_univ_dorm_3",
      "scene_univ_gate", "scene_university_gymnasium", "scene_university_library",
    ],
  );
});

test("Wave44 别名：目标全存活、源全删除、典型映射正确", () => {
  assert.equal(Object.keys(SCENE_ALIASES).length, 2679);
  for (const [oldId, target] of Object.entries(SCENE_ALIASES)) {
    assert.ok(SCENES[target], `${oldId} -> ${target} 目标不存在`);
    assert.ok(!SCENES[oldId], `${oldId} 源场景仍存在`);
    assert.equal(resolveSceneAlias(oldId), target);
  }
  // 房门→楼栋内、楼层相关→楼栋内、生鲜区→超市、教室→校园、垃圾点→门口
  assert.equal(
    resolveSceneAlias("scene_oldtown_compound1_b3_101"),
    "scene_xingfuli_b3_502",
  );
  assert.ok(SCENES[resolveSceneAlias("scene_binjiang_tinglan_supermarket_fresh")]!.type === "supermarket");
  assert.equal(resolveSceneAlias("scene_xingfuli_trash_point"), "scene_xingfuli_gate");
  assert.equal(resolveSceneAlias("scene_univ_road"), "scene_univ_gate");
  assert.equal(resolveSceneAlias("scene_university_dorm_5"), "scene_univ_dorm_3");
  const teaching = Object.keys(SCENE_ALIASES).find((id) => id.endsWith("_teaching"))!;
  assert.ok(["primary_school", "middle_school", "high_school", "vocational_school"]
    .includes(SCENES[resolveSceneAlias(teaching)]!.type));
});

test("Wave44 门禁：查祖先、按地点通行证、住该小区/工作地免登记、底商临街开放", () => {
  const base = {
    age: 22, minuteOfDay: 600, isWeekend: false, day: 5,
    passes: {} as Record<string, number>, homeSceneId: null as string | null,
    currentSceneId: "scene_oldtown_street", workSceneId: null as string | null,
  };
  const compound = Object.values(PLACE_NODE_BY_ID).find((n) => n.type === "compound")!;
  const kids = placeChildren(compound.id);
  const entrance = SCENES[kids.find((k) => k.type === "residential_building")!.sceneId!]!;
  const gate = SCENES[kids.find((k) => k.type === "residential_gate")!.sceneId!]!;
  const shop = SCENES[kids.find((k) => k.type === "convenience_store" || k.type === "compound_shop")!.sceneId!]!;
  // 门口开放、底商临街开放、楼下未登记拦截
  assert.equal(checkAccess(gate, base), null);
  assert.equal(checkAccess(shop, base), null);
  assert.ok(checkAccess(entrance, base)?.includes("登记"));
  // 本小区通行证放行；别的小区通行证不放行；旧片区证不放行
  const ownPass = { [passKey("compound", compound.id)]: 5 };
  assert.equal(checkAccess(entrance, { ...base, passes: ownPass }), null);
  const other = Object.values(PLACE_NODE_BY_ID).find((n) => n.type === "compound" && n.id !== compound.id)!;
  assert.ok(checkAccess(entrance, { ...base, passes: { [passKey("compound", other.id)]: 5 } }));
  assert.ok(checkAccess(entrance, { ...base, passes: { [`compound:${entrance.districtId}`]: 5 } }));
  // 住该小区免登记；住别的小区不免（废除有房全免）
  const roomOf = (compoundId: string) => {
    const building = placeChildren(compoundId).find((k) => k.type === "residential_building")!;
    const floor = placeChildren(building.id).find((k) => k.type === "building_floor")!;
    return placeChildren(floor.id).find((k) => k.type === "residence_interior")!.sceneId!;
  };
  const inside = roomOf(compound.id);
  assert.equal(checkAccess(entrance, { ...base, homeSceneId: inside }), null);
  const otherInside = roomOf(other.id);
  assert.ok(checkAccess(entrance, { ...base, homeSceneId: otherInside }));
  // 工作地在该地点免登记
  assert.equal(checkAccess(entrance, { ...base, workSceneId: gate.id }), null);
  // 学校：校门开放、校园要证；工厂：门口开放、厂区要证（修本体既 pass 又 gate）
  const school = Object.values(PLACE_NODE_BY_ID).find((n) => n.type === "school")!;
  const schoolKids = placeChildren(school.id);
  const schoolGate = SCENES[schoolKids.find((k) => k.type === "school_gate")!.sceneId!]!;
  const campus = SCENES[schoolKids.find((k) => k.type !== "school_gate")!.sceneId!]!;
  assert.equal(checkAccess(schoolGate, base), null);
  assert.ok(checkAccess(campus, base)?.includes("登记"));
  assert.equal(
    checkAccess(campus, { ...base, passes: { [passKey("campus", placeIdOfScene(campus.id)!)]: 5 } }),
    null,
  );
  const factory = Object.values(PLACE_NODE_BY_ID).find((n) => n.type === "factory")!;
  const factoryKids = placeChildren(factory.id);
  assert.equal(checkAccess(SCENES[factoryKids.find((k) => k.type === "factory")!.sceneId!]!, base), null);
  assert.ok(checkAccess(SCENES[factoryKids.find((k) => k.type === "factory_zone")!.sceneId!]!, base));
  // 大学食堂：时段内仍须校园证（祖先链）
  const canteen = SCENES["scene_univ_canteen"]!;
  assert.ok(checkAccess(canteen, { ...base, minuteOfDay: 12 * 60 })?.includes("登记"));
  assert.equal(checkAccess(canteen, {
    ...base, minuteOfDay: 12 * 60,
    passes: { [passKey("campus", "place_university_campus")]: 5 },
  }), null);
});

test("Wave44 迁移：flags 深别名、住房/工作不丢、旧片区证作废、幂等标记", () => {
  const flags: Record<string, unknown> = {
    lease: {
      compoundId: "place_oldtown_compound1", doorSceneId: "scene_oldtown_compound1_b3_301",
      doorName: "幸福里3栋301室", monthlyRent: 900,
    },
    ownedHome: { doorSceneId: "scene_oldtown_compound1_b1_101", doorName: "幸福里1栋101室", buyPrice: 500000 },
    employment: { professionId: "x", sceneId: "scene_university_dorm_5" },
    business: { professionId: "y", sceneId: "scene_binjiang_tinglan_supermarket_fresh" },
    pickupTaken: { scene_xingfuli_trash_point: 3 },
    accessPasses: { "compound:oldtown": 5, "compound:place_oldtown_compound1": 5 },
  };
  assert.ok(needsWorldMigration(flags));
  const next = migratePlayerFlags(flags);
  assert.equal(next.worldVersion, 3); // Wave49 升版（含 NPC 关系清零）
  assert.ok(!needsWorldMigration(next));
  const lease = next.lease as Record<string, unknown>;
  assert.equal(lease.doorSceneId, "scene_xingfuli_b3_502"); // 房门→3栋楼内
  assert.equal(lease.doorName, "幸福里3栋301室"); // 门牌文本保留
  assert.equal(lease.monthlyRent, 900); // 租约不动
  assert.ok(SCENES[(next.ownedHome as Record<string, unknown>).doorSceneId as string]);
  assert.equal((next.employment as Record<string, unknown>).sceneId, "scene_univ_dorm_3");
  assert.equal((next.business as Record<string, unknown>).sceneId, "scene_binjiang_tinglan_supermarket");
  assert.equal(next.pickupTaken, undefined, "Wave46 拾取系统已删，遗留 flags 迁移清理");
  assert.deepEqual(next.accessPasses, { "compound:place_oldtown_compound1": 5 });
  // 深别名不误伤普通文本
  assert.deepEqual(remapSceneIdsDeep({ note: "去幸福里看看", n: 1 }), { note: "去幸福里看看", n: 1 });
});

test("Wave44 房源：63 小区租房/买房全有房源，落点为楼栋内场景", () => {
  const rentals = allListings("seed-wave44", 10);
  assert.equal(new Set(rentals.map((l) => l.compoundId)).size, 63);
  for (const l of rentals) {
    assert.ok(SCENES[l.doorSceneId], l.id);
    assert.equal(SCENES[l.doorSceneId]!.type, "residence_interior");
    assert.ok(nodeOfScene(l.doorSceneId));
  }
  const houses = housesForSale("seed-wave44", 10);
  assert.equal(new Set(houses.map((h) => h.compoundId)).size, 63);
  for (const h of houses) assert.equal(SCENES[h.doorSceneId]!.type, "residence_interior");
});

test("Wave44 小区：门口南侧中央、底商环带固定位、栋/层/间精确地址", () => {
  const compounds = Object.values(PLACE_NODE_BY_ID).filter((n) => n.type === "compound");
  assert.equal(compounds.length, 63);
  const RING = new Set(["0.08,0.28", "0.08,0.55", "0.2,0.9", "0.8,0.9", "0.92,0.55"]);
  let buildings = 0;
  for (const c of compounds) {
    const kids = placeChildren(c.id);
    const gate = kids.find((k) => k.type === "residential_gate")!;
    assert.equal(`${gate.x},${gate.y}`, "0.5,0.92", `${c.name} 门口应在南侧中央`);
    const shops = kids.filter((k) => !["residential_gate", "residential_building"].includes(k.type));
    assert.ok(shops.length >= 2 && shops.length <= 5, `${c.name} 底商 ${shops.length} 间`);
    for (const shop of shops) {
      assert.ok(RING.has(`${shop.x},${shop.y}`), `${shop.name} 底商应在环带固定位 (${shop.x},${shop.y})`);
    }
    // 每栋：楼下(L3) → 楼层(L4) → 房间(L5)，名称精确到栋/层/间
    for (const building of kids.filter((k) => k.type === "residential_building")) {
      buildings += 1;
      assert.ok(/\d+栋楼下$/.test(building.name), building.name);
      const floors = placeChildren(building.id);
      assert.equal(floors.length, 1, `${building.name} 楼层节点`);
      assert.ok(/\d+栋\d+层$/.test(floors[0]!.name), floors[0]!.name);
      const rooms = placeChildren(floors[0]!.id);
      assert.equal(rooms.length, 1, `${floors[0]!.name} 房间`);
      assert.ok(/\d+栋\d+室$/.test(rooms[0]!.name), rooms[0]!.name);
      assert.equal(SCENES[rooms[0]!.sceneId!]!.type, "residence_interior");
    }
  }
  assert.equal(buildings, 140);
});
