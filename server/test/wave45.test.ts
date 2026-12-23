import { test } from "node:test";
import assert from "node:assert/strict";
import {
  NPC_ROSTER, npcDefOf, presentAt, blockAt, dayBlocksOf, trajectoryViewOf, probePopulation,
} from "../src/content/npc-roster.ts";
import { NPC_ROSTER_RAW, ROSTER_CHECKSUM } from "../src/content/npc-roster.generated.ts";
import { SCENES } from "../src/content/world.ts";
import { checksumOf } from "../src/engine/rng.ts";
import { getScenePresence } from "../src/engine/npc/presence.ts";

const keyNpcs = NPC_ROSTER.filter((n) => n.tier === "core" || n.tier === "key");
const commonNpcs = NPC_ROSTER.filter((n) => n.tier === "common" || n.tier === "coreCommon");

test("Wave45 名单规模：6000 人，重点525（核心240+模板285），普通5475，片区分工", () => {
  assert.equal(NPC_ROSTER.length, 6000);
  assert.equal(NPC_ROSTER.filter((n) => n.tier === "core").length, 240);
  assert.equal(NPC_ROSTER.filter((n) => n.tier === "key").length, 285);
  assert.equal(NPC_ROSTER.filter((n) => n.tier === "coreCommon").length, 172);
  assert.equal(NPC_ROSTER.filter((n) => n.tier === "common").length, 5303);
  const byDistrict: Record<string, number> = {};
  for (const n of NPC_ROSTER) byDistrict[n.districtId] = (byDistrict[n.districtId] ?? 0) + 1;
  assert.deepEqual(byDistrict, {
    downtown: 1350, binjiang: 1300, oldtown: 650, university: 350,
    anping: 975, linjiangtown: 825, liuxi: 550,
  });
  assert.equal(new Set(NPC_ROSTER.map((n) => n.id)).size, 6000, "id 唯一");
  assert.equal(new Set(NPC_ROSTER.map((n) => n.name)).size, 6000, "姓名唯一");
});

test("Wave45 重点口径：仅18-30岁容貌>69女性；其余全部普通人（含未成年装饰）", () => {
  for (const n of keyNpcs) {
    assert.equal(n.gender, "f", n.name);
    assert.ok(n.age >= 18 && n.age <= 30, `${n.name} ${n.age}`);
    assert.ok(n.appearance > 69, `${n.name} ${n.appearance}`);
    assert.equal(n.plotId, null, "重点剧情接口只留字段");
    assert.equal(n.plotStage, 0);
    assert.ok(typeof n.giftPref === "string" && n.giftPref.length > 0);
  }
  for (const n of commonNpcs) {
    assert.equal(n.giftPref, undefined, `${n.name} 普通人不设礼物偏好字段`);
    assert.equal(n.plotId, undefined, `${n.name} 普通人不设剧情字段`);
    assert.equal(n.plotStage, undefined);
    if (n.age < 18) assert.equal(n.appearance, 0, `${n.name} 未成年容貌0`);
    else assert.ok(n.appearance < 70, `${n.name} 普通成年容貌<70 实际${n.appearance}`);
  }
  const eligible = NPC_ROSTER.filter((n) => n.gender === "f" && n.age >= 18 && n.age <= 30);
  assert.ok(eligible.length >= 700 && eligible.length <= 750, `18-30女性 ${eligible.length}`);
  const ratio = keyNpcs.length / eligible.length;
  assert.ok(ratio >= 0.7 && ratio <= 0.75, `重点占该段 ${(ratio * 100).toFixed(1)}%`);
  const minors = NPC_ROSTER.filter((n) => n.age < 18);
  assert.ok(minors.length > 500, `未成年 ${minors.length} 人投放为普通装饰`);
  assert.ok(minors.every((n) => n.tier === "common"));
});

test("Wave45 人口结构审计：年龄/性别/容貌分布", () => {
  const band = (lo: number, hi: number) => NPC_ROSTER.filter((n) => n.age >= lo && n.age <= hi).length;
  assert.ok(band(18, 30) > band(0, 17), "18-30 为最大年轻段");
  const female = NPC_ROSTER.filter((n) => n.gender === "f").length / NPC_ROSTER.length;
  assert.ok(female > 0.48 && female < 0.56, `女性占比 ${female}`);
  const gold = keyNpcs.filter((n) => n.appearance >= 90).length;
  const blue = keyNpcs.filter((n) => n.appearance >= 80 && n.appearance < 90).length;
  const green = keyNpcs.filter((n) => n.appearance >= 70 && n.appearance < 80).length;
  assert.equal(gold + blue + green, 525);
  // Wave50 容貌分档回调：绿315（约60%）/蓝158（约30%）/金52（约10%）
  assert.equal(green, 315, `绿${green}`);
  assert.equal(blue, 158, `蓝${blue}`);
  assert.equal(gold, 52, `金${gold}`);
});

test("Wave45 checksum 可复算（生成器确定性种子冻结）", () => {
  assert.equal(checksumOf(JSON.stringify(NPC_ROSTER_RAW)), ROSTER_CHECKSUM);
});

test("Wave45 林晓雨/苏晚晴沿用旧 id 与住处", () => {
  const lin = npcDefOf("npc_lin")!;
  assert.equal(lin.name, "林晓雨");
  assert.equal(lin.homeAddress, "幸福里3栋502室");
  assert.equal(lin.homeSceneId, "scene_xingfuli_b3_502");
  assert.equal(lin.appearance, 72);
  const su = npcDefOf("npc_su")!;
  assert.equal(su.name, "苏晚晴");
  assert.equal(su.homeAddress, "临江大学3号宿舍楼412室");
  assert.equal(su.appearance, 95);
});

test("Wave45 住处精确栋层间、工作与常去为本片区真实场景", () => {
  for (const n of NPC_ROSTER) {
    assert.ok(/栋.*室$|宿舍.*室$/.test(n.homeAddress), `${n.name} 住址 ${n.homeAddress}`);
    assert.ok(SCENES[n.homeSceneId], `${n.name} homeScene`);
    if (n.workSceneId) {
      assert.ok(SCENES[n.workSceneId], `${n.name} workScene`);
      assert.equal(SCENES[n.workSceneId]!.districtId, n.districtId, `${n.name} 工作跨片区`);
    }
    for (const h of n.hangoutSceneIds) {
      assert.ok(SCENES[h], `${n.name} hangout`);
      assert.equal(SCENES[h]!.districtId, n.districtId, `${n.name} 常去跨片区`);
    }
  }
});

test("Wave45 周轨迹平铺：每人7天完整覆盖无空缺无重叠，落点本片区", () => {
  for (const n of NPC_ROSTER) {
    for (let weekday = 0; weekday < 7; weekday += 1) {
      const blocks = dayBlocksOf(n, weekday);
      let cursor = 0;
      for (const b of blocks) {
        assert.equal(b.from, cursor, `${n.name} 周${weekday} 轨迹空缺/重叠`);
        assert.ok(b.to > b.from);
        assert.equal(SCENES[b.sceneId]?.districtId, n.districtId, `${n.name} 轨迹跨片区 ${b.sceneId}`);
        cursor = b.to;
      }
      assert.equal(cursor, 1440, `${n.name} 周${weekday} 未平铺满天`);
    }
  }
});

test("Wave45 关系网：双向一致、同住住址一致、年龄关系合理、背景互提", () => {
  const INVERSE: Record<string, string> = {
    spouse: "spouse", parent: "child", child: "parent", sibling: "sibling", roommate: "roommate",
    lover: "lover", bestie: "bestie", brother: "brother", friend: "friend",
    colleague: "colleague", classmate: "classmate", neighbor: "neighbor", chess: "chess", ball: "ball",
  };
  const pairCount: Record<string, number> = {};
  for (const n of NPC_ROSTER) {
    for (const r of n.relations) {
      const other = npcDefOf(r.npcId)!;
      assert.ok(other, `${n.name} 关系对象不存在`);
      assert.ok(
        other.relations.some((x) => x.npcId === n.id && x.kind === INVERSE[r.kind]),
        `${n.name}-${other.name} ${r.kind} 双向不一致`,
      );
      if (["spouse", "roommate", "parent", "child"].includes(r.kind)) {
        assert.equal(n.homeAddress, other.homeAddress, `${n.name}-${other.name} 同住住址不一致`);
        assert.ok(n.background.includes(other.name), `${n.name} 背景未提 ${other.name}`);
      }
      if (r.kind === "spouse") assert.ok(Math.abs(n.age - other.age) <= 12, `${n.name} 配偶年龄差`);
      if (r.kind === "parent") {
        const diff = n.age - other.age;
        assert.ok(diff >= 18 && diff <= 55, `${n.name} 亲子年龄差 ${diff}`);
      }
      if (n.id < r.npcId) pairCount[r.kind] = (pairCount[r.kind] ?? 0) + 1;
    }
  }
  for (const kind of ["spouse", "parent", "roommate", "lover", "bestie", "brother", "friend", "colleague", "classmate", "neighbor", "chess", "ball"]) {
    assert.ok((pairCount[kind] ?? 0) >= 50, `${kind} 关系对数 ${pairCount[kind]}`);
  }
});

test("Wave45 轨迹联动同场景率：家人晚间/周末、社交关系", () => {
  const sameAt = (aId: string, bId: string, weekday: number, minute: number): boolean => {
    const a = blockAt(npcDefOf(aId)!, weekday, minute);
    const b = blockAt(npcDefOf(bId)!, weekday, minute);
    return !!a && !!b && a.sceneId === b.sceneId;
  };
  const pairsOf = (kinds: string[]): Array<[string, string]> => {
    const out: Array<[string, string]> = [];
    for (const n of NPC_ROSTER) {
      for (const r of n.relations) {
        if (kinds.includes(r.kind) && n.id < r.npcId) out.push([n.id, r.npcId]);
      }
    }
    return out;
  };
  const family = pairsOf(["spouse", "parent"]);
  const wedRate = family.filter(([a, b]) => sameAt(a, b, 2, 19 * 60)).length / family.length;
  const satRate = family.filter(([a, b]) => sameAt(a, b, 5, 15 * 60 + 30)).length / family.length;
  assert.ok(wedRate >= 0.4, `家人周三19:00同场景 ${(wedRate * 100).toFixed(1)}%`);
  assert.ok(satRate >= 0.3, `家人周六15:30同场景 ${(satRate * 100).toFixed(1)}%`);

  const socialSlots: Record<string, Array<[number, number]>> = {
    bestie: [[5, 15 * 60 + 30], [4, 19 * 60 + 30]],
    brother: [[4, 20 * 60], [5, 19 * 60 + 30]],
    friend: [[5, 19 * 60 + 30], [2, 19 * 60 + 30]],
    lover: [[2, 20 * 60], [5, 15 * 60 + 30], [4, 21 * 60]],
    colleague: [[1, 12 * 60 + 30], [3, 12 * 60 + 30]],
    classmate: [[2, 20 * 60], [5, 15 * 60 + 30]],
    neighbor: [[6, 16 * 60 + 30], [2, 20 * 60]],
    chess: [[1, 15 * 60], [5, 15 * 60]],
    ball: [[5, 17 * 60], [2, 19 * 60 + 30]],
  };
  for (const [kind, slots] of Object.entries(socialSlots)) {
    const pairs = pairsOf([kind]);
    const rate = pairs.filter(([a, b]) => slots.some(([w, m]) => sameAt(a, b, w, m))).length / pairs.length;
    assert.ok(rate >= (["colleague", "classmate", "neighbor"].includes(kind) ? 0.2 : kind === "friend" ? 0.25 : 0.3), `${kind} 联动同场景 ${(rate * 100).toFixed(1)}%（${pairs.length}对）`);
  }
});

test("Wave45 行踪显示：普通人无行踪、重点未遇见不显示、遇见后时段+地点当前高亮", () => {
  const key = keyNpcs[0]!;
  assert.equal(trajectoryViewOf(key, false, 2, 19 * 60), null, "未遇见不显示");
  const rows = trajectoryViewOf(key, true, 2, 19 * 60)!;
  assert.ok(rows.length >= 3);
  assert.equal(rows.filter((r) => r.current).length, 1, "当前时段高亮唯一");
  for (const row of rows) {
    assert.ok(!("activity" in row), "行踪无活动细节");
    assert.ok(!/\d+室/.test(row.sceneName), `行踪不暴露门牌 ${row.sceneName}`);
    assert.ok(SCENES[row.sceneId], "行踪地点可点击前往真实场景");
  }
  for (const n of commonNpcs.slice(0, 200)) {
    assert.equal(trajectoryViewOf(n, true, 2, 19 * 60), null, `${n.name} 普通人无行踪`);
  }
});

test("Wave45 在场=查轨迹表：与存档seed无关、私密在家不进房间、合租小屋0人", () => {
  const a = getScenePresence("seed-a", "scene_oldtown_street", 2 * 1440 + 19 * 60 + 30);
  const b = getScenePresence("seed-b", "scene_oldtown_street", 2 * 1440 + 19 * 60 + 30);
  assert.deepEqual(a.people.map((p) => p.npcId), b.people.map((p) => p.npcId), "不同存档同一批人");
  assert.equal(a.capacity, a.people.length);
  assert.equal(a.ruleCapacity, 0);
  assert.equal(a.overflow, 0);
  const expected = presentAt("scene_oldtown_street", 2, 19 * 60 + 30).map((e) => e.npc.id).sort();
  assert.deepEqual(a.people.map((p) => p.npcId).sort(), expected, "在场与轨迹查表一致");

  for (const minute of [480, 720, 1260, 2 * 1440 + 180]) {
    assert.equal(getScenePresence("s", "scene_oldtown_rental", minute).people.length, 0, "玩家合租小屋0人");
  }
  const linHome = getScenePresence("s", "scene_xingfuli_b3_502", 21 * 60);
  assert.ok(linHome.people.some((p) => p.npcId === "npc_lin" && p.pinned), "林晓雨晚间在家可见");
  const nonExact = NPC_ROSTER.find((n) => !n.homeExact && SCENES[n.homeSceneId]?.type === "residence_interior")!;
  const roomNight = presentAt(nonExact.homeSceneId, 2, 3 * 60);
  assert.ok(!roomNight.some((e) => e.npc.id === nonExact.id), "非exact住户深夜不在已建房间场景");
});

test("Wave45 人气探针对照§13与场景全覆盖", () => {
  const probe = probePopulation();
  const avgAt = (types: string[], samples: Array<[number, number]>): number => {
    const scenes = Object.values(SCENES).filter((s) => types.includes(s.type));
    let sum = 0;
    for (const scene of scenes) {
      for (const [weekday, minute] of samples) sum += presentAt(scene.id, weekday, minute).length;
    }
    return sum / scenes.length / samples.length;
  };
  const eveningStreet = avgAt(["commercial_street"], [[2, 1110], [2, 1170], [2, 1230]]);
  const eveningDownstairs = avgAt(["residential_building"], [[2, 1110], [2, 1170], [2, 1230]]);
  const satMall = avgAt(["mall"], [[5, 870], [5, 930], [5, 990], [5, 1050]]);
  const friNight = avgAt(["bar", "internet_cafe", "billiards"], [[4, 1290], [4, 1350], [4, 1410]]);
  assert.ok(eveningStreet >= 7 && eveningStreet <= 14, `晚商业街 ${eveningStreet.toFixed(1)} 目标~10`);
  assert.ok(eveningDownstairs >= 3 && eveningDownstairs <= 6.5, `晚楼下 ${eveningDownstairs.toFixed(1)} 目标~4`);
  assert.ok(satMall >= 10 && satMall <= 22, `周六商场 ${satMall.toFixed(1)} 目标~13（全市仅7商场）`);
  assert.ok(friNight >= 14 && friNight <= 26, `周五夜场 ${friNight.toFixed(1)} 目标~18`);
  assert.ok(probe.deepNightOut >= 150 && probe.deepNightOut <= 240, `深夜在外 ${probe.deepNightOut.toFixed(0)} 目标~190`);

  const publicScenes = Object.values(SCENES).filter((s) => s.type !== "residence_interior");
  const zero = publicScenes.filter((s) => (probe.sceneCoverage.get(s.id) ?? 0) === 0);
  assert.deepEqual(zero.map((s) => s.id), [], "公共场景零人清单为空");
  const covered = publicScenes.filter((s) => (probe.sceneCoverage.get(s.id) ?? 0) >= 7 / 336);
  assert.equal(covered.length, publicScenes.length, "每公共场景周内至少7个采样点有人");
});

test("Wave45 当班覆盖：便利店白天/深夜有店员、教室上课有人周末空、小学上课有师生", () => {
  const conveniences = Object.values(SCENES).filter((s) => s.type === "convenience_store");
  const dayStaffed = conveniences.filter((s) =>
    getScenePresence("s", s.id, 2 * 1440 + 600).people.some((p) => p.pinned)).length;
  assert.ok(dayStaffed / conveniences.length >= 0.85, `便利店周三10点有当班 ${dayStaffed}/${conveniences.length}`);
  const nightStaffed = conveniences.filter((s) =>
    getScenePresence("s", s.id, 2 * 1440 + 180).people.some((p) => p.pinned)).length;
  assert.ok(nightStaffed / conveniences.length >= 0.5, `便利店深夜有夜班 ${nightStaffed}/${conveniences.length}`);

  const classroom = getScenePresence("s", "scene_univ_class_302", 600);
  assert.ok(classroom.people.length >= 50, "教室上午上课有人");
  assert.ok(classroom.people.some((p) => p.role === "学生" && p.pinned));
  assert.equal(getScenePresence("s", "scene_univ_class_302", 5 * 1440 + 600).people.length, 0, "教室周六空");
  const lunch = getScenePresence("s", "scene_univ_class_302", 720);
  assert.ok(lunch.people.length < classroom.people.length / 3, "教室午休明显减少");

  const primary = Object.values(SCENES).find((s) => s.type === "primary_school")!;
  const school = getScenePresence("s", primary.id, 540);
  assert.ok(school.people.some((p) => p.age < 18), "小学有未成年学生");
  assert.ok(school.people.some((p) => p.role === "教师"), "小学有教师");
  const dormNight = getScenePresence("s", "scene_univ_dorm_3", 1380);
  assert.ok(dormNight.people.length >= 4, "宿舍深夜有人");
  assert.ok(dormNight.people.some((p) => p.npcId === "npc_su"));
});

test("Wave45 员工派生池：500人年龄趋近18-30，随机重点同口径（行踪/剧情框架）", async () => {
  const { employeePoolOf, EMPLOYEE_POOL_SIZE } = await import("../src/content/npc-roster.ts");
  const pool = employeePoolOf();
  assert.equal(pool.length, EMPLOYEE_POOL_SIZE);
  assert.equal(pool.length, 500);
  assert.equal(new Set(pool.map((n) => n.id)).size, 500);
  assert.ok(pool.every((n) => n.id.startsWith("npc_emp_")));
  const young = pool.filter((n) => n.age >= 18 && n.age <= 30).length;
  assert.ok(young / pool.length >= 0.65, `员工18-30占比 ${young}/500`);
  const keyEmployees = pool.filter((n) => n.tier === "key");
  assert.ok(keyEmployees.length >= 50, `员工重点 ${keyEmployees.length} 人`);
  for (const n of keyEmployees) {
    assert.equal(n.gender, "f");
    assert.ok(n.age >= 18 && n.age <= 30 && n.appearance > 69);
    assert.equal(n.plotId, null);
    assert.equal(n.plotStage, 0);
    assert.ok(trajectoryViewOf(n, true, 2, 19 * 60), "员工重点遇见后有行踪");
    assert.equal(trajectoryViewOf(n, false, 2, 19 * 60), null, "未遇见不显示");
  }
  for (const n of pool.filter((x) => x.tier === "common")) {
    assert.equal(n.plotId, undefined);
    assert.equal(trajectoryViewOf(n, true, 2, 19 * 60), null, "员工普通人无行踪");
  }
  // 员工池不进固定名单在场（总人口6000+500，名单仍6000）
  assert.equal(NPC_ROSTER.length, 6000);
  assert.ok(npcDefOf(pool[0]!.id), "npcDefOf 可解析员工派生 id");
});
