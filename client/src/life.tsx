/**
 * 生活底盘前端小件（Wave 1）：底部 Dock、需求条、头像小工具。
 * Wave 2 追加交通方式面板。沿用淡色玻璃主题变量，样式在 theme.css 末尾。
 */
import type React from "react";
import { api, type ApiResponse } from "./api";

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

/** 玩法说明折叠（Wave 19）：默认收起一行，点开看规则，不再每次打开读文案墙 */
export function HowTo({ children }: { children: React.ReactNode }) {
  return (
    <details className="howto">
      <summary>玩法说明</summary>
      <div className="phone-card-sub">{children}</div>
    </details>
  );
}

/** 第 1 天 = 2026/06/01（周一，用户定版）；内部分钟不变只改显示 */
export function fmtDateOfDay(dayIndex: number, short = false): string {
  const d = new Date(Date.UTC(2026, 5, 1) + dayIndex * 86_400_000);
  const mm = String(d.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(d.getUTCDate()).padStart(2, "0");
  return short ? `${mm}/${dd}` : `${d.getUTCFullYear()}/${mm}/${dd}`;
}

export function fmtMinute(abs: number): string {
  const day = Math.floor(abs / 1440);
  const m = ((abs % 1440) + 1440) % 1440;
  const hh = String(Math.floor(m / 60)).padStart(2, "0");
  const mm = String(m % 60).padStart(2, "0");
  return `${fmtDateOfDay(day)} ${hh}:${mm}`;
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
  phoneBadge = 0,
}: {
  active: DockKey;
  onMap: () => void;
  onScene: () => void;
  onPhone: () => void;
  /** 手机未读通知数（Wave 5 红点） */
  phoneBadge?: number;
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
        {phoneBadge > 0 && <span className="dock-badge">{phoneBadge > 99 ? "99+" : phoneBadge}</span>}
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

// ---------------------------------------------------------------------------
// 交通方式面板（Wave 2）：去哪儿点目的地后弹出，5 种方式固定列全
// ---------------------------------------------------------------------------

export type TransportPlansView = ApiResponse<typeof api, "listTransportPlans">;
export type TransportPlanRow = TransportPlansView["plans"][number];

function IconMode({ mode }: { mode: string }) {
  const common = {
    width: 20,
    height: 20,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.8,
    strokeLinecap: "round",
    strokeLinejoin: "round",
    "aria-hidden": true,
  } as const;
  if (mode === "bus") {
    return (
      <svg {...common}>
        <rect x="4" y="3.5" width="16" height="13" rx="2.5" />
        <path d="M4 10h16M8 20l1.2-3.5M16 20l-1.2-3.5" />
        <circle cx="8" cy="13.6" r="0.6" fill="currentColor" />
        <circle cx="16" cy="13.6" r="0.6" fill="currentColor" />
      </svg>
    );
  }
  if (mode === "ridehail" || mode === "car") {
    return (
      <svg {...common}>
        <path d="M4.5 16.5 6 9.8A2 2 0 0 1 8 8.2h8a2 2 0 0 1 2 1.6l1.5 6.7" />
        <path d="M3.5 16.5h17v3h-2.2M3.5 19.5h2.2M8.4 19.5h7.2" />
        <circle cx="7.2" cy="19.5" r="1.7" />
        <circle cx="16.8" cy="19.5" r="1.7" />
      </svg>
    );
  }
  if (mode === "ebike") {
    return (
      <svg {...common}>
        <circle cx="5.5" cy="17" r="3.2" />
        <circle cx="18.5" cy="17" r="3.2" />
        <path d="M5.5 17 9.5 9h4l2 5.5M9.5 9 8 5.5H5.8M15.5 14.5 18.5 17M13.5 9l1.8-3.5h2.2" />
      </svg>
    );
  }
  return (
    <svg {...common}>
      <circle cx="13" cy="4.2" r="1.9" />
      <path d="M12.5 7.5 10 11l2.2 2.4.8 4.6M10 11l-2.6 1.8M12.2 13.4 9 16.2l-.7 4.3M12.5 7.5l2.3 1.6 2.4.6" />
    </svg>
  );
}

export function TransportSheet({
  plans,
  busy,
  onPick,
  onBuyHint,
  onClose,
}: {
  plans: TransportPlansView;
  busy: boolean;
  onPick: (plan: TransportPlanRow) => void;
  /** 点未购买的电动车/汽车行：引导去手机车辆 App */
  onBuyHint: () => void;
  onClose: () => void;
}) {
  return (
    <div className="transport-mask" onClick={onClose}>
      <div className="transport-sheet" onClick={(e) => e.stopPropagation()}>
        <div className="phone-grab" />
        <div className="transport-title">
          去 {plans.toSceneName} · 约 {plans.km} km
        </div>
        <div className="transport-sub">步行距离 {plans.distanceMin} 分钟，选一种方式出发</div>
        <div className="transport-list">
          {plans.plans
            .filter((plan) => !((plan.mode === "ebike" || plan.mode === "car") && plan.owned === false))
            .map((plan) => (
              <button
                key={plan.mode}
                className={`transport-row ${plan.available ? "" : "off"}`}
                disabled={busy}
                onClick={() => {
                  if (plan.available) onPick(plan);
                }}
              >
                <span className="transport-icon">
                  <IconMode mode={plan.mode} />
                </span>
                <span className="transport-info">
                  <b>
                    {plan.label}
                    {plan.owned && <em className="owned-tag">已购</em>}
                  </b>
                  {!plan.available && plan.reason && <span className="transport-reason">{plan.reason}</span>}
                  {plan.available && plan.mode === "ebike" && plan.batteryUse !== undefined && (
                    <span className="transport-reason">耗电 {plan.batteryUse}%</span>
                  )}
                  {plan.available && plan.mode === "car" && plan.fuelUse !== undefined && (
                    <span className="transport-reason">耗油 {plan.fuelUse}%</span>
                  )}
                </span>
                <span className="transport-cost">
                  {plan.minutes} 分 · ¥{plan.cost}
                </span>
              </button>
            ))}
          {plans.plans.some((plan) => (plan.mode === "ebike" || plan.mode === "car") && plan.owned === false) && (
            <button className="transport-row off transport-unowned" disabled={busy} onClick={onBuyHint}>
              <span className="transport-info">
                <b>电动车 / 汽车</b>
                <span className="transport-reason">未购买</span>
              </span>
              <span className="transport-cost">去买 ›</span>
            </button>
          )}
        </div>
        <button className="btn-ghost transport-cancel" disabled={busy} onClick={onClose}>
          先不去了
        </button>
      </div>
    </div>
  );
}
