/** Wave 27：对话框透明度真生效（变量统一 + 模糊随透明度缩放）。 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { clampDialogOpacity, DIALOG_OPACITY_MIN, DIALOG_OPACITY_MAX } from "../../client/src/dialogPrefs.ts";

test("透明度钳制 0.3–1.0，非法值回默认", () => {
  assert.equal(clampDialogOpacity(0.1), DIALOG_OPACITY_MIN);
  assert.equal(clampDialogOpacity(2), DIALOG_OPACITY_MAX);
  assert.equal(clampDialogOpacity(0.6), 0.6);
  assert.equal(clampDialogOpacity(Number.NaN), 0.88);
});

test("全部聊天框跟随 --dialog-opacity 且模糊随透明度缩放", () => {
  const css = readFileSync(new URL("../../client/src/theme.css", import.meta.url), "utf8");
  const wave27 = css.slice(css.indexOf("Wave 27"));
  for (const sel of [".dialogue-box", ".thinking-card", ".confirm-card", ".chat-row.npc .chat-bubble", ".chat-row.player .chat-bubble", ".chat-input"]) {
    assert.ok(wave27.includes(sel), `${sel} 未跟随透明度`);
  }
  assert.ok(wave27.includes("blur(calc(var(--dialog-opacity"), "模糊未随透明度缩放");
  const prefs = readFileSync(new URL("../../client/src/dialogPrefs.ts", import.meta.url), "utf8");
  assert.ok(prefs.includes('document.documentElement.style.setProperty("--dialog-opacity"'), "未写根变量");
  assert.ok(prefs.includes('localStorage.setItem(KEY'), "未持久化");
});
