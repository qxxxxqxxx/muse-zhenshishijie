/** Wave 26：统一形象源（卡/对话同一人）+ ordinary 接入点口径。 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { avatarIdOf, spriteIdOf } from "../src/engine/npc/profile.ts";
import { ORDINARY_ASSET_MANIFEST } from "../src/content/ordinaryManifest.ts";

test("avatarIdOf 与 spriteIdOf 全档位同一张图", () => {
  for (const gender of ["f", "m"]) {
    for (const age of [8, 16, 21, 26, 35, 45, 55, 70]) {
      for (const score of [0, 30, 55, 69, 70, 85, 95]) {
        const av = avatarIdOf("seed-w26", `npc_${gender}_${age}_${score}`, gender, age, score);
        const sp = spriteIdOf("seed-w26", `npc_${gender}_${age}_${score}`, gender, age, score);
        assert.equal(av, sp, `${gender}/${age}/${score}`);
        if (score < 70) assert.ok(ORDINARY_ASSET_MANIFEST[av], `${av} 不在普通人清单`);
      }
    }
  }
});

import { formatDate, formatDayTime, weekdayLabel } from "../src/engine/time.ts";
import { dateOfDay, festivalOfDay } from "../src/engine/life-deep.ts";

test("日期定版：第1天=2026/06/01 周一，2026/06/01 式显示", () => {
  assert.equal(formatDayTime(480), "2026/06/01 08:00");
  assert.equal(formatDate(0), "2026/06/01");
  assert.equal(formatDate(30, true), "07/01");
  assert.equal(formatDate(214), "2027/01/01");
  assert.equal(weekdayLabel(480), "周一");
  assert.equal(weekdayLabel(480 + 6 * 1440), "周日");
  assert.deepEqual(dateOfDay(0), { year: 2026, month: 6, date: 1, dayOfYear: 151 });
});

test("节日真实日期：端午 2026/06/19、中秋 2026/09/25、春节 2027/02/06", () => {
  assert.equal(festivalOfDay(18)?.id, "dragon_boat"); // 06/19
  assert.equal(festivalOfDay(116)?.id, "mid_autumn"); // 09/25
  assert.equal(festivalOfDay(250)?.id, "spring_festival"); // 2027/02/06
  assert.equal(festivalOfDay(214)?.id, "new_year"); // 2027/01/01
  assert.equal(festivalOfDay(0), null);
});
