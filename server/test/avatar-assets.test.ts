/**
 * 头像资产测试：648 键齐全 / 清单预算 / avatarIdOf 映射覆盖全性别年龄档。
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { AVATAR_ASSET_MANIFEST } from "../src/content/avatarManifest.ts";
import { AVATAR_ASSET_PROMPTS, AVATAR_STYLE_BIBLE } from "../src/content/avatarPrompts.ts";
import { ORDINARY_ASSET_MANIFEST } from "../src/content/ordinaryManifest.ts";
import { avatarIdOf } from "../src/engine/npc/profile.ts";

const BANDS = ["0_11", "12_14", "15_17", "18_22", "23_29", "30_39", "40_49", "50_59", "60plus"];
const EXPECTED_KEYS: string[] = [];
for (const g of ["f", "m"]) {
  for (const band of BANDS) {
    for (let slot = 1; slot <= 36; slot += 1) {
      EXPECTED_KEYS.push(`av_${g}_${band}_${String(slot).padStart(2, "0")}`);
    }
  }
}

test("648 键齐全且无多余键", () => {
  assert.equal(EXPECTED_KEYS.length, 648);
  assert.deepEqual(Object.keys(AVATAR_ASSET_MANIFEST).sort(), [...EXPECTED_KEYS].sort());
  assert.deepEqual(Object.keys(AVATAR_ASSET_PROMPTS).sort(), [...EXPECTED_KEYS].sort());
});

test("清单条目预算与字段完整", () => {
  for (const key of EXPECTED_KEYS) {
    const e = AVATAR_ASSET_MANIFEST[key]!;
    assert.equal(e.key, key);
    assert.match(e.sha256, /^[0-9a-f]{64}$/);
    assert.equal(e.width, 720);
    assert.equal(e.height, 1280);
    assert.ok(e.bytes > 0 && e.bytes <= 120_000, `${key} 超 120KB 预算：${e.bytes}`);
    assert.equal(e.mime, "image/webp");
    assert.equal(e.source, "muse");
    assert.ok(e.version >= 1);
    assert.ok(AVATAR_ASSET_PROMPTS[key]!.length > 0, `${key} 缺提示词记录`);
  }
  // 648 张校验和互不相同（无重复图）
  const shas = new Set(Object.values(AVATAR_ASSET_MANIFEST).map((e) => e.sha256));
  assert.equal(shas.size, 648);
});

test("avatarIdOf 映射覆盖全性别全年龄档且命中清单", () => {
  const ages: Record<string, number> = {
    "0_11": 8, "12_14": 13, "15_17": 16, "18_22": 20, "23_29": 26,
    "30_39": 35, "40_49": 45, "50_59": 55, "60plus": 70,
  };
  // Wave 30 普通人池：<70 全普通，每档每性别 36 张、18_22/23_29 档 72 张，
  // 分数高低不再分档；槽位全覆盖且命中清单。
  for (const g of ["f", "m"]) {
    for (const band of BANDS) {
      const pool = band === "18_22" || band === "23_29" ? 72 : 36;
      const seen = new Set<string>();
      for (const score of [69, 50, 30, 0]) {
        for (let i = 0; i < 2000; i += 1) {
          const id = avatarIdOf("seed-wave30", `npc_${g}_${band}_${i}`, g, ages[band]!, score);
          assert.match(id, new RegExp(`^ordinary_${g}_${band}_\\d{2}$`));
          assert.ok(ORDINARY_ASSET_MANIFEST[id], `${id} 不在普通人清单内`);
          seen.add(id);
        }
      }
      assert.equal(seen.size, pool, `${g}/${band} 槽位未全覆盖`);
    }
  }
  // 同 seed+NPC 永远同一张
  assert.equal(
    avatarIdOf("s1", "npc_x", "f", 26, 69),
    avatarIdOf("s1", "npc_x", "f", 26, 69),
  );
});

test("容貌 70–100 高容貌填充（Wave 23），69 以下抽普通人池（Wave 30）", () => {
  // 26 岁 <30：空白卡
  assert.equal(avatarIdOf("s1", "npc_x", "f", 26, 70), "blankcard_70");
  assert.equal(avatarIdOf("s1", "npc_x", "f", 26, 80), "blankcard_80");
  assert.equal(avatarIdOf("s1", "npc_y", "m", 26, 90), "blankcard_90");
  assert.equal(avatarIdOf("s1", "npc_y", "m", 26, 100), "blankcard_90");
  // 36 岁 ≥30：高容貌立绘
  assert.match(avatarIdOf("s1", "npc_x", "f", 36, 85), /^sprite30_f_80_0[1-9]$/);
  assert.match(avatarIdOf("s1", "npc_x", "f", 26, 69), /^ordinary_f_23_29_(0[1-9]|[1-6][0-9]|7[0-2])$/);
  assert.match(avatarIdOf("s1", "npc_y", "m", 26, 0), /^ordinary_m_23_29_(0[1-9]|[1-6][0-9]|7[0-2])$/);
});

test("风格圣经含无文字与未成年口径", () => {
  assert.match(AVATAR_STYLE_BIBLE, /不要文字/);
  assert.match(AVATAR_STYLE_BIBLE, /写实摄影/);
});
