/**
 * Wave45 人气时段探针：对照方案 §13 目标
 * （晚商业街~10、楼下~4、周六商场~13、周五夜场~18、深夜全市~190在外）。
 * 运行：bun server/scripts/probe-population.ts
 */
import { NPC_ROSTER, probePopulation, presentAt } from "../src/content/npc-roster.ts";
import { SCENES } from "../src/content/world.ts";

const DISTRICT_NAMES: Record<string, string> = {
  downtown: "市中心", binjiang: "滨江", oldtown: "老城", university: "大学城",
  anping: "安平县", linjiangtown: "临江镇", liuxi: "柳溪乡",
};
const CATS = ["hotCommercial", "hotLeisure", "hotNight", "shopFood", "normalOther", "downstairs", "workStudy", "privateRoom"] as const;
const CAT_NAMES: Record<string, string> = {
  hotCommercial: "热门商业", hotLeisure: "热门休闲", hotNight: "夜场", shopFood: "店铺餐饮",
  normalOther: "普通其他", downstairs: "楼下", workStudy: "工作学习", privateRoom: "私密房间",
};

const probe = probePopulation();
console.log(`名单 ${NPC_ROSTER.length} 人，场景 ${Object.keys(SCENES).length} 个`);
for (const [slot, byDistrict] of Object.entries(probe.bySlotDistrictCategory)) {
  console.log(`\n== ${slot}（平均每场景在场人数）==`);
  console.log(["片区", ...CATS.map((c) => CAT_NAMES[c])].join("\t"));
  for (const [districtId, cats] of Object.entries(byDistrict)) {
    console.log([DISTRICT_NAMES[districtId] ?? districtId,
      ...CATS.map((c) => (cats[c] ?? 0).toFixed(1))].join("\t"));
  }
  const city = probe.bySlotCategory[slot]!;
  console.log(["全市", ...CATS.map((c) => (city[c] ?? 0).toFixed(1))].join("\t"));
}
console.log(`\n深夜0-6全市平均在外 ${probe.deepNightOut.toFixed(0)} 人（§13目标~190）`);

// §13 对照细项
const avgAt = (types: string[], samples: Array<[number, number]>): number => {
  const scenes = Object.values(SCENES).filter((s) => types.includes(s.type));
  let sum = 0;
  for (const scene of scenes) {
    for (const [weekday, minute] of samples) sum += presentAt(scene.id, weekday, minute).length;
  }
  return sum / scenes.length / samples.length;
};
console.log(`工作日晚商业街 ${avgAt(["commercial_street"], [[2, 1110], [2, 1170], [2, 1230]]).toFixed(1)}（目标~10）`);
console.log(`工作日晚楼下 ${avgAt(["residential_building"], [[2, 1110], [2, 1170], [2, 1230]]).toFixed(1)}（目标~4）`);
console.log(`周六下午商场 ${avgAt(["mall"], [[5, 870], [5, 930], [5, 990], [5, 1050]]).toFixed(1)}（目标~13）`);
console.log(`周五夜酒吧/网吧/台球 ${avgAt(["bar", "internet_cafe", "billiards"], [[4, 1290], [4, 1350], [4, 1410]]).toFixed(1)}（目标~18）`);

// 场景覆盖
const publicScenes = Object.values(SCENES).filter((s) => s.type !== "residence_interior");
const covered = publicScenes.filter((s) => (probe.sceneCoverage.get(s.id) ?? 0) >= 7 / 336);
const zero = publicScenes.filter((s) => (probe.sceneCoverage.get(s.id) ?? 0) === 0);
console.log(`\n公共场景周覆盖(>=7/336采样点有人) ${covered.length}/${publicScenes.length}，零人场景 ${zero.length}`);
if (zero.length) console.log(zero.map((s) => `${s.id}(${s.name})`).join(", "));
const lowest = [...publicScenes]
  .sort((a, b) => (probe.sceneCoverage.get(a.id) ?? 0) - (probe.sceneCoverage.get(b.id) ?? 0))
  .slice(0, 10);
console.log("覆盖最低10场景:", lowest.map((s) =>
  `${s.name} ${((probe.sceneCoverage.get(s.id) ?? 0) * 100).toFixed(1)}%`).join("；"));
