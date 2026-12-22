/**
 * 状态栏（Wave 38 统一）：场景页与状态 App 共用同一组件——
 * 金钱 + 健康/精力/饱食/心情图标数值分段条，黑字低饱和，点击气泡详情。
 */
import { useState } from "react";

export function fmtMoney(money: number): string {
  const abs = Math.abs(money);
  if (abs >= 100_000_000) return `¥${(money / 100_000_000).toFixed(abs >= 1_000_000_000 ? 0 : 1).replace(/\.0$/, "")}亿`;
  if (abs >= 10_000) return `¥${(money / 10_000).toFixed(abs >= 1_000_000 ? 0 : 1).replace(/\.0$/, "")}万`;
  return `¥${money.toLocaleString()}`;
}

const STATS = [
  ["health", "健康", "M12 20.5S4 15.5 4 9.8A4.6 4.6 0 0 1 12 7a4.6 4.6 0 0 1 8 2.8c0 5.7-8 10.7-8 10.7Z",
    "身体状况。过低行动受限，归零送医；受伤、熬夜、挨饿都会掉，休息、吃饭、就医恢复。"],
  ["energy", "精力", "M13 2.5 5 13.5h5L9.5 21.5 19 10h-5.5L13 2.5Z",
    "体力储备。工作、运动、出行消耗；过低效率下降，睡觉恢复。"],
  ["satiety", "饱食", "M4 12h16a8 8 0 0 1-16 0Zm4-4c0-1.5 1.5-1.5 1.5-3M12 8c0-1.5 1.5-1.5 1.5-3M16 8c0-1.5 1.5-1.5 1.5-3",
    "肚子饱不饱。随时间下降，归零持续掉健康与心情；吃饭补充。"],
  ["mood", "心情", "M12 21a9 9 0 1 1 0-18 9 9 0 0 1 0 18Zm-3.5-6.5a5.2 5.2 0 0 0 7 0M9 10h.01M15 10h.01",
    "情绪状态。影响社交与工作表现；娱乐、休息、好事提升，倒霉事下降。"],
] as const;

export interface HudBarProps {
  money: number;
  health: number;
  energy: number;
  satiety: number;
  mood: number;
}

export function HudBar({ money, health, energy, satiety, mood }: HudBarProps) {
  const [hudTip, setHudTip] = useState<string | null>(null);
  const values: Record<string, number> = { health, energy, satiety, mood };
  const tip = STATS.find(([key]) => key === hudTip);
  return (
    <>
      <div className="hud-bar" aria-label="状态">
        <span className="hud-item hud-money">
          <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.5" /><path d="M12 7v10M15 9.2c-.6-1-1.7-1.4-3-1.4-1.7 0-3 .9-3 2.2 0 3 6 1.6 6 4 0 1.3-1.3 2.2-3 2.2-1.3 0-2.4-.5-3-1.5" /></svg>
          <b title={`现金 ¥${money.toLocaleString()}`}>{fmtMoney(money)}</b>
        </span>
        {STATS.map(([key, label, d]) => {
          const value = values[key]!;
          return (
            <button
              key={key}
              type="button"
              className={`hud-item hud-stat hud-${key} ${value < 30 ? "hud-low" : value < 55 ? "hud-mid" : ""} ${hudTip === key ? "on" : ""}`}
              aria-label={`${label} ${value}`}
              onClick={() => setHudTip(hudTip === key ? null : key)}
            >
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d={d} /></svg>
              <span className="hud-meta">
                <b>{value}</b>
                <i className="hud-track"><i className="hud-fill" style={{ width: `${Math.max(0, Math.min(100, value))}%` }} /></i>
              </span>
            </button>
          );
        })}
      </div>
      {tip && (() => {
        const [key, label, , desc] = tip;
        const value = values[key]!;
        const tier = value >= 80 ? "很好" : value >= 55 ? "正常" : value >= 30 ? "偏低" : "危险";
        return (
          <div className={`hud-tip hud-tip-${key}`} role="status">
            <b>{label} {value}/100 · {tier}</b>
            <span>{desc}</span>
          </div>
        );
      })()}
    </>
  );
}
