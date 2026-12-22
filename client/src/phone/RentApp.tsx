/**
 * Wave 15 租房 App + 状态页住房卡：房源（中介/小红书/全市）、看房、签约、退租、
 * 无房睡眠、合租冲突、新档引导链。数据全走服务端 actions。
 */
import { fmtDateOfDay } from "../life";
import { useCallback, useEffect, useState } from "react";
import { api, type ApiResponse } from "../api";

type HomeView = ApiResponse<typeof api, "getHome">;
type RentalsView = ApiResponse<typeof api, "getRentals">;
type Listing = RentalsView["listings"][number];
type HousesView = ApiResponse<typeof api, "getHousesForSale">;
type House = HousesView["houses"][number];

export interface RentAppProps {
  saveId: number;
  busy: boolean;
  act: (fn: () => Promise<string>) => Promise<void>;
  currentSceneId: string;
  money: number;
}

function ListingRow({
  listing,
  busy,
  money,
  atDoor,
  onView,
  onSign,
}: {
  listing: Listing;
  busy: boolean;
  money: number;
  atDoor: boolean;
  onView: () => void;
  onSign: (months: 1 | 3) => void;
}) {
  return (
    <div className="meal-row">
      <span className="meal-info">
        <b>
          {listing.compoundName} · {listing.layout} {listing.area}㎡ · ¥{listing.monthlyRent}/月
          {listing.shared ? " · 合租" : ""}
        </b>
        <em>
          {listing.districtName} · {listing.tierLabel} · {listing.doorName} · 押一付一 ¥{listing.upfront1} / 押一付三 ¥
          {listing.upfront3} · 水电约 ¥{listing.utilitiesMonthly}/月
          {listing.roommate ? ` · 室友${listing.roommate.name}（${listing.roommate.job}）` : ""}
        </em>
        <em>家具：{listing.furniture.join("、")} · 房东{listing.landlordName}</em>
      </span>
      {atDoor ? (
        <>
          <button className="btn-gold small" disabled={busy || money < listing.upfront1} onClick={() => onSign(1)}>
            押一付一签约
          </button>
          <button className="btn-ghost small" disabled={busy || money < listing.upfront3} onClick={() => onSign(3)}>
            押一付三
          </button>
        </>
      ) : (
        <button className="btn-gold small" disabled={busy} onClick={onView}>
          去看房
        </button>
      )}
    </div>
  );
}

export function HousingCard({ saveId, busy, act, currentSceneId, money }: RentAppProps) {
  const [home, setHome] = useState<HomeView | null>(null);
  const load = useCallback(async () => setHome(await api.getHome({ saveId })), [saveId]);
  useEffect(() => {
    void load().catch(() => undefined);
  }, [load]);
  const run = (fn: () => Promise<string>) =>
    act(async () => {
      const msg = await fn();
      await load();
      return msg;
    });
  if (!home) return null;
  const h = home.home;
  return (
    <section className="phone-card">
      <div className="phone-card-title">住房 · {h.homeSceneName}</div>
      {h.owned ? (
        <>
          <div className="phone-card-sub">
            自有房：{h.owned.compoundName} {h.owned.layout} {h.owned.area}㎡ · 买入价 ¥{h.owned.buyPrice} ·
            水电约 ¥{h.owned.utilitiesMonthly}/月{h.owned.loanId ? " · 房贷还款中（月供账单）" : " · 无贷款"}
          </div>
          <div className="phone-card-sub">
            家具：{h.furniture.length > 0 ? h.furniture.join("、") : "暂无房产"}
          </div>
        </>
      ) : h.lease ? (
        <>
          <div className="phone-card-sub">
            {h.lease.compoundName} {h.lease.layout} {h.lease.area}㎡ · 月租 ¥{h.lease.monthlyRent} · 押金 ¥
            {h.lease.deposit} · 水电约 ¥{h.lease.utilitiesMonthly}/月 · 下次交租{fmtDateOfDay(h.lease.nextRentDay, true)} ·
            房东{h.lease.landlordName}
            {h.lease.roommate ? ` · 室友${h.lease.roommate.name}（${h.lease.roommate.job}）` : ""}
          </div>
          <div className="phone-card-sub">家具：{h.lease.furniture.join("、")}</div>
          {h.conflict && (
            <>
              <div className="wanted-banner">合租冲突：{h.conflict.label}</div>
              <div className="life-btn-row">
                <button
                  className="btn-gold"
                  disabled={busy || money < 60}
                  onClick={() =>
                    run(async () => (await api.resolveRoommateConflict({ saveId, choice: "pay" })).message)
                  }
                >
                  请夜宵赔礼 ¥60
                </button>
                <button
                  className="btn-ghost"
                  disabled={busy}
                  onClick={() =>
                    run(async () => (await api.resolveRoommateConflict({ saveId, choice: "talk" })).message)
                  }
                >
                  沟通约定
                </button>
                <button
                  className="btn-ghost"
                  disabled={busy}
                  onClick={() =>
                    run(async () => (await api.resolveRoommateConflict({ saveId, choice: "ignore" })).message)
                  }
                >
                  不管
                </button>
              </div>
            </>
          )}
          <div className="life-btn-row">
            <button
              className="btn-ghost"
              disabled={busy}
              onClick={() =>
                run(async () => {
                  const r = await api.endLease({ saveId });
                  return [r.message, ...r.notifications].join("；");
                })
              }
            >
              退租（押金结算）
            </button>
          </div>
        </>
      ) : h.hasHome ? (
        <div className="phone-card-sub">合租小屋 · 自动缴租</div>
      ) : (
        <>
          <div className="phone-card-sub">
            暂无住所。最便宜租房首付约 ¥{home.cheapestUpfront}，去「租房」App 或小红书招租帖看房签约。
          </div>
          {home.guide.map((g) => (
            <div key={g.key} className="phone-card-sub">
              {g.done ? "✓" : "○"} {g.label}
            </div>
          ))}
          <div className="phone-card-sub">无房过夜</div>
          <div className="life-btn-row">
            {home.homelessOptions.map((o) => (
              <button
                key={o.kind}
                className="btn-gold"
                disabled={busy || money < o.cost}
                onClick={() =>
                  run(async () => {
                    const r = await api.sleepHomeless({
                      saveId,
                      kind: o.kind as "internet_cafe" | "hotel" | "bench",
                    });
                    return [r.message, ...r.notifications].join("；");
                  })
                }
              >
                {o.label} ¥{o.cost}（精力{o.energy}）
              </button>
            ))}
          </div>
        </>
      )}
      <div className="phone-card-sub">当前场景 {currentSceneId === h.homeSceneId && h.hasHome ? "就是家里" : "不在家里"}</div>
    </section>
  );
}


function HouseRow({ house, busy, money, atDoor, onView, onBuy }: {
  house: House; busy: boolean; money: number; atDoor: boolean;
  onView: () => void; onBuy: (months?: 60 | 120 | 240) => void;
}) {
  return (
    <div className="meal-row">
      <span className="meal-info">
        <b>{house.compoundName} · {house.layout} {house.area}㎡ · 总价 ¥{house.totalPrice.toLocaleString()}</b>
        <em>
          {house.districtName} · {house.tierLabel} · {house.doorName} · 单价 ¥{house.pricePerSqm}/㎡ ·
          首付 ¥{house.downPayment.toLocaleString()} · 月供 60期 ¥{house.monthly60}/120期 ¥{house.monthly120}/240期 ¥{house.monthly240}
        </em>
      </span>
      {atDoor ? (
        <>
          <button className="btn-gold small" disabled={busy || money < house.downPayment} onClick={() => onBuy(120)}>
            首付+房贷120期
          </button>
          <button className="btn-ghost small" disabled={busy || money < house.downPayment} onClick={() => onBuy(240)}>
            240期
          </button>
          <button className="btn-ghost small" disabled={busy || money < house.totalPrice} onClick={() => onBuy()}>
            全款
          </button>
        </>
      ) : (
        <button className="btn-gold small" disabled={busy} onClick={onView}>去看房</button>
      )}
    </div>
  );
}

export function BuyHouseSection({ saveId, busy, act, currentSceneId, money }: RentAppProps) {
  const [data, setData] = useState<HousesView | null>(null);
  const load = useCallback(async () => setData(await api.getHousesForSale({ saveId })), [saveId]);
  useEffect(() => { void load().catch(() => undefined); }, [load]);
  const run = (fn: () => Promise<string>) => act(async () => { const m = await fn(); await load(); return m; });
  if (!data) return null;
  return (
    <section className="phone-card">
      <div className="phone-card-title">买房安家</div>
      {data.owned && data.sellQuote ? (
        <>
          <div className="phone-card-sub">
            自有房 {data.owned.compoundName}{data.owned.doorName}：当前估价 ¥{data.sellQuote.marketPrice.toLocaleString()}
            （波动 {data.sellQuote.swingPct >= 0 ? "+" : ""}{data.sellQuote.swingPct}%），卖房净得约 ¥
            {data.sellQuote.netProceeds.toLocaleString()}
            {data.sellQuote.loanRemaining > 0 ? `（含结清房贷 ¥${data.sellQuote.loanRemaining.toLocaleString()}）` : ""}
          </div>
          <div className="life-btn-row">
            <button className="btn-ghost" disabled={busy}
              onClick={() => run(async () => { const r = await api.sellHouse({ saveId }); return [r.message, ...r.notifications].join("；"); })}>
              卖房结算
            </button>
          </div>
        </>
      ) : (
        <div className="phone-card-sub">首付三成，房贷 60/120/240 期年利率 5%，月供每 30 天账单。看房到房门前签约。</div>
      )}
      <div className="phone-card-sub">家具（在家添置）</div>
      <div className="life-btn-row">
        {data.furniture.map((f) => (
          <button key={f.id} className="btn-ghost small" disabled={busy || f.owned || money < f.price}
            onClick={() => run(async () => (await api.buyFurniture({ saveId, itemId: f.id })).message)}>
            {f.owned ? "✓" : ""}{f.name} ¥{f.price}
          </button>
        ))}
      </div>
      {!data.owned && data.houses.map((h) => (
        <HouseRow key={h.id} house={h} busy={busy} money={money} atDoor={currentSceneId === h.doorSceneId}
          onView={() => run(async () => { const r = await api.viewHouse({ saveId, listingId: h.id }); return [r.message, ...r.notifications].join("；"); })}
          onBuy={(months) => run(async () => { const r = await api.buyHouse({ saveId, listingId: h.id, ...(months ? { months } : {}) }); return [r.message, ...r.notifications].join("；"); })}
        />
      ))}
    </section>
  );
}

export function RentApp({ saveId, busy, act, currentSceneId, money }: RentAppProps) {
  const [channel, setChannel] = useState<"agency" | "feed" | "all">("agency");
  const [data, setData] = useState<RentalsView | null>(null);
  const load = useCallback(
    async (ch: "agency" | "feed" | "all", pay = false) =>
      setData(await api.getRentals({ saveId, channel: ch, ...(pay ? { pay: true } : {}) })),
    [saveId],
  );
  useEffect(() => {
    void load(channel).catch(() => undefined);
  }, [channel, load]);
  const run = (fn: () => Promise<string>) =>
    act(async () => {
      const msg = await fn();
      await load(channel);
      return msg;
    });
  return (
    <>
      <HousingCard saveId={saveId} busy={busy} act={act} currentSceneId={currentSceneId} money={money} />
      <section className="phone-card">
        <div className="phone-card-title">租房房源</div>
        <div className="life-btn-row">
          {(
            [
              ["agency", "中介门店"],
              ["feed", "小红书帖"],
              ["all", "全市房源"],
            ] as const
          ).map(([ch, label]) => (
            <button
              key={ch}
              className={channel === ch ? "btn-gold" : "btn-ghost"}
              disabled={busy}
              onClick={() => setChannel(ch)}
            >
              {label}
            </button>
          ))}
        </div>
        <div className="phone-card-sub">{data?.message ?? "正在找房源…"}</div>
        {data && !data.paid && channel === "agency" && (
          <div className="life-btn-row">
            <button className="btn-gold" disabled={busy || money < data.fee} onClick={() => void load("agency", true)}>
              付 ¥{data.fee} 解锁中介单
            </button>
          </div>
        )}
        {data?.listings.map((l) => (
          <ListingRow
            key={l.id}
            listing={l}
            busy={busy}
            money={money}
            atDoor={currentSceneId === l.doorSceneId}
            onView={() =>
              run(async () => {
                const r = await api.viewRental({ saveId, listingId: l.id });
                return [r.message, ...r.notifications].join("；");
              })
            }
            onSign={(months) =>
              run(async () => {
                const r = await api.signLease({ saveId, listingId: l.id, months });
                return [r.message, ...r.notifications].join("；");
              })
            }
          />
        ))}
        {data && data.listings.length === 0 && data.paid && <div className="empty-state">暂无房源</div>}
      </section>
      <BuyHouseSection saveId={saveId} busy={busy} act={act} currentSceneId={currentSceneId} money={money} />
    </>
  );
}
