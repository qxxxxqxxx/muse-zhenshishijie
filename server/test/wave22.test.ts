import assert from "node:assert/strict";
import test from "node:test";
import { DEFAULT_HERO_SPRITE_ID, HERO_ASSET_MANIFEST, HERO_LOOKS } from "../src/content/heroManifest.ts";
import { defaultHeroFlags, heroLookOf, isHeroBgId, isHeroSpriteId } from "../src/engine/hero.ts";

test("Wave22 主角形象：10 形象清单齐全，默认普通人", () => {
  assert.equal(HERO_LOOKS.length, 10);
  assert.equal(DEFAULT_HERO_SPRITE_ID, "hero_04");
  assert.equal(HERO_LOOKS.find((h) => h.id === DEFAULT_HERO_SPRITE_ID)?.label, "普通人");
  for (const h of HERO_LOOKS) {
    const e = HERO_ASSET_MANIFEST[h.id];
    assert.ok(e, h.id);
    assert.equal(e.label, h.label);
    assert.match(e.sha256, /^[0-9a-f]{64}$/);
    assert.ok(e.bytes > 0);
  }
});

test("Wave22 旧档无形象 flags → 默认普通人+种子随机背景且固定", () => {
  const a = heroLookOf({}, "seed-a");
  assert.equal(a.heroSpriteId, "hero_04");
  assert.equal(a.heroLabel, "普通人");
  assert.ok(isHeroBgId(a.heroBgId));
  assert.deepEqual(heroLookOf({}, "seed-a"), a);
  assert.deepEqual(defaultHeroFlags("seed-a"), { heroSpriteId: "hero_04", heroBgId: a.heroBgId });
});

test("Wave22 已设置形象原样读出，非法值回退默认", () => {
  assert.deepEqual(heroLookOf({ heroSpriteId: "hero_03", heroBgId: "bg_90" }, "s"), {
    heroSpriteId: "hero_03",
    heroBgId: "bg_90",
    heroLabel: "肥宅",
  });
  const bad = heroLookOf({ heroSpriteId: "hero_99", heroBgId: "bg_00" }, "s");
  assert.equal(bad.heroSpriteId, "hero_04");
  assert.ok(isHeroBgId(bad.heroBgId));
  assert.equal(isHeroSpriteId("hero_10"), true);
  assert.equal(isHeroSpriteId("hero_11"), false);
  assert.equal(isHeroBgId("bg_01"), true);
  assert.equal(isHeroBgId("bg_91"), false);
});
