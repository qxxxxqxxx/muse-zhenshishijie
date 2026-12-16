/**
 * 地图程序化 SVG 兜底底图（Wave 3）：资产（map_tile_1..9 / map_overview /
 * district_map:<id>）未到位时使用，Wave 4 有资产时自动替换为资产图。
 * 城市：3×3 色块 + 临江曲线 + 片区色晕；片区：2.5D 风格色块/道路/绿地。
 * viewBox 0 0 1000 1000 与归一化坐标对齐，preserveAspectRatio="none" 铺满正方形世界。
 */

export interface FallbackDistrict {
  id: string;
  x: number;
  y: number;
  color: string;
  available: boolean;
}

const TILE_COLORS = [
  "#dce8c8", "#f2e3c2", "#e8d9b8",
  "#f0dfc4", "#e6e0cc", "#d4e4dc",
  "#dfe6c4", "#ece0c8", "#d8e2bc",
];

export function CityFallbackSvg({ districts }: { districts: FallbackDistrict[] }) {
  return (
    <svg viewBox="0 0 1000 1000" preserveAspectRatio="none" aria-hidden="true">
      {TILE_COLORS.map((color, i) => (
        <rect
          key={i}
          x={(i % 3) * 334}
          y={Math.floor(i / 3) * 334}
          width={334}
          height={334}
          fill={color}
        />
      ))}
      {/* 路网 */}
      <g stroke="#fff8ea" strokeWidth="14" opacity="0.75">
        <path d="M0 250 H1000 M0 520 H1000 M0 790 H1000" fill="none" />
        <path d="M240 0 V1000 M500 0 V1000 M760 0 V1000" fill="none" />
      </g>
      <g stroke="#e5d3ae" strokeWidth="5" opacity="0.8">
        <path d="M0 130 H1000 M0 390 H1000 M0 660 H1000 M0 920 H1000" fill="none" />
        <path d="M120 0 V1000 M370 0 V1000 M630 0 V1000 M880 0 V1000" fill="none" />
      </g>
      {/* 临江 */}
      <path
        d="M640 -20 C 560 180, 700 340, 580 520 C 470 690, 560 860, 470 1020"
        fill="none"
        stroke="#9fc8d8"
        strokeWidth="52"
        strokeLinecap="round"
        opacity="0.85"
      />
      <path
        d="M640 -20 C 560 180, 700 340, 580 520 C 470 690, 560 860, 470 1020"
        fill="none"
        stroke="#c4e2ec"
        strokeWidth="26"
        strokeLinecap="round"
        opacity="0.9"
      />
      {/* 片区色晕 */}
      {districts.map((d) => (
        <g key={d.id} opacity={d.available ? 0.5 : 0.28}>
          <circle cx={d.x * 1000} cy={d.y * 1000} r="118" fill={d.color} />
          <circle cx={d.x * 1000} cy={d.y * 1000} r="118" fill="none" stroke="#ffffff" strokeWidth="4" opacity="0.7" />
        </g>
      ))}
    </svg>
  );
}

/** 由字符串种子生成稳定的伪随机数列（片区街块排布，同一片区永远同图） */
function seeded(seed: string, count: number): number[] {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i += 1) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  const out: number[] = [];
  for (let i = 0; i < count; i += 1) {
    h = Math.imul(h ^ (h >>> 15), 2246822519);
    h ^= h >>> 13;
    out.push(((h >>> 0) % 10000) / 10000);
  }
  return out;
}

export function DistrictFallbackSvg({
  districtId,
  color,
}: {
  districtId: string;
  color: string;
}) {
  const r = seeded(districtId, 220);
  const blocks = [];
  for (let i = 0; i < 52; i += 1) {
    const x = r[i * 4]! * 920 + 20;
    const y = r[i * 4 + 1]! * 920 + 20;
    const w = 46 + r[i * 4 + 2]! * 110;
    const hgt = 36 + r[i * 4 + 3]! * 90;
    const green = i % 7 === 3;
    blocks.push(
      <rect
        key={i}
        x={x}
        y={y}
        width={w}
        height={hgt}
        rx="10"
        fill={green ? "#b9d6a4" : i % 3 === 0 ? color : "#fff6e6"}
        opacity={green ? 0.75 : i % 3 === 0 ? 0.34 : 0.72}
        stroke="#ffffff"
        strokeWidth="3"
      />,
    );
  }
  return (
    <svg viewBox="0 0 1000 1000" preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <linearGradient id={`district-bg-${districtId}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#f6ecd8" />
          <stop offset="55%" stopColor="#f1e4c8" />
          <stop offset="100%" stopColor="#e9dcbc" />
        </linearGradient>
      </defs>
      <rect x="0" y="0" width="1000" height="1000" fill={`url(#district-bg-${districtId})`} />
      {blocks}
      {/* 道路 */}
      <g stroke="#fffaf0" strokeWidth="26" opacity="0.9" fill="none" strokeLinecap="round">
        <path d="M-20 300 C 260 260, 620 380, 1020 300" />
        <path d="M-20 640 C 300 700, 660 580, 1020 680" />
        <path d="M300 -20 C 260 320, 380 680, 300 1020" />
        <path d="M700 -20 C 740 300, 640 700, 720 1020" />
      </g>
      <g stroke="#e0cda6" strokeWidth="4" strokeDasharray="16 14" opacity="0.9" fill="none">
        <path d="M-20 300 C 260 260, 620 380, 1020 300" />
        <path d="M-20 640 C 300 700, 660 580, 1020 680" />
        <path d="M300 -20 C 260 320, 380 680, 300 1020" />
        <path d="M700 -20 C 740 300, 640 700, 720 1020" />
      </g>
      {/* 水系一角 */}
      <path
        d="M-20 940 C 220 880, 420 980, 700 920 C 860 888, 960 930, 1020 910 L1020 1020 L-20 1020 Z"
        fill="#a9cede"
        opacity="0.55"
      />
    </svg>
  );
}
