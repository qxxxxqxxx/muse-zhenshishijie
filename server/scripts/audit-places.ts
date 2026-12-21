/**
 * Wave 25 全地图审计：节点/子场景/背景匹配/热点重叠统计，输出 Markdown 报告。
 * 用法：bun server/scripts/audit-places.ts [报告路径]
 */
import { writeFileSync } from "node:fs";
import { MERGED_PLACE_COUNT, PLACE_NODE_BY_ID, placeChildren } from "../src/content/places.ts";
import { INTERIOR_TEMPLATE, mapAssetKeysForNode } from "../src/content/mapAssets.ts";

const nodes = Object.values(PLACE_NODE_BY_ID);
const lines: string[] = ["# 全地图审计报告（Wave 25）", ""];
lines.push(`- 节点总数：${nodes.length}`);
for (let l = 0; l <= 5; l += 1) lines.push(`- L${l}：${nodes.filter((n) => n.level === l).length}`);
lines.push(`- 小建筑合并（超市/酒店/图书馆）：${MERGED_PLACE_COUNT} 处，子场景 id 全部保留兼容存档`);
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
lines.push("## 背景纠正（Wave 25 内视模板）");
let corrected = 0;
for (const n of nodes) {
  if (INTERIOR_TEMPLATE[n.type] && mapAssetKeysForNode(n)[0] === INTERIOR_TEMPLATE[n.type]) corrected += 1;
}
lines.push(`- 内视模板覆盖节点：${corrected}（超市/酒店/图书馆/物流/体育馆/药店/便利店/餐馆/银行，不再套商业街图）`);
const noBg = nodes.filter((n) => n.level >= 2 && mapAssetKeysForNode(n).length === 0);
lines.push(`- 无背景资产走程序底图节点：${noBg.length}`);
lines.push("");
lines.push("## 片区热点密度与重叠");
for (const d of nodes.filter((n) => n.level === 1)) {
  const kids = placeChildren(d.id);
  let close = 0;
  for (let i = 0; i < kids.length; i += 1) {
    for (let j = i + 1; j < kids.length; j += 1) {
      if (Math.hypot(kids[i]!.x - kids[j]!.x, kids[i]!.y - kids[j]!.y) < 0.035) close += 1;
    }
  }
  lines.push(`- ${d.name}：${kids.length} 热点，近距离对（<0.035）${close}`);
}
lines.push("");
lines.push("## 结论");
lines.push("- 超市/酒店/图书馆合并单场景；写字楼/政务/工厂/物流/体育馆保留层级并配内视/等距背景；医院/商场/学校/大学/小区大建筑保留多层。");
lines.push("- 名牌按缩放分级：远只显重要名牌+大圆点图标，近完整名牌不截断+错位避让+边缘收边。");
const out = process.argv[2] ?? "/home/hatch/workspace/imports/muse-zhenshishijie/地图审计报告-Wave25.md";
writeFileSync(out, lines.join("\n") + "\n");
console.log(lines.join("\n"));
console.log("written", out);
