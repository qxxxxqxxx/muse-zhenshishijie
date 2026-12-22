/**
 * Wave 43 分布均匀度审计：每父节点子点位网格占用率 + 最近邻距离，
 * 原始坐标 vs display 坐标对比。bun server/scripts/audit-distribution.ts
 */
import { PLACE_NODE_BY_ID, placeChildren } from "../src/content/places.ts";

type Pt = { x: number; y: number };
function metrics(pts: Pt[]) {
  const n = pts.length;
  const g = Math.max(2, Math.round(Math.sqrt(n)));
  const cells = new Set(pts.map((p) => `${Math.min(g - 1, Math.floor(p.x * g))},${Math.min(g - 1, Math.floor(p.y * g))}`));
  let nnSum = 0, nnMin = Infinity;
  for (let i = 0; i < n; i++) {
    let best = Infinity;
    for (let j = 0; j < n; j++) {
      if (i === j) continue;
      best = Math.min(best, Math.hypot(pts[i]!.x - pts[j]!.x, pts[i]!.y - pts[j]!.y));
    }
    nnSum += best; nnMin = Math.min(nnMin, best);
  }
  return { n, grid: `${g}x${g}`, occupancy: cells.size / Math.min(n, g * g), nnMean: nnSum / n, nnMin };
}

const parents = Object.values(PLACE_NODE_BY_ID).filter((p) => p.level >= 1 && placeChildren(p.id).length >= 4);
let agg = { occO: 0, occD: 0, nnO: 0, nnD: 0, minO: 0, minD: 0, cnt: 0 };
for (const p of parents) {
  const kids = placeChildren(p.id);
  const o = metrics(kids.map((k) => ({ x: k.x, y: k.y })));
  const d = metrics(kids.map((k) => ({ x: k.displayX, y: k.displayY })));
  agg.occO += o.occupancy; agg.occD += d.occupancy;
  agg.nnO += o.nnMean; agg.nnD += d.nnMean;
  agg.minO += o.nnMin; agg.minD += d.nnMin; agg.cnt++;
  if (p.level === 1) {
    console.log(`${p.name} n=${o.n} 占用率 ${o.occupancy.toFixed(2)}->${d.occupancy.toFixed(2)} 最近邻均值 ${o.nnMean.toFixed(3)}->${d.nnMean.toFixed(3)} 最小 ${o.nnMin.toFixed(3)}->${d.nnMin.toFixed(3)}`);
  }
}
const c = agg.cnt;
console.log(`全部父节点(${c}个,子>=4) 平均: 占用率 ${(agg.occO / c).toFixed(3)}->${(agg.occD / c).toFixed(3)} 最近邻均值 ${(agg.nnO / c).toFixed(3)}->${(agg.nnD / c).toFixed(3)} 最近邻最小均值 ${(agg.minO / c).toFixed(3)}->${(agg.minD / c).toFixed(3)}`);
