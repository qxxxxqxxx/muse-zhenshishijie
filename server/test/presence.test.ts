import { test } from "node:test";
import assert from "node:assert/strict";
import { getScenePresence, glowOf } from "../src/engine/npc/presence.ts";
import { NPC_ROSTER, rosterOfDistrict } from "../src/content/npc-roster.ts";

const SEED = "presence-test-seed";
/** 第 day 天（0 = 周一）的 h:m，绝对分钟 */
const at = (day: number, h: number, m = 0): number => day * 1440 + h * 60 + m;

test("附近的人（Wave45）：在场=查固定名单轨迹表，无容量抽签，capacity=实际人数", () => {
  const res = getScenePresence(SEED, "scene_oldtown_street", at(2, 19, 30));
  assert.ok(res.people.length >= 1);
  assert.equal(res.capacity, res.people.length);
  assert.equal(res.ruleCapacity, 0);
  assert.equal(res.overflow, 0);
  assert.equal(res.presentCandidates, res.people.length);
  const ids = new Set(res.people.map((p) => p.npcId));
  assert.equal(ids.size, res.people.length, "在场名单无重复");
  const firstVisitor = res.people.findIndex((p) => !p.pinned);
  if (firstVisitor >= 0) {
    assert.ok(res.people.slice(firstVisitor).every((p) => !p.pinned), "当班/住户排在访客之前");
  }
  // 同分钟可复现、与存档 seed 无关（同一批固定名单）
  const again = getScenePresence("another-seed", "scene_oldtown_street", at(2, 19, 30));
  assert.deepEqual(again.people.map((p) => p.npcId), res.people.map((p) => p.npcId));
  // 不同星期同一时刻组合不同（周轨迹真实变化）
  const seen = new Set<string>();
  for (let day = 0; day < 7; day += 1) {
    seen.add(getScenePresence(SEED, "scene_oldtown_street", at(day, 19, 30)).people.map((p) => p.npcId).sort().join(","));
  }
  assert.ok(seen.size >= 4, `一周内同一时刻组合应变化，实际 ${seen.size} 种`);
});

test("附近的人（Wave45）：大学城便利店各时段有当班店员", () => {
  for (const h of [3, 10, 15, 20, 23]) {
    const res = getScenePresence(SEED, "scene_univ_convenience", at(0, h, 30));
    assert.ok(res.people.some((p) => p.pinned), `${h}点便利店应有当班店员`);
  }
});

test("附近的人（Wave45）：教室上课有人、午休减少、周末空；苏晚晴金档", () => {
  const morning = getScenePresence(SEED, "scene_univ_class_302", at(0, 10, 0));
  const afternoon = getScenePresence(SEED, "scene_univ_class_302", at(0, 15, 0));
  assert.ok(morning.people.length >= 50 && afternoon.people.length >= 50);
  const su = afternoon.people.find((p) => p.npcId === "npc_su");
  assert.ok(su, "苏晚晴下午在教室上课");
  assert.equal(su!.name, "苏晚晴");
  assert.equal(su!.appearanceScore, 95);
  assert.equal(su!.glow, "gold");
  assert.equal(su!.role, "学生");
  assert.ok(getScenePresence(SEED, "scene_univ_class_302", at(0, 12, 30)).people.length < morning.people.length / 3);
  assert.equal(getScenePresence(SEED, "scene_univ_class_302", at(5, 10, 0)).people.length, 0);
});

test("附近的人（Wave45）：宿舍深夜有人含苏晚晴；林晓雨晚间在家绿档", () => {
  const dormNight = getScenePresence(SEED, "scene_univ_dorm_3", at(0, 23, 0));
  assert.ok(dormNight.people.length >= 4);
  assert.ok(dormNight.people.some((p) => p.npcId === "npc_su"));
  const homeNight = getScenePresence(SEED, "scene_xingfuli_b3_502", at(0, 21, 0));
  const lin = homeNight.people.find((p) => p.npcId === "npc_lin");
  assert.ok(lin, "林晓雨晚间在家");
  assert.equal(lin!.role, "住户");
  assert.equal(lin!.pinned, true);
  assert.equal(lin!.appearanceScore, 72);
  assert.equal(lin!.glow, "green");
});

test("固定名单（Wave45）：6000人片区分工，大学城学生为主", () => {
  assert.equal(NPC_ROSTER.length, 6000);
  assert.equal(rosterOfDistrict("oldtown").length, 650);
  const uni = rosterOfDistrict("university");
  assert.equal(uni.length, 350);
  const students = uni.filter((n) => n.archetype === "student").length;
  assert.ok(students / uni.length > 0.6, `大学城学生占比 ${students}/${uni.length}`);
  for (const n of uni) {
    if (n.title === "大学生") assert.ok(n.age >= 18 && n.age <= 25, `大学生年龄 ${n.age}`);
  }
});

test("性能（Wave45）：预索引查询毫秒级", () => {
  getScenePresence(SEED, "scene_oldtown_street", at(3, 19, 0));
  const started = Date.now();
  for (let i = 0; i < 50; i += 1) {
    getScenePresence(SEED, "scene_oldtown_street", at(i % 7, 8 + (i % 12), i % 60));
  }
  const elapsed = Date.now() - started;
  assert.ok(elapsed < 2000, `50 次在场查询耗时 ${elapsed}ms`);
});

test("头像彩光：仅 18–30 岁女性容貌达标才有；70 绿 / 80 蓝 / 90 金；超过 30 岁无标记", () => {
  assert.equal(glowOf("f", 24, 69), null);
  assert.equal(glowOf("f", 24, 70), "green");
  assert.equal(glowOf("f", 24, 79), "green");
  assert.equal(glowOf("f", 24, 80), "blue");
  assert.equal(glowOf("f", 24, 89), "blue");
  assert.equal(glowOf("f", 24, 90), "gold");
  assert.equal(glowOf("f", 24, 100), "gold");
  assert.equal(glowOf("f", 30, 72), "green");
  assert.equal(glowOf("f", 31, 99), null);
  assert.equal(glowOf("f", 45, 95), null);
  assert.equal(glowOf("f", 17, 99), null);
  assert.equal(glowOf("m", 25, 99), null);

  const scenes = [
    "scene_oldtown_street",
    "scene_univ_convenience",
    "scene_univ_canteen",
    "scene_univ_class_302",
    "scene_xingfuli_gate",
  ];
  let glowSeen = 0;
  for (const scene of scenes) {
    for (let day = 0; day < 3; day += 1) {
      for (const h of [8, 12, 18, 21]) {
        const res = getScenePresence(SEED, scene, at(day, h, 15));
        for (const p of res.people) {
          assert.equal(p.focus, p.glow !== null, `focus/glow 不一致：${p.name}`);
          if (p.glow !== null) {
            glowSeen += 1;
            assert.equal(p.gender, "f");
            assert.ok(p.age >= 18 && p.age <= 30, `超过 30 岁不应有彩光：${p.name} ${p.age}`);
            if (p.glow === "gold") assert.ok(p.appearanceScore >= 90);
            else if (p.glow === "blue") assert.ok(p.appearanceScore >= 80 && p.appearanceScore < 90);
            else assert.ok(p.appearanceScore >= 70 && p.appearanceScore < 80);
          }
        }
      }
    }
  }
  assert.ok(glowSeen > 0, "应能见到彩光重点人物");
});
