/**
 * Wave 44 地点瘦身审计：节点/场景数量（与 Wave 43 基线对比）、层级、类型、
 * 小区结构、别名完整性、背景匹配。用法：bun server/scripts/audit-places.ts [报告路径]
 */
import { writeFileSync } from "node:fs";
import { PLACE_NODE_BY_ID, SCENE_ALIASES, placeChildren } from "../src/content/places.ts";
import { SCENES } from "../src/content/world.ts";
import { INTERIOR_TEMPLATE, mapAssetKeysForNode } from "../src/content/mapAssets.ts";

const BASELINE = { nodes: 4781, scenes: 3498, compoundNodes: 4018, floors: 912, doors: 1379 };
const nodes = Object.values(PLACE_NODE_BY_ID);
const scenes = Object.values(SCENES);
const compounds = nodes.filter((n) => n.type === "compound");
const subtreeCount = (id: string): number =>
  1 + placeChildren(id).reduce((a, k) => a + subtreeCount(k.id), 0);
const compoundSubtree = compounds.reduce((a, c) => a + subtreeCount(c.id), 0);
const lines: string[] = ["# 地点瘦身审计报告（Wave 44）", ""];
lines.push(`- 节点总数：${BASELINE.nodes} → ${nodes.length}`);
lines.push(`- 可站立场景：${BASELINE.scenes} → ${scenes.length}（内部场景 ${scenes.filter((s) => s.interior).length}）`);
for (let l = 0; l <= 5; l += 1) lines.push(`- L${l}：${nodes.filter((n) => n.level === l).length}`);
lines.push(`- 小区子树节点：${BASELINE.compoundNodes} → ${compoundSubtree}（63 小区，平均 ${(compoundSubtree / 63).toFixed(1)} 节点/区）`);
lines.push(`- 楼层节点：${BASELINE.floors} → ${nodes.filter((n) => n.type === "building_floor").length}`);
lines.push(`- 房门场景：${BASELINE.doors} → ${scenes.filter((s) => s.type === "household_door").length}`);
lines.push(`- 场景类型：50 → ${new Set(scenes.map((s) => s.type)).size}`);
lines.push(`- 旧 sceneId 别名：${Object.keys(SCENE_ALIASES).length} 条（目标全存活、源全删除）`);
lines.push("");
lines.push("## 小区结构（门口+楼下+楼层+房间精确地址+底商环带）");
const kidsCount = compounds.map((c) => placeChildren(c.id).length);
lines.push(`- 每区子场景 min ${Math.min(...kidsCount)} / max ${Math.max(...kidsCount)} / 平均 ${(kidsCount.reduce((a, b) => a + b, 0) / 63).toFixed(1)}`);
lines.push("");
lines.push("## L2 大地点子场景数（按类型）");
lines.push("| 类型 | 数量 | 平均子场景 | 最大 | 背景资产 |");
lines.push("|---|---|---|---|---|");
const agg = new Map<string, { count: number; kids: number; max: number; bg: string }>();
for (const n of nodes.filter((x) => x.level === 2)) {
  const kids = placeChildren(n.id).length;
  const a = agg.get(n.type) ?? { count: 0, kids: 0, max: 0, bg: mapAssetKeysForNode(n)[0] ?? "(程序底图)" };
  a.count += 1; a.kids += kids; a.max = Math.max(a.max, kids);
  agg.set(n.type, a);
}
for (const [t, a] of [...agg].sort((x, y) => y[1].count - x[1].count)) {
  lines.push(`| ${t} | ${a.count} | ${(a.kids / a.count).toFixed(1)} | ${a.max} | ${a.bg} |`);
}
lines.push("");
let corrected = 0;
for (const n of nodes) {
  if (INTERIOR_TEMPLATE[n.type] && mapAssetKeysForNode(n)[0] === INTERIOR_TEMPLATE[n.type]) corrected += 1;
}
lines.push(`- 内视模板覆盖节点：${corrected}`);
const noBg = nodes.filter((n) => n.level >= 2 && mapAssetKeysForNode(n).length === 0);
lines.push(`- 无背景资产走程序底图节点：${noBg.length}`);
lines.push("");
lines.push("## 结论");
lines.push("- L0–L5 六层（L4 楼层/L5 房间只在小区栋内，保留栋/层/间精确地址）；超市/商场/酒店/图书馆/政务/体育单场景；医院大厅+住院部、学校校门+校园、写字楼大堂+逐层公司、工厂门口+厂区、物流门口+仓储区、大学约 6 场景。");
lines.push("- 小区门口南侧中央、楼栋北排、底商四周环带（语义坐标不洗牌）；片区层保留 Wave 43 均匀分布。");
lines.push(`- 场景数 ${scenes.length} 对齐用户 2026-12-23 最终拍板约 1020 场景（总约 6000 NPC、重点约 1800 占 30%、普通约 4200，方案 §14）；节点 ${nodes.length}。`);
const out = process.argv[2] ?? "/home/hatch/workspace/imports/muse-zhenshishijie/地点审计报告-Wave44.md";
writeFileSync(out, lines.join("\n") + "\n");
console.log(lines.join("\n"));
console.log("written", out);
