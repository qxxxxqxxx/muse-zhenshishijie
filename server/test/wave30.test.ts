import assert from "node:assert/strict";
import test from "node:test";
import {
  AGE_BAND_IDS,
  avatarIdOf,
  ordinaryImageIdOf,
  ordinaryPoolSize,
  spriteIdOf,
} from "../src/engine/npc/profile.ts";
import {
  ORDINARY_ASSET_MANIFEST,
  ORDINARY_EXPECTED_KEYS,
  ordinaryBandPoolSize,
} from "../src/content/ordinaryManifest.ts";

test("Wave30 边界 69/70：<70 普通人池、≥70 高容貌不变", () => {
  assert.match(spriteIdOf("seed-o", "npc_o", "f", 35, 69), /^ordinary_f_30_39_\d{2}$/);
  assert.match(spriteIdOf("seed-o", "npc_o", "f", 25, 69), /^ordinary_f_23_29_\d{2}$/);
  assert.match(spriteIdOf("seed-o", "npc_o", "m", 45, 1), /^ordinary_m_40_49_\d{2}$/);
  assert.equal(spriteIdOf("seed-o", "npc_o", "f", 25, 70), "blankcard_70");
  assert.match(spriteIdOf("seed-o", "npc_o", "f", 35, 70), /^sprite30_f_70_0[1-9]$/);
  assert.match(spriteIdOf("seed-o", "npc_o", "m", 35, 90), /^sprite30_m_90_0[1-9]$/);
  // 未评分（0 分，男性/未成年）走普通人池，不误入高容貌
  assert.match(spriteIdOf("seed-o", "npc_o", "m", 40, 0), /^ordinary_m_40_49_\d{2}$/);
  // 头像与立绘同键
  assert.equal(avatarIdOf("seed-o", "npc_o", "f", 35, 69), spriteIdOf("seed-o", "npc_o", "f", 35, 69));
});

test("Wave30 年龄档映射：9 档边界年龄", () => {
  const cases: Array<[number, string]> = [
    [0, "0_11"], [11, "0_11"], [12, "12_14"], [14, "12_14"], [15, "15_17"],
    [17, "15_17"], [18, "18_22"], [22, "18_22"], [23, "23_29"], [29, "23_29"],
    [30, "30_39"], [39, "30_39"], [40, "40_49"], [49, "40_49"], [50, "50_59"],
    [59, "50_59"], [60, "60plus"], [90, "60plus"],
  ];
  for (const [age, band] of cases) {
    assert.ok(
      ordinaryImageIdOf("seed-o", "npc_o", "f", age).startsWith(`ordinary_f_${band}_`),
      `age ${age} 应为 ${band}`,
    );
  }
  assert.deepEqual([...AGE_BAND_IDS], [
    "0_11", "12_14", "15_17", "18_22", "23_29", "30_39", "40_49", "50_59", "60plus",
  ]);
});

test("Wave30 池规模：每档 36、青年档 72、总计 792", () => {
  for (const band of AGE_BAND_IDS) {
    const expected = band === "18_22" || band === "23_29" ? 72 : 36;
    assert.equal(ordinaryPoolSize(band), expected, band);
    assert.equal(ordinaryBandPoolSize(band), expected, band);
  }
  assert.equal(ORDINARY_EXPECTED_KEYS.length, 792);
  assert.equal(new Set(ORDINARY_EXPECTED_KEYS).size, 792);
});

test("Wave30 槽位覆盖与确定性：全档全性别抽满", () => {
  const ages: Record<string, number> = {
    "0_11": 8, "12_14": 13, "15_17": 16, "18_22": 20, "23_29": 26,
    "30_39": 35, "40_49": 45, "50_59": 55, "60plus": 70,
  };
  for (const g of ["f", "m"]) {
    for (const band of AGE_BAND_IDS) {
      const seen = new Set<string>();
      for (let i = 0; i < 4000; i++) {
        const id = ordinaryImageIdOf("seed-o", `npc_${g}_${band}_${i}`, g, ages[band]!);
        assert.equal(id, ordinaryImageIdOf("seed-o", `npc_${g}_${band}_${i}`, g, ages[band]!));
        seen.add(id);
      }
      assert.equal(seen.size, ordinaryPoolSize(band), `${g}/${band}`);
      for (const id of seen) assert.ok(ORDINARY_EXPECTED_KEYS.includes(id), id);
    }
  }
});

test("Wave30 清单结构：792 条与预期键集一致", () => {
  assert.deepEqual(Object.keys(ORDINARY_ASSET_MANIFEST).sort(), [...ORDINARY_EXPECTED_KEYS].sort());
  const shas = new Set<string>();
  for (const [key, entry] of Object.entries(ORDINARY_ASSET_MANIFEST)) {
    assert.equal(entry.key, key);
    assert.equal(entry.mime, "image/png");
    assert.match(entry.sha256, /^[0-9a-f]{64}$/);
    assert.ok(entry.bytes > 0 && entry.width > 0 && entry.height > 0, key);
    shas.add(entry.sha256);
  }
  assert.equal(shas.size, 792, "792 张校验和应互不相同（无重复图）");
});
