/**
 * 回合制战斗舞台（Wave 13）：双方 9:16 卡 + 血条/精力 + 技能按钮 + 回合日志。
 * 数值全部来自服务端 combat 状态，前端只展示与发选择。
 */
import { useEffect, useRef, useState } from "react";
import { api, type ApiResponse } from "../api";
import { glowClass, initialOf, paletteClass } from "../life";
import { useAssetImage } from "../imageCache";

export type CombatView = NonNullable<ApiResponse<typeof api, "getCombatState">["combat"]>;
type Combatant = CombatView["combatants"][number];

function CombatAvatar({ avatarId }: { avatarId: string }) {
  const url = useAssetImage(avatarId);
  if (!url || !avatarId) return null;
  return <img className="portrait-img" src={url} alt="" draggable={false} />;
}

/** Wave 22 形象卡层：背景垫底 + 透明立绘（主角所选形象/敌方立绘池），缺图回退头像/字母 */
function CombatFigure({ c }: { c: Combatant }) {
  const bgUrl = useAssetImage(c.bgId);
  const spriteUrl = useAssetImage(c.spriteId);
  return (
    <>
      {bgUrl && <img className="combat-card-bg" src={bgUrl} alt="" draggable={false} />}
      {spriteUrl ? (
        <img className="combat-card-sprite" src={spriteUrl} alt="" draggable={false} />
      ) : (
        <CombatAvatar avatarId={c.avatarId} />
      )}
    </>
  );
}

function Bar({ value, max, kind }: { value: number; max: number; kind: "hp" | "energy" }) {
  const pct = max > 0 ? Math.max(0, Math.min(100, (value / max) * 100)) : 0;
  return (
    <span className={`combat-bar ${kind}`}>
      <span style={{ width: `${pct}%` }} />
    </span>
  );
}

function statusText(c: Combatant): string {
  const parts: string[] = [];
  if (c.unconscious) parts.push("昏迷");
  else if (c.fled) parts.push("已逃走");
  if (c.stunTurns > 0) parts.push("眩晕");
  if (c.bleedTurns > 0) parts.push(`流血${c.bleedTurns}`);
  if (c.blocking) parts.push("格挡");
  if (c.dodging) parts.push("闪避");
  if (c.disarmed) parts.push("被夺械");
  return parts.join(" · ");
}

function FighterCard({
  c,
  selected,
  onSelect,
}: {
  c: Combatant;
  selected?: boolean;
  onSelect?: () => void;
}) {
  const down = c.unconscious || c.fled;
  const inner = (
    <>
      <span className="portrait">{initialOf(c.name)}</span>
      <CombatFigure c={c} />
      <span className="combat-card-foot">
        <b>{c.name}</b>
        <em>
          {c.isPlayer ? "你" : `${c.title || "路人"} · ${c.age}岁`}
          {c.weaponName && !c.disarmed ? ` · ${c.weaponName}` : ""}
        </em>
        <span className="combat-bar-row">
          <i>生命</i>
          <Bar value={c.hp} max={c.maxHp} kind="hp" />
          <b>
            {c.hp}/{c.maxHp}
          </b>
        </span>
        <span className="combat-bar-row">
          <i>精力</i>
          <Bar value={c.energy} max={c.maxEnergy} kind="energy" />
          <b>{c.energy}</b>
        </span>
        <em>
          攻 {c.attack} · 防 {c.defense}
          {statusText(c) ? ` · ${statusText(c)}` : ""}
        </em>
      </span>
    </>
  );
  const cls = `combat-card ${paletteClass(c.id)} ${glowClass(c.glow as "green" | "blue" | "gold" | null)} ${down ? "down" : ""} ${selected ? "selected" : ""}`;
  if (onSelect) {
    return (
      <button type="button" className={cls} onClick={onSelect} disabled={down} aria-label={`选择目标${c.name}`}>
        {inner}
      </button>
    );
  }
  return <div className={cls}>{inner}</div>;
}

const KIND_LABEL: Record<string, string> = {
  assault: "冲突",
  robbery: "抢劫",
  defense: "自卫反击",
};

const OUTCOME_LABEL: Record<string, string> = {
  victory: "胜利",
  defeat: "败北",
  fled: "逃离",
  enemy_fled: "对方逃走",
  draw: "平局",
};

export function CombatStage({
  combat,
  busy,
  onAction,
  onClose,
}: {
  combat: CombatView;
  busy: boolean;
  onAction: (action: string, targetId?: string) => void;
  onClose: () => void;
}) {
  const player = combat.combatants.find((c) => c.isPlayer)!;
  const enemies = combat.combatants.filter((c) => !c.isPlayer);
  const alive = enemies.filter((c) => !c.unconscious && !c.fled);
  const [targetId, setTargetId] = useState<string>("");
  const effectiveTarget = alive.some((c) => c.id === targetId) ? targetId : alive[0]?.id;
  const logRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const el = logRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [combat.log.length]);

  const finished = combat.phase === "finished";
  return (
    <div className="combat-mask" role="dialog" aria-label="回合制战斗">
      <div className="combat-panel">
        <header className="combat-top">
          <div>
            <b>
              {KIND_LABEL[combat.kind] ?? "战斗"} · {combat.sceneName}
            </b>
            <span>{finished ? OUTCOME_LABEL[combat.outcome] ?? "战斗结束" : `第 ${combat.round} 回合`}</span>
          </div>
          {finished && (
            <button type="button" className="btn-gold small" onClick={onClose}>
              离开
            </button>
          )}
        </header>

        <div className={`combat-enemies n${enemies.length}`}>
          {enemies.map((c) => (
            <FighterCard
              key={c.id}
              c={c}
              selected={!finished && effectiveTarget === c.id}
              onSelect={finished ? undefined : () => setTargetId(c.id)}
            />
          ))}
        </div>

        <div className="combat-vs">VS</div>

        <div className="combat-player-row">
          <FighterCard c={player} />
          <div className="combat-log" ref={logRef}>
            {combat.log.map((entry, i) => (
              <p key={i} className={entry.crit ? "crit" : entry.action === "system" ? "sys" : ""}>
                {entry.text}
              </p>
            ))}
          </div>
        </div>

        {finished ? (
          <section className="combat-settlement">
            <b>{OUTCOME_LABEL[combat.outcome] ?? "战斗结束"}</b>
            <p>{combat.settlementText}</p>
            {combat.injuryLabel && <p>伤势：{combat.injuryLabel}（状态页可看恢复与治疗）</p>}
            {combat.policeNote && <p>{combat.policeNote}</p>}
            <button type="button" className="btn-gold wide" onClick={onClose}>
              回到场景
            </button>
          </section>
        ) : (
          <section className="combat-skills">
            {combat.skills.map((skill) => (
              <button
                key={skill.kind}
                type="button"
                className={skill.kind === "flee" ? "btn-ghost skill-flee" : ["block","dodge"].includes(skill.kind) ? "btn-ghost skill-def" : "btn-gold skill-atk"}
                disabled={busy || player.energy < skill.energyCost}
                title={skill.desc}
                onClick={() => onAction(skill.kind, effectiveTarget)}
              >
                {skill.label}
                <em>{skill.energyCost > 0 ? `精力 ${skill.energyCost}` : "回精力"}</em>
              </button>
            ))}
            <p className="combat-hint">点对方卡片切换目标；先手按敏捷，数值由系统结算。</p>
          </section>
        )}
      </div>
    </div>
  );
}
