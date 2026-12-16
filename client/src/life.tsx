/**
 * 生活底盘前端小件（Wave 1）：底部 Dock、需求条、头像小工具。
 * 沿用淡色玻璃主题变量，样式在 theme.css 末尾「Wave 1」段。
 */

export function initialOf(name: string): string {
  return name.trim().slice(0, 1) || "？";
}

/** 由 NPC id 稳定分到一个头像底色（p0–p5），同一人永远同色 */
export function paletteClass(id: string): string {
  let h = 0;
  for (let i = 0; i < id.length; i += 1) h = (h * 31 + id.charCodeAt(i)) >>> 0;
  return `pal-${h % 6}`;
}

export function glowClass(glow: string | null | undefined): string {
  return glow === "green" || glow === "blue" || glow === "gold" ? `glow-${glow}` : "";
}

export function fmtMinute(abs: number): string {
  const day = Math.floor(abs / 1440) + 1;
  const m = ((abs % 1440) + 1440) % 1440;
  const hh = String(Math.floor(m / 60)).padStart(2, "0");
  const mm = String(m % 60).padStart(2, "0");
  return `第${day}天 ${hh}:${mm}`;
}

export function fmtClockOfDay(minuteOfDay: number): string {
  const m = ((minuteOfDay % 1440) + 1440) % 1440;
  return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
}

// ---------------------------------------------------------------------------
// 底部悬浮玻璃 Dock：[地图] [场景] [手机]（场景页/地图页显示，剧情舞台不显示）
// ---------------------------------------------------------------------------

export type DockKey = "map" | "scene" | "phone";

function IconMap() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M9 4 3 6v14l6-2 6 2 6-2V4l-6 2-6-2Z" />
      <path d="M9 4v14M15 6v14" />
    </svg>
  );
}

function IconScene() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 21s-7-5.6-7-11a7 7 0 0 1 14 0c0 5.4-7 11-7 11Z" />
      <circle cx="12" cy="10" r="2.6" />
    </svg>
  );
}

function IconPhone() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="7" y="2.5" width="10" height="19" rx="2.4" />
      <path d="M11 18.6h2" />
    </svg>
  );
}

export function Dock({
  active,
  onMap,
  onScene,
  onPhone,
}: {
  active: DockKey;
  onMap: () => void;
  onScene: () => void;
  onPhone: () => void;
}) {
  return (
    <nav className="dock" aria-label="底部导航">
      <button className={`dock-btn ${active === "map" ? "on" : ""}`} onClick={onMap}>
        <IconMap />
        地图
      </button>
      <button className={`dock-btn ${active === "scene" ? "on" : ""}`} onClick={onScene}>
        <IconScene />
        场景
      </button>
      <button className={`dock-btn ${active === "phone" ? "on" : ""}`} onClick={onPhone}>
        <IconPhone />
        手机
      </button>
    </nav>
  );
}

// ---------------------------------------------------------------------------
// 需求条（状态 App）
// ---------------------------------------------------------------------------

export function NeedBar({
  label,
  value,
  warnBelow,
}: {
  label: string;
  value: number;
  warnBelow?: number;
}) {
  const v = Math.max(0, Math.min(100, value));
  const warn = warnBelow !== undefined && value < warnBelow;
  return (
    <div className="need-row">
      <span className="need-label">{label}</span>
      <span className="need-track">
        <span className={`need-fill ${warn ? "warn" : ""}`} style={{ width: `${v}%` }} />
      </span>
      <span className={`need-value ${warn ? "warn" : ""}`}>{value}</span>
    </div>
  );
}
