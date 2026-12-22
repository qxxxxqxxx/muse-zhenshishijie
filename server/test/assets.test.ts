import { test } from "node:test";
import assert from "node:assert/strict";
import { AGE_BAND_IDS, avatarIdOf } from "../src/engine/npc/profile.ts";
import { buildSceneImagePrompt, sceneLightOf } from "../src/content/imagePrompts.ts";
import {
  MAX_PREVIEW_BYTES,
  decodedBase64Size,
  isValidBase64,
  sceneBgAssetId,
  sceneImageIdempotencyKey,
  validateImageResult,
} from "../src/engine/assets.ts";
import { SEED_ASSETS } from "../src/content/seedAssets.ts";
import { SCENES } from "../src/content/world.ts";

test("avatarIdOf：70+ 高容貌填充、<70 确定性抽 ordinary 普通人池（Wave 30）", () => {
  const a = avatarIdOf("seed-1", "npc_x", "f", 21, 69);
  assert.equal(a, avatarIdOf("seed-1", "npc_x", "f", 21, 69));
  assert.match(a, /^ordinary_f_18_22_(0[1-9]|[1-6][0-9]|7[0-2])$/);
  assert.match(avatarIdOf("seed-1", "npc_y", "m", 65, 0), /^ordinary_m_60plus_(0[1-9]|[12][0-9]|3[0-6])$/);
  // 9 个年龄档全覆盖
  const ages = [8, 13, 16, 20, 26, 35, 45, 55, 70];
  ages.forEach((age, i) => {
    assert.ok(avatarIdOf("s", "n", "f", age, 69).startsWith(`ordinary_f_${AGE_BAND_IDS[i]}_`), `age ${age}`);
  });
  // 槽位：青年档 01..72、其余档 01..36；70–100 走高容貌填充（24 岁空白卡）
  for (let i = 0; i < 200; i++) {
    const age = 18 + (i % 50);
    const slot = Number(avatarIdOf("seed", `npc_${i}`, i % 2 ? "f" : "m", age, 69).slice(-2));
    assert.ok(slot >= 1 && slot <= (age <= 29 ? 72 : 36), `age ${age} slot ${slot}`);
  }
  assert.equal(avatarIdOf("seed", "npc_high", "f", 24, 70), "blankcard_70");
  assert.equal(avatarIdOf("seed", "npc_high", "f", 24, 100), "blankcard_90");
  assert.match(avatarIdOf("seed", "npc_high", "f", 34, 85), /^sprite30_f_80_0[1-9]$/);
});

test("buildSceneImagePrompt：含场景名与时段光线、无正脸/文字/UI/水印要求", () => {
  const scene = SCENES["scene_univ_convenience"]!;
  const day = buildSceneImagePrompt(scene.id, scene.name, scene.type, 480);
  assert.ok(day.includes(scene.name));
  assert.ok(day.includes("白天"));
  assert.ok(day.includes("便利店"));
  assert.ok(day.includes("不要出现人物正脸"));
  assert.ok(day.includes("不要出现任何文字"));
  assert.ok(day.includes("水印"));
  const night = buildSceneImagePrompt(scene.id, scene.name, scene.type, 22 * 60);
  assert.ok(night.includes("夜晚"));
  assert.notEqual(day, night);
  // 未知类型走兜底描述，仍含场景名
  const fallback = buildSceneImagePrompt("scene_x", "某地", "unknown_type", 480);
  assert.ok(fallback.includes("某地"));
  // 时段口径
  assert.ok(sceneLightOf(6 * 60).includes("清晨"));
  assert.ok(sceneLightOf(18 * 60).includes("黄昏"));
  assert.ok(sceneLightOf(2 * 60).includes("深夜"));
});

test("base64 校验：合法性与解码体积", () => {
  assert.equal(isValidBase64("aGVsbG8="), true); // hello
  assert.equal(decodedBase64Size("aGVsbG8="), 5);
  assert.equal(decodedBase64Size("aGVsbG8gd29ybGQ="), 11);
  assert.equal(isValidBase64(""), false);
  assert.equal(isValidBase64("abc"), false); // 长度非 4 倍数
  assert.equal(isValidBase64("aGVs bG8="), false); // 含空格（strip 阶段才去空白）
  assert.equal(decodedBase64Size("!!!="), -1);
});

test("validateImageResult：合法 1440 结果通过（含 data URI 前缀容忍）", () => {
  const preview = Buffer.alloc(1024, 7).toString("base64");
  const thumb = Buffer.alloc(256, 3).toString("base64");
  const ok = validateImageResult({
    previewBase64: preview,
    thumbBase64: thumb,
    mime: "image/jpeg",
    width: 1440,
    height: 1440,
  });
  assert.equal(ok.ok, true);
  assert.equal(ok.previewBytes, 1024);
  assert.equal(ok.mime, "image/jpeg");
  const okDataUri = validateImageResult({
    previewBase64: `data:image/webp;base64,${preview}`,
    mime: "image/webp",
    width: 1440,
    height: 1440,
  });
  assert.equal(okDataUri.ok, true);
  assert.equal(okDataUri.thumbBase64, null);
});

test("validateImageResult：超限/mime/尺寸/缺字段一律拒绝", () => {
  const small = Buffer.alloc(64, 1).toString("base64");
  const big = Buffer.alloc(MAX_PREVIEW_BYTES + 3, 1).toString("base64");
  assert.equal(
    validateImageResult({ previewBase64: big, mime: "image/jpeg", width: 1440, height: 1440 }).ok,
    false,
  );
  assert.equal(
    validateImageResult({ previewBase64: small, mime: "image/gif", width: 1440, height: 1440 }).ok,
    false,
  );
  assert.equal(
    validateImageResult({ previewBase64: small, mime: "image/png", width: 4000, height: 1440 }).ok,
    false,
  );
  assert.equal(validateImageResult({ mime: "image/jpeg", width: 1440, height: 1440 }).ok, false);
  assert.equal(validateImageResult("not json").ok, false);
  assert.equal(validateImageResult(null).ok, false);
  assert.equal(
    validateImageResult({
      previewBase64: small,
      thumbBase64: "!!!not-base64!!!",
      mime: "image/jpeg",
      width: 1440,
      height: 1440,
    }).ok,
    false,
  );
});

test("资产键约定：scene_bg / 幂等键 / 种子资产初始为空", () => {
  assert.equal(sceneBgAssetId("scene_univ_convenience"), "scene_bg:scene_univ_convenience");
  assert.equal(sceneImageIdempotencyKey("scene_univ_convenience"), "scene:scene_univ_convenience:v1");
  assert.deepEqual(SEED_ASSETS, {});
});
