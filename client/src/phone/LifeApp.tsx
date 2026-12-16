/**
* Wave 17 生活深化 UI：长期目标面板（含节日）+ 关系总览与送礼。
* 数据全走服务端 actions（getGoals/getRelationships/giveGift）。
*/
import { useCallback, useEffect, useState} from "react";
import { api, type ApiResponse} from "../api";
import { HowTo} from "../life";

type GoalsView = ApiResponse<typeof api, "getGoals">;
type RelView = ApiResponse<typeof api, "getRelationships">;

export interface LifeCardProps {
saveId: number;
busy: boolean;
act: (fn: () => Promise<string>) => Promise<void>;
money: number;
}

export function GoalsCard({ saveId, busy, act}: LifeCardProps) {
const [data, setData] = useState<GoalsView | null>(null);
const load = useCallback(async () => setData(await api.getGoals({ saveId})), [saveId]);
useEffect(() => {
void load().catch(() => undefined);
}, [load]);
if (!data) return null;
return (
<section className="phone-card">
<div className="phone-card-title">长期目标 · {data.dateText}</div>
{data.festival? (
<div className="wanted-banner">
{data.festival.ambience}兼职/摆摊客流 ×{data.festival.wageFactor}
</div>
): (
<div className="phone-card-sub">
下一个节日：{data.nextFestival.name}（{data.nextFestival.inDays} 天后）
</div>
)}
{data.claimedNow.length > 0 && (
<div className="phone-card-sub">
刚达成：{data.claimedNow.join("、")}，奖励 ¥{data.rewardTotal} 已到账。
</div>
)}
{data.goals.map((g) => {
const pct = Math.min(100, Math.round((g.value / g.target) * 100));
return (
<div key={g.id} className="meal-row">
<span className="meal-info">
<b>
{g.claimed? "✓ ": g.done? "★ ": "○ "}
{g.name} · 奖励 ¥{g.reward}
</b>
<em>
{g.desc} · 进度 {Math.min(g.value, g.target).toLocaleString()}/
{g.target.toLocaleString()}（{pct}%）
</em>
</span>
</div>
);
})}
<div className="life-btn-row">
<button
className="btn-ghost"
disabled={busy}
onClick={() =>
act(async () => {
const r = await api.getGoals({ saveId});
setData(r);
return r.claimedNow.length > 0
? `达成目标：${r.claimedNow.join("、")}，奖励 ¥${r.rewardTotal}`
: "目标进度已刷新，继续加油。";
})
}
>
刷新/领奖励
</button>
</div>
</section>
);
}

export function RelationshipsCard({ saveId, busy, act, money}: LifeCardProps) {
const [data, setData] = useState<RelView | null>(null);
const [giftId, setGiftId] = useState("flowers");
const [giftFor, setGiftFor] = useState<string | null>(null);
const load = useCallback(async () => setData(await api.getRelationships({ saveId})), [saveId]);
useEffect(() => {
void load().catch(() => undefined);
}, [load]);
if (!data) return null;
const gift = data.gifts.find((g) => g.id === giftId)?? data.gifts[0];
return (
<section className="phone-card">
<div className="phone-card-title">关系与送礼</div>
<HowTo>好感阶段：认识→朋友（20）→好友（40）→暧昧（60）→恋人（80），晋升有里程碑事件。送对偏好翻倍，生日当天额外 +5，每天每人限送一次。点某人「送礼」展开礼物。</HowTo>
{giftFor && (<>
<div className="life-btn-row gift-chip-row">
{data.gifts.map((g) => (
<button
key={g.id}
className={giftId === g.id? "btn-gold small": "btn-ghost small"}
disabled={busy}
onClick={() => setGiftId(g.id)}
>
{g.name} ¥{g.price}
</button>
))}
</div>
{gift && <div className="phone-card-sub">{gift.desc}</div>}
</>)}
{data.people.length === 0 && <div className="empty-state">还没有认识的人。</div>}
{data.people.map((p) => (
<div key={p.npcId} className="meal-row">
<span className="meal-info">
<b>
{p.name} · {p.stageLabel} · 好感 {p.affection}
</b>
<em>
{p.age}岁 · 信任 {p.trust} ·{" "}
{p.birthdayInDays === 0
? "今天生日！"
: p.birthdayInDays === 1
? "明天生日"
: `生日还有 ${p.birthdayInDays} 天`}
{p.contactAdded? " · 已加微信": ""}
</em>
</span>
{giftFor === p.npcId ? (
<button
className="btn-gold small"
disabled={busy ||!gift || money < gift.price || (p.age < 18 &&!gift.minorOk)}
onClick={() =>
act(async () => {
const r = await api.giveGift({ saveId, npcId: p.npcId, giftId: gift!.id});
setGiftFor(null);
await load();
return r.milestone? `${r.message} ${r.milestone}`: r.message;
})
}
>
送{gift?.name?? "礼物"} ¥{gift?.price}
</button>
) : (
<button className="btn-ghost small" disabled={busy} onClick={() => setGiftFor(p.npcId)}>
送礼
</button>
 )}
</div>
))}
</section>
);
}
