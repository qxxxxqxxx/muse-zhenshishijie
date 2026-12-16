import { test } from "node:test";
import assert from "node:assert/strict";
import { walkMinutes, travelOptionsFrom, districtLabel } from "../src/engine/movement.ts";
import { SCENES } from "../src/content/world.ts";

test("步行移动：耗时对称且固定；同片区 4–10 分钟，跨片区 14–24 分钟", () => {
  assert.equal(walkMinutes("scene_univ_gate", "scene_univ_gate"), 0);
  for (const a of Object.keys(SCENES)) {
    for (const b of Object.keys(SCENES)) {
      if (a === b) continue;
      const m = walkMinutes(a, b);
      assert.equal(m, walkMinutes(b, a), `耗时应对称：${a}<->${b}`);
      assert.equal(m, walkMinutes(a, b), `耗时应固定：${a}->${b}`);
      const same = SCENES[a]!.districtId === SCENES[b]!.districtId;
      if (same) assert.ok(m >= 4 && m <= 10, `${a}->${b} 同片区耗时越界 ${m}`);
      else assert.ok(m >= 14 && m <= 24, `${a}->${b} 跨片区耗时越界 ${m}`);
    }
  }
});

test("目的地列表：不含当前场景，同片区优先、耗时升序，覆盖全部其他场景", () => {
  const from = "scene_oldtown_street";
  const options = travelOptionsFrom(from);
  // Wave 1 起共 14 个场景：从商业街出发 13 个目的地（老城同片区 6 个 + 大学城跨片区 7 个）
  assert.equal(Object.keys(SCENES).length, 14);
  assert.equal(options.length, 13);
  assert.equal(options.filter((o) => o.sameDistrict).length, 6);
  assert.equal(options.filter((o) => !o.sameDistrict).length, 7);
  assert.ok(options.some((o) => o.sceneId === "scene_oldtown_rental"), "目的地应含玩家合租小屋");
  assert.equal(options.length, Object.keys(SCENES).length - 1);
  assert.ok(options.every((o) => o.sceneId !== from));
  const firstCross = options.findIndex((o) => !o.sameDistrict);
  assert.ok(firstCross > 0);
  assert.ok(options.slice(0, firstCross).every((o) => o.sameDistrict && o.districtName === "老城·站前"));
  assert.ok(options.slice(firstCross).every((o) => !o.sameDistrict && o.districtName === "大学城"));
  for (let i = 1; i < options.length; i += 1) {
    if (options[i - 1]!.sameDistrict === options[i]!.sameDistrict) {
      assert.ok(options[i - 1]!.minutes <= options[i]!.minutes, "同组内应按耗时升序");
    }
  }
  assert.equal(districtLabel("university"), "大学城");
  assert.equal(districtLabel("unknown_district"), "unknown_district");
});
