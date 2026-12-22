import assert from "node:assert/strict";
import test from "node:test";
import { avatarIdOf, highscoreImageIdOf, highscoreTierOf, spriteIdOf } from "../src/engine/npc/profile.ts";
import { HIGHSCORE_ASSET_MANIFEST, HIGHSCORE_EXPECTED_KEYS } from "../src/content/highscoreManifest.ts";

test("Wave23 高容貌档位边界 69/70/79/80/89/90", () => {
  assert.equal(highscoreTierOf(69), null);
  assert.equal(highscoreTierOf(70), 70);
  assert.equal(highscoreTierOf(79), 70);
  assert.equal(highscoreTierOf(80), 80);
  assert.equal(highscoreTierOf(89), 80);
  assert.equal(highscoreTierOf(90), 90);
  assert.equal(highscoreTierOf(100), 90);
  assert.equal(highscoreTierOf(0), null);
});

test("Wave23 年龄边界 29/30：<30 空白卡、≥30 立绘", () => {
  assert.equal(spriteIdOf("seed-h", "npc_h", "f", 29, 75), "blankcard_70");
  assert.equal(spriteIdOf("seed-h", "npc_h", "f", 29, 85), "blankcard_80");
  assert.equal(spriteIdOf("seed-h", "npc_h", "m", 18, 95), "blankcard_90");
  assert.match(spriteIdOf("seed-h", "npc_h", "f", 30, 75), /^sprite30_f_70_0[1-9]$/);
  assert.match(spriteIdOf("seed-h", "npc_h", "m", 30, 85), /^sprite30_m_80_0[1-9]$/);
  assert.match(spriteIdOf("seed-h", "npc_h", "f", 45, 92), /^sprite30_f_90_0[1-9]$/);
  // 头像与立绘同键（人物卡/对话统一）
  assert.equal(avatarIdOf("seed-h", "npc_h", "f", 29, 85), "blankcard_80");
  assert.equal(avatarIdOf("seed-h", "npc_h", "f", 35, 85), spriteIdOf("seed-h", "npc_h", "f", 35, 85));
});

test("Wave23 30+ 立绘档内 9 张种子覆盖且确定性", () => {
  const slots = new Set<string>();
  for (let i = 0; i < 300; i++) {
    const id = spriteIdOf("seed-h", `npc_h${i}`, i % 2 ? "f" : "m", 30 + (i % 35), 70 + (i % 30));
    assert.match(id, /^sprite30_[fm]_(70|80|90)_0[1-9]$/);
    assert.equal(id, spriteIdOf("seed-h", `npc_h${i}`, i % 2 ? "f" : "m", 30 + (i % 35), 70 + (i % 30)));
    slots.add(id.slice(-2));
  }
  assert.equal(slots.size, 9);
});

test("Wave23 <70 不入高容貌（Wave 30 起走普通人池）", () => {
  assert.match(spriteIdOf("seed-h", "npc_l", "f", 35, 69), /^ordinary_f_30_39_(0[1-9]|[12][0-9]|3[0-6])$/);
  assert.match(avatarIdOf("seed-h", "npc_l", "f", 35, 69), /^ordinary_f_30_39_/);
  assert.equal(highscoreImageIdOf("seed-h", "npc_l", "f", 35, 69), "");
  // 未评分（0 分）不误入高容貌
  assert.match(spriteIdOf("seed-h", "npc_l", "m", 40, 0), /^ordinary_m_40_49_/);
});

test("Wave23 清单结构：57 条与预期键集一致", () => {
  assert.equal(HIGHSCORE_EXPECTED_KEYS.length, 57);
  assert.deepEqual(Object.keys(HIGHSCORE_ASSET_MANIFEST).sort(), [...HIGHSCORE_EXPECTED_KEYS].sort());
  assert.equal(new Set(HIGHSCORE_EXPECTED_KEYS).size, 57);
  for (const [key, entry] of Object.entries(HIGHSCORE_ASSET_MANIFEST)) {
    assert.ok(HIGHSCORE_EXPECTED_KEYS.includes(key), key);
    assert.equal(entry.key, key);
    assert.equal(entry.mime, "image/png");
    assert.match(entry.sha256, /^[0-9a-f]{64}$/);
    assert.ok(entry.bytes > 0);
  }
});
