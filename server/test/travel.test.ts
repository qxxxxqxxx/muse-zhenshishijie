import { test } from "node:test";
import assert from "node:assert/strict";
import { walkMinutes, districtLabel } from "../src/engine/movement.ts";
import { SCENES } from "../src/content/world.ts";

const LEGACY_SCENE_IDS = [
  "scene_oldtown_street", "scene_oldtown_alley", "scene_xingfuli_gate",
  "scene_xingfuli_b3_entrance", "scene_xingfuli_b3_502",
  "scene_oldtown_rental", "scene_univ_gate", "scene_univ_dorm_3",
  "scene_univ_canteen", "scene_univ_class_302", "scene_univ_convenience",
  "scene_univ_tutor_center",
];

test("步行移动：原手写场景口径不变；生成场景按距离估算且对称固定", () => {
  assert.equal(walkMinutes("scene_univ_gate", "scene_univ_gate"), 0);
  // 原手写场景两两：同片区 4–10、跨片区 14–24（存档兼容口径）
  for (const a of LEGACY_SCENE_IDS) {
    for (const b of LEGACY_SCENE_IDS) {
      if (a === b) continue;
      const m = walkMinutes(a, b);
      assert.equal(m, walkMinutes(b, a), `耗时应对称：${a}<->${b}`);
      const same = SCENES[a]!.districtId === SCENES[b]!.districtId;
      if (same) assert.ok(m >= 4 && m <= 10, `${a}->${b} 原同片区耗时越界 ${m}`);
      else assert.ok(m >= 14 && m <= 24, `${a}->${b} 原跨片区耗时越界 ${m}`);
    }
  }
  // 生成场景抽样：同片区 4–24，老城↔大学城 14–24，其他跨片区 20–95
  const ids = Object.values(SCENES).filter((sc) => !sc.interior).map((sc) => sc.id);
  for (let i = 0; i < ids.length; i += 17) {
    for (let j = 0; j < ids.length; j += 29) {
      const a = ids[i]!;
      const b = ids[j]!;
      if (a === b) continue;
      const m = walkMinutes(a, b);
      assert.equal(m, walkMinutes(b, a), `耗时应对称：${a}<->${b}`);
      assert.equal(m, walkMinutes(a, b), `耗时应固定：${a}->${b}`);
      const da = SCENES[a]!.districtId;
      const db = SCENES[b]!.districtId;
      if (da === db) assert.ok(m >= 4 && m <= 24, `${a}->${b} 同片区耗时越界 ${m}`);
      else if (
        (da === "oldtown" && db === "university") ||
        (da === "university" && db === "oldtown")
      ) assert.ok(m >= 14 && m <= 24, `${a}->${b} 老城大学城耗时越界 ${m}`);
      else assert.ok(m >= 20 && m <= 95, `${a}->${b} 跨片区耗时越界 ${m}`);
    }
  }
  // 远距离应明显长于相邻片区
  assert.ok(
    walkMinutes("scene_univ_gate", "scene_liuxi_village_committee") >
      walkMinutes("scene_downtown_renmin_plaza", "scene_binjiang_yunhu_mall"),
  );
});

test("片区名：districtLabel 七片区与未知 id 回退", () => {
  assert.equal(Object.values(SCENES).filter((sc) => !sc.interior).length, 418);
  assert.equal(districtLabel("university"), "大学城");
  assert.equal(districtLabel("downtown"), "市中心");
  assert.equal(districtLabel("liuxi"), "柳溪村");
  assert.equal(districtLabel("unknown_district"), "unknown_district");
});
