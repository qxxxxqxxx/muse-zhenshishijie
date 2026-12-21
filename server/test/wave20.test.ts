import assert from "node:assert/strict";
import test from "node:test";
import {
  appearanceSlotOf,
  avatarIdOf,
  bgIdOf,
  eraNameOf,
  generateNpcProfile,
  generateResidentLightBase,
  nameEraOf,
  spriteIdOf,
} from "../src/engine/npc/profile.ts";
import { NAME_POOLS } from "../src/content/names.generated.ts";
import { SPRITE_ASSET_MANIFEST } from "../src/content/spriteManifest.ts";
import { BG_ASSET_MANIFEST, BG_ASSET_COUNT } from "../src/content/bgManifest.ts";
import { getScenePresence } from "../src/engine/npc/presence.ts";

test("年代映射：年龄→出生年代档（现年 2026）", () => {
  assert.equal(nameEraOf(76), "50"); // 1950
  assert.equal(nameEraOf(67), "50"); // 1959
  assert.equal(nameEraOf(66), "60"); // 1960
  assert.equal(nameEraOf(57), "60"); // 1969
  assert.equal(nameEraOf(56), "70");
  assert.equal(nameEraOf(46), "80");
  assert.equal(nameEraOf(36), "90");
  assert.equal(nameEraOf(26), "00");
  assert.equal(nameEraOf(16), "10");
  assert.equal(nameEraOf(6), "10"); // 2020 出生归 10 档
});

test("年代名：确定性、来自对应年代池或通用池、手写 NPC 不变、轻/完整档案一致", () => {
  const a = eraNameOf("seed-a", "npc_x1", "m", 66);
  assert.equal(a, eraNameOf("seed-a", "npc_x1", "m", 66));
  assert.ok(NAME_POOLS["60_m"]!.includes(a) || NAME_POOLS["通用_m"]!.includes(a), a);
  const young = eraNameOf("seed-a", "npc_x2", "f", 20);
  assert.ok(NAME_POOLS["00_f"]!.includes(young) || NAME_POOLS["通用_f"]!.includes(young), young);
  // 重抽 attempt 仍确定性
  assert.equal(eraNameOf("s", "n", "f", 40, 3), eraNameOf("s", "n", "f", 40, 3));

  assert.equal(generateNpcProfile("any", "npc_su", "university").name, "苏晚晴");
  assert.equal(generateNpcProfile("any", "npc_lin", "oldtown").name, "林晓雨");

  for (const [id, district] of [
    ["npc_res_oldtown_101", "oldtown"],
    ["npc_role_conv_1", "university"],
    ["npc_res_downtown_55", "downtown"],
  ] as const) {
    const light = generateResidentLightBase("seed-b", id, district);
    const full = generateNpcProfile("seed-b", id, district);
    assert.equal(light.name, full.name, id);
    assert.equal(light.age, full.age, id);
  }
});

test("年代感样本：60+ 与 20 岁名字池不重叠为主", () => {
  const oldPool = new Set([...NAME_POOLS["50_m"]!, ...NAME_POOLS["60_m"]!]);
  let youngInOld = 0;
  for (let i = 0; i < 200; i++) {
    if (oldPool.has(eraNameOf("seed-c", `npc_y${i}`, "m", 21))) youngInOld++;
  }
  // 通用池掺抽 15% 允许少量撞池，但不应大面积落入老年代池
  assert.ok(youngInOld < 60, `youngInOld=${youngInOld}`);
});

test("容貌分档槽位边界 69/60/59/40/39/70", () => {
  const slot = (score: number) => appearanceSlotOf("seed-d", "npc_tier", 25, score);
  assert.ok(slot(69) >= 1 && slot(69) <= 12, `69→${slot(69)}`);
  assert.ok(slot(60) >= 1 && slot(60) <= 12, `60→${slot(60)}`);
  assert.ok(slot(59) >= 13 && slot(59) <= 24, `59→${slot(59)}`);
  assert.ok(slot(40) >= 13 && slot(40) <= 24, `40→${slot(40)}`);
  assert.ok(slot(39) >= 25 && slot(39) <= 36, `39→${slot(39)}`);
  assert.ok(slot(1) >= 25 && slot(1) <= 36);
  // 70+ 高容貌填充（Wave 23）：25 岁 <30 用空白卡
  assert.equal(avatarIdOf("seed-d", "npc_tier", "f", 25, 70), "blankcard_70");
  assert.equal(spriteIdOf("seed-d", "npc_tier", "f", 25, 70), "blankcard_70");
  assert.equal(spriteIdOf("seed-d", "npc_tier", "f", 25, 95), "blankcard_90");
  // 头像与立绘同槽位
  const av = avatarIdOf("seed-d", "npc_tier", "f", 25, 55);
  const sp = spriteIdOf("seed-d", "npc_tier", "f", 25, 55);
  assert.equal(av.replace("av_", ""), sp.replace("sprite_", ""));
  assert.match(sp, /^sprite_f_23_29_(1[3-9]|2[0-4])$/);
});

test("未成年固定普通档；未评分成年伪分不落特别丑全员", () => {
  for (let i = 0; i < 50; i++) {
    const s = appearanceSlotOf("seed-e", `npc_kid${i}`, 12, 0);
    assert.ok(s >= 1 && s <= 12, `kid slot ${s}`);
  }
  const tiers = new Set<number>();
  for (let i = 0; i < 300; i++) {
    tiers.add(Math.floor((appearanceSlotOf("seed-e", `npc_man${i}`, 35, 0) - 1) / 12));
  }
  assert.ok(tiers.size >= 2, "未评分成年应跨档分布");
});

test("背景图 id：bg_01..bg_90 确定性", () => {
  for (let i = 0; i < 100; i++) {
    const id = bgIdOf("seed-f", `npc_bg${i}`);
    assert.match(id, /^bg_(0[1-9]|[1-8][0-9]|90)$/);
    assert.equal(id, bgIdOf("seed-f", `npc_bg${i}`));
  }
  assert.equal(BG_ASSET_COUNT, 90);
});

test("立绘/背景清单结构（条目待图片工人 manifest 同步）", () => {
  for (const [key, entry] of Object.entries(SPRITE_ASSET_MANIFEST)) {
    assert.match(key, /^sprite_[fm]_(0_11|12_14|15_17|18_22|23_29|30_39|40_49|50_59|60plus)_(0[1-9]|[12][0-9]|3[0-6])$/);
    assert.equal(entry.key, key);
    assert.equal(entry.mime, "image/png");
  }
  for (const [key, entry] of Object.entries(BG_ASSET_MANIFEST)) {
    assert.match(key, /^bg_(0[1-9]|[1-8][0-9]|90)$/);
    assert.equal(entry.key, key);
  }
});

test("同场景在场无重名（年代名去重）", () => {
  for (const sceneId of ["scene_univ_canteen", "scene_oldtown_street"]) {
    const res = getScenePresence("seed-g", sceneId, 600);
    const names = res.people.map((p) => p.name);
    assert.equal(new Set(names).size, names.length, `${sceneId}: ${names.join(",")}`);
    for (const p of res.people) {
      assert.match(p.bgId, /^bg_\d{2}$/);
      if (p.appearanceScore >= 70 && p.age < 30) assert.match(p.spriteId, /^blankcard_(70|80|90)$/);
      else if (p.appearanceScore >= 70) assert.match(p.spriteId, /^sprite30_[fm]_(70|80|90)_0[1-9]$/);
      else assert.match(p.spriteId, /^sprite_[fm]_/);
    }
  }
});
