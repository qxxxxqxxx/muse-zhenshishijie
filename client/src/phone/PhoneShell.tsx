/**
 * 手机壳（Wave 1）：全屏浅色玻璃抽屉 + 3×3 九 App。
 * 完整实现：状态/背包/名册/相册/钱包/日程/设置与存档；Wave 2 车辆、Wave 5 微聊完整实现。
 * 状态源在 App.tsx，这里通过 props 注入 saveId/game 与刷新回调。
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { api, type ApiResponse } from "../api";
import { backdropOf } from "../backdrops";
import { NeedBar, fmtClockOfDay, fmtMinute, glowClass, initialOf, paletteClass } from "../life";
import { clearImageCache, imageCacheStats, useAssetImage } from "../imageCache";

/** 名册头像照片层（Wave 4）：资产就绪后淡入覆盖字母占位 */
function RosterAvatarImg({ avatarId }: { avatarId: string }) {
  const url = useAssetImage(avatarId);
  if (!url) return null;
  return <img className="portrait-img" src={url} alt="" draggable={false} />;
}

type GameView = ApiResponse<typeof api, "getGameState">;
type MealsView = ApiResponse<typeof api, "getHomeMeals">;
type WalletView = ApiResponse<typeof api, "getWallet">;
type InventoryView = ApiResponse<typeof api, "getInventory">;
type RosterView = ApiResponse<typeof api, "getRoster">;
type ScheduleView = ApiResponse<typeof api, "getSchedule">;
type AlbumView = ApiResponse<typeof api, "getAlbum">;
type VehiclesView = ApiResponse<typeof api, "getVehicles">;
type ChatListView = ApiResponse<typeof api, "getChatList">;
type ChatRow = ChatListView["chats"][number];
type ChatMsg = ApiResponse<typeof api, "getChatMessages">["messages"][number];
type VehicleShopView = ApiResponse<typeof api, "getVehicleShop">;
type SaveListRow = ApiResponse<typeof api, "listSaves">["saves"][number];

type AppKey = "status" | "bag" | "roster" | "album" | "chat" | "schedule" | "wallet" | "vehicle" | "settings";

const APPS: Array<{ key: AppKey; name: string; glyph: string; color: string }> = [
  { key: "status", name: "状态", glyph: "状", color: "#e0683a" },
  { key: "bag", name: "背包", glyph: "包", color: "#c98a3d" },
  { key: "roster", name: "名册", glyph: "册", color: "#7a9e7e" },
  { key: "album", name: "相册", glyph: "相", color: "#6d8ea0" },
  { key: "chat", name: "微聊", glyph: "聊", color: "#5aa469" },
  { key: "schedule", name: "日程", glyph: "程", color: "#b56576" },
  { key: "wallet", name: "钱包", glyph: "钱", color: "#d9a441" },
  { key: "vehicle", name: "车辆", glyph: "车", color: "#778da9" },
  { key: "settings", name: "设置与存档", glyph: "设", color: "#8f8273" },
];

const BILL_LABELS: Record<string, string> = {
  rent: "房租",
  utilities: "水电煤",
  phone: "话费",
  insurance: "车险",
  loan: "贷款月供",
};

function errText(e: unknown): string {
  return e instanceof Error ? e.message : String(e);
}

function relationStage(affection: number, contactAdded: boolean): string {
  if (contactAdded) return "已加微信";
  if (affection >= 30) return "亲近";
  if (affection >= 10) return "熟络";
  if (affection >= 1) return "认识";
  return "初识";
}

export interface PhoneShellProps {
  /** 打开手机时直接进的 App（交通面板未购车辆引导 / 通知跳转用） */
  initialApp?: "vehicle" | "chat" | "wallet" | "status" | null;
  /** 未读通知数（Wave 5：手机桌面提醒 + 微聊红点） */
  notificationsUnread?: number;
  onOpenNotifications?: () => void;
  saveId: number;
  game: GameView;
  onClose: () => void;
  /** 状态变更后统一刷新（getGameState + getScenePeople + listTravelOptions） */
  onRefresh: () => Promise<void>;
  onToast: (text: string) => void;
  onBackToSaves: () => void;
  onOpenApiSettings: () => void;
  apiEnabled: boolean;
}

export function PhoneShell({ initialApp, saveId, game, onClose, onRefresh, onToast, onBackToSaves, onOpenApiSettings, apiEnabled, notificationsUnread = 0, onOpenNotifications }: PhoneShellProps) {
  const [app, setApp] = useState<AppKey | null>(initialApp ?? null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [meals, setMeals] = useState<MealsView | null>(null);
  const [wallet, setWallet] = useState<WalletView | null>(null);
  const [inventory, setInventory] = useState<InventoryView | null>(null);
  const [roster, setRoster] = useState<RosterView | null>(null);
  const [schedule, setSchedule] = useState<ScheduleView | null>(null);
  const [album, setAlbum] = useState<AlbumView | null>(null);
  const [vehicles, setVehicles] = useState<VehiclesView | null>(null);
  const [cacheCount, setCacheCount] = useState<number | null>(null);
  const [cacheBytes, setCacheBytes] = useState<number | null>(null);
  const [savesList, setSavesList] = useState<SaveListRow[] | null>(null);
  const [confirmKey, setConfirmKey] = useState("");

  useEffect(() => {
    if (app !== "settings") return;
    let alive = true;
    void imageCacheStats().then((stats) => {
      if (alive) {
        setCacheCount(stats.count);
        setCacheBytes(stats.bytes);
      }
    });
    void api
      .listSaves({})
      .then((res) => {
        if (alive) setSavesList(res.saves);
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [app]);
  const [vehicleShop, setVehicleShop] = useState<VehicleShopView | null>(null);
  // 微聊（Wave 5）
  const [chats, setChats] = useState<ChatListView | null>(null);
  const [chatNpc, setChatNpc] = useState<ChatRow | null>(null);
  const [chatMsgs, setChatMsgs] = useState<ChatMsg[]>([]);
  const [chatInput, setChatInput] = useState("");
  const [chatTyping, setChatTyping] = useState(false);
  const chatPollRef = useRef<number | null>(null);
  const chatScrollRef = useRef<HTMLDivElement | null>(null);

  const stopChatPoll = useCallback(() => {
    if (chatPollRef.current !== null) {
      window.clearInterval(chatPollRef.current);
      chatPollRef.current = null;
    }
    setChatTyping(false);
  }, []);
  useEffect(() => stopChatPoll, [stopChatPoll]);
  useEffect(() => {
    const el = chatScrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [chatMsgs, chatTyping, chatNpc]);
  /** 车店每个车型的付款选择：0=全款，其余为贷款期数 */
  const [payChoice, setPayChoice] = useState<Record<string, number>>({});

  const p = game.player;
  const atHome = p.currentSceneId === game.home.homeSceneId;
  const canSleep = atHome || p.currentSceneId === "scene_univ_dorm_3";

  const loadApp = useCallback(
    async (key: AppKey) => {
      setError("");
      try {
        if (key === "status") setMeals(await api.getHomeMeals({ saveId }));
        else if (key === "wallet") setWallet(await api.getWallet({ saveId }));
        else if (key === "bag") setInventory(await api.getInventory({ saveId }));
        else if (key === "roster") setRoster(await api.getRoster({ saveId }));
        else if (key === "schedule") setSchedule(await api.getSchedule({ saveId }));
        else if (key === "album") setAlbum(await api.getAlbum({ saveId }));
        else if (key === "chat") setChats(await api.getChatList({ saveId }));
        else if (key === "vehicle") {
          const [owned, shop] = await Promise.all([
            api.getVehicles({ saveId }),
            api.getVehicleShop({ saveId }),
          ]);
          setVehicles(owned);
          setVehicleShop(shop);
        }
      } catch (e) {
        setError(errText(e));
      }
    },
    [saveId],
  );

  useEffect(() => {
    if (app) void loadApp(app);
  }, [app, loadApp]);

  async function act(fn: () => Promise<string>) {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const message = await fn();
      await onRefresh();
      if (app) await loadApp(app);
      if (message) onToast(message);
    } catch (e) {
      setError(errText(e));
    } finally {
      setBusy(false);
    }
  }

  const eat = (itemId: string, source: "shop" | "bag") =>
    act(async () => {
      const res = await api.eatMeal({ saveId, itemId, source });
      return [...res.deltas, ...res.notifications].join("；");
    });

  const wait = (minutes: number) =>
    act(async () => {
      const res = await api.waitMinutes({ saveId, minutes });
      return [`等了 ${minutes} 分钟，现在 ${res.timeText}`, ...res.notifications].join("；");
    });

  const sleep = () =>
    act(async () => {
      const res = await api.sleep({ saveId });
      const bills = res.bills.map((b) => `${BILL_LABELS[b.kind] ?? b.kind} ¥${b.amount}${b.paid ? " 已缴" : " 逾期"}`);
      return [`睡醒了，${res.timeText}`, ...bills, ...res.notifications].join("；");
    });

  const goHome = () =>
    act(async () => {
      const res = await api.travelTo({ saveId, sceneId: game.home.homeSceneId });
      return [`步行 ${res.minutes} 分钟，回到 ${res.sceneName}`, ...res.notifications].join("；");
    });

  const buyVehicle = (modelId: string, months: number) =>
    act(async () => {
      const res = await api.buyVehicle({
        saveId,
        modelId,
        ...(months > 0 ? { months } : {}),
      });
      return res.loan
        ? `买了${res.vehicle.name}：首付 ¥${res.paidNow}，月供 ¥${res.loan.monthlyPayment}，现金剩 ¥${res.money}`
        : `买了${res.vehicle.name} ¥${res.paidNow}，现金剩 ¥${res.money}`;
    });

  const payBill = (billId: number) =>
    act(async () => {
      const res = await api.payBill({ saveId, billId });
      return `已补缴${BILL_LABELS[res.bill.kind] ?? res.bill.kind} ¥${res.bill.amount}，现金剩 ¥${res.money}`;
    });


  // Wave 7 设置与存档：成人模式 / 删档（二次确认）/ 导出摘要
  const nextSlot = (() => {
    if (!savesList) return null;
    const max = savesList.reduce((m, sv) => Math.max(m, sv.slot), 0);
    return max >= 20 ? null : max + 1;
  })();

  const toggleAdultMode = async () => {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const res = await api.updateSettings({ saveId, adultMode: !game.settings.adultMode });
      setConfirmKey("");
      await onRefresh();
      onToast(res.settings.adultMode ? "成人模式已开启" : "成人模式已关闭，亲近向入口已隐藏");
    } catch (e) {
      setError(errText(e));
    } finally {
      setBusy(false);
    }
  };

  const deleteSaveRow = async (targetSaveId: number) => {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await api.deleteSave({ saveId: targetSaveId });
      setConfirmKey("");
      if (targetSaveId === saveId) {
        onToast("当前存档已删除");
        onBackToSaves();
        return;
      }
      const res = await api.listSaves({});
      setSavesList(res.saves);
      onToast("存档已删除");
    } catch (e) {
      setError(errText(e));
    } finally {
      setBusy(false);
    }
  };

  const exportCurrentSave = async (copyOnly: boolean) => {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const res = await api.exportSave({ saveId });
      const text = JSON.stringify(res.summary, null, 2);
      if (copyOnly) {
        await navigator.clipboard.writeText(text);
        onToast("存档 JSON 已复制");
      } else {
        const url = URL.createObjectURL(new Blob([text], { type: "application/json" }));
        const a = document.createElement("a");
        a.href = url;
        a.download = res.filename;
        a.click();
        window.setTimeout(() => URL.revokeObjectURL(url), 1000);
        onToast("存档 JSON 已导出");
      }
    } catch (e) {
      setError(errText(e));
    } finally {
      setBusy(false);
    }
  };

  const openChat = async (row: ChatRow) => {
    setError("");
    setChatNpc(row);
    setChatMsgs([]);
    try {
      const res = await api.getChatMessages({ saveId, npcId: row.npcId });
      setChatMsgs(res.messages);
      setChats(await api.getChatList({ saveId }));
    } catch (e) {
      setError(errText(e));
    }
  };

  const sendChat = async () => {
    const text = chatInput.trim();
    if (!chatNpc || !text || chatTyping) return;
    setChatInput("");
    setError("");
    const npcId = chatNpc.npcId;
    try {
      const sent = await api.sendChatMessage({ saveId, npcId, text });
      setChatMsgs((prev) => [
        ...prev,
        { id: sent.messageId, role: "player" as const, text, minute: p.gameMinute, timeText: p.timeText },
      ]);
      setChatTyping(true);
      const deadline = Date.now() + 60_000;
      chatPollRef.current = window.setInterval(() => {
        void (async () => {
          try {
            const r = await api.getChatReply({ saveId, npcId, messageId: sent.messageId });
            if (r.status !== "pending" && r.reply) {
              stopChatPoll();
              const res = await api.getChatMessages({ saveId, npcId });
              setChatMsgs(res.messages);
              setChats(await api.getChatList({ saveId }));
            } else if (Date.now() > deadline) {
              stopChatPoll();
              const res = await api.getChatMessages({ saveId, npcId });
              setChatMsgs(res.messages);
            }
          } catch {
            if (Date.now() > deadline) stopChatPoll();
          }
        })();
      }, 1500);
    } catch (e) {
      setError(errText(e));
      setChatInput(text);
    }
  };

  const appName = app ? APPS.find((a) => a.key === app)?.name ?? "" : "";

  return (
    <div className="phone-mask" onClick={onClose}>
      <div className="phone-panel" onClick={(e) => e.stopPropagation()}>
        <div className="phone-grab" />
        <header className="phone-top">
          {app ? (
            <button
              className="phone-back"
              onClick={() => {
                if (app === "chat" && chatNpc) {
                  stopChatPoll();
                  setChatNpc(null);
                  void loadApp("chat");
                } else setApp(null);
              }}
              aria-label="返回"
            >
              ‹
            </button>
          ) : (
            <span className="phone-back-spacer" />
          )}
          <div className="phone-title">{app === "chat" && chatNpc ? chatNpc.name : app ? appName : "手机"}</div>
          <div className="phone-status">
            {p.timeText} · 现金 ¥{p.money}
          </div>
          <button className="phone-close" onClick={onClose} aria-label="关闭手机">
            ✕
          </button>
        </header>

        {error && <div className="error-bar">{error}</div>}

        {!app && (
          <main className="phone-home">
            {(p.hungry || p.exhausted || game.billsSummary.unpaidCount > 0 || notificationsUnread > 0 || p.wanted) && (
              <div className="phone-alerts">
                {p.hungry && <span className="res-chip warn">饿了 · 饱食 {p.satiety}</span>}
                {p.exhausted && <span className="res-chip warn">很困 · 精力 {p.energy}</span>}
                {game.billsSummary.unpaidCount > 0 && (
                  <span className="res-chip warn">有 {game.billsSummary.unpaidCount} 张账单未缴</span>
                )}
                {p.wanted && <span className="res-chip warn">被通缉</span>}
                {notificationsUnread > 0 && (
                  <button className="res-chip warn chip-btn" onClick={onOpenNotifications}>
                    {notificationsUnread} 条未读通知
                  </button>
                )}
              </div>
            )}
            <div className="phone-grid">
              {APPS.map((a) => (
                <button key={a.key} className="phone-app" onClick={() => setApp(a.key)}>
                  <span className="phone-app-icon" style={{ background: a.color }}>
                    {a.glyph}
                    {a.key === "chat" && notificationsUnread > 0 && (
                      <span className="app-badge">{notificationsUnread > 99 ? "99+" : notificationsUnread}</span>
                    )}
                  </span>
                  <span className="phone-app-name">{a.name}</span>
                </button>
              ))}
            </div>
            <div className="phone-home-foot">
              {p.currentSceneName} · 住处 {game.home.homeSceneName}
            </div>
          </main>
        )}

        {app === "status" && (
          <main className="phone-sub">
            <section className="phone-card">
              <div className="phone-card-title">
                {p.name} · {p.timeText}
              </div>
              {p.wanted && <div className="wanted-banner">被通缉 · 警方已锁定嫌疑人，行事低调些</div>}
              <div className="phone-card-sub">
                {p.currentSceneName} · 现金 ¥{p.money} · 声誉 {p.reputation}
                {p.hungry ? " · 饿了" : ""}
                {p.exhausted ? " · 很困" : ""}
              </div>
              <NeedBar label="精力" value={p.energy} warnBelow={15} />
              <NeedBar label="饱食" value={p.satiety} warnBelow={20} />
              <NeedBar label="心情" value={p.mood} />
              <NeedBar label="健康" value={p.health} warnBelow={60} />
              <div className="stat-grid">
                <span>知识 {p.knowledge}</span>
                <span>魅力 {p.charm}</span>
                <span>体魄 {p.physique}</span>
                <span>敏捷 {p.agility}</span>
                <span>神经 {p.nerve}</span>
                <span>伤势 {p.injuries.length > 0 ? p.injuries.join("、") : "无"}</span>
              </div>
            </section>

            <section className="phone-card">
              <div className="phone-card-title">吃饭</div>
              {!meals && <div className="empty-state">正在看有什么吃的…</div>}
              {meals && meals.meals.length === 0 && (
                <div className="empty-state">这里没有卖吃的，背包里也没有。去便利店、食堂或商业街看看吧。</div>
              )}
              {meals?.meals.map((m, i) => (
                <div key={`${m.source}-${m.itemId}-${i}`} className="meal-row">
                  <span className="meal-info">
                    <b>{m.name}</b>
                    <em>
                      {m.source === "bag" ? `背包 ×${m.qty ?? 1}` : `¥${m.price}`} · 饱食 +{m.satiety}
                      {m.mood ? ` · 心情 +${m.mood}` : ""} · {m.minutes} 分钟
                    </em>
                  </span>
                  <button className="btn-gold small" disabled={busy} onClick={() => eat(m.itemId, m.source)}>
                    吃
                  </button>
                </div>
              ))}
            </section>

            <section className="phone-card">
              <div className="phone-card-title">等待</div>
              <div className="life-btn-row">
                {[5, 15, 30, 60, 120].map((m) => (
                  <button key={m} className="chip" disabled={busy} onClick={() => wait(m)}>
                    {m} 分钟
                  </button>
                ))}
              </div>
              <div className="phone-card-sub">等待会消耗饱食与精力，跨过午夜会结算账单与治安。</div>
            </section>

            <section className="phone-card">
              <div className="phone-card-title">睡觉</div>
              <div className="phone-card-sub">
                {canSleep
                  ? "睡到下一个早上 07:00，精力回满。"
                  : `只能在家里或宿舍睡。住处：${game.home.homeSceneName}`}
              </div>
              <div className="life-btn-row">
                {!atHome && (
                  <button className="btn-ghost" disabled={busy} onClick={goHome}>
                    回家
                  </button>
                )}
                <button className="btn-gold" disabled={busy || !canSleep} onClick={sleep}>
                  睡觉
                </button>
              </div>
            </section>
          </main>
        )}

        {app === "bag" && (
          <main className="phone-sub">
            {!inventory && <div className="empty-state">正在翻背包…</div>}
            {inventory && inventory.items.length === 0 && <div className="empty-state">背包是空的。</div>}
            {inventory?.items.map((item) => (
              <div key={item.itemId} className="meal-row">
                <span className="meal-info">
                  <b>
                    {item.name} ×{item.qty}
                  </b>
                  <em>{item.desc}</em>
                </span>
                {item.usable && (
                  <button className="btn-gold small" disabled={busy} onClick={() => eat(item.itemId, "bag")}>
                    吃掉
                  </button>
                )}
              </div>
            ))}
          </main>
        )}

        {app === "roster" && (
          <main className="phone-sub">
            {!roster && <div className="empty-state">正在翻名册…</div>}
            {roster && roster.people.length === 0 && (
              <div className="empty-state">还没有认识的人。去场景里点一个人聊聊吧。</div>
            )}
            <div className="roster-grid">
              {roster?.people.map((person) => (
                <div key={person.npcId} className="roster-card">
                  <div className={`person-card roster-portrait ${paletteClass(person.npcId)} ${glowClass(person.glow)}`}>
                    <span className="portrait">{initialOf(person.name)}</span>
                    <RosterAvatarImg avatarId={person.avatarId} />
                    {person.appearanceScore > 0 && (
                      <span className={`score-pill ${person.glow ? `t-${person.glow}` : ""}`}>{person.appearanceScore}</span>
                    )}
                    <span className="person-foot">
                      <span className="person-name">{person.name}</span>
                      <span className="person-sub">
                        {person.gender === "f" ? "女" : "男"} · {person.age}岁
                      </span>
                      <span className="person-role">{person.title}</span>
                    </span>
                  </div>
                  <div className="roster-meta">
                    <b>{relationStage(person.affection, person.contactAdded)}</b>
                    <span>
                      好感 {person.affection} · 信任 {person.trust}
                    </span>
                    {person.knownClues.map((clue, i) => (
                      <span key={i} className="roster-clue">
                        {clue}
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </main>
        )}

        {app === "album" && (
          <main className="phone-sub">
            {!album && <div className="empty-state">正在翻相册…</div>}
            {album && album.scenes.length === 0 && <div className="empty-state">还没有到访记录。</div>}
            <div className="album-grid">
              {album?.scenes.map((scene) => (
                <div key={scene.sceneId} className="album-card">
                  <div className="album-thumb" style={{ backgroundImage: `url("${backdropOf(scene.sceneId)}")` }} />
                  <div className="album-meta">
                    <b>{scene.name}</b>
                    <span>
                      {scene.districtName}
                      {scene.firstVisitedText ? ` · ${scene.firstVisitedText}` : ""}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </main>
        )}

        {app === "wallet" && (
          <main className="phone-sub">
            {!wallet && <div className="empty-state">正在打开钱包…</div>}
            {wallet && (
              <>
                <section className="phone-card">
                  <div className="phone-card-title">现金 ¥{wallet.money}</div>
                  <div className="phone-card-sub">
                    下一账期：第{game.billsSummary.nextDueDay + 1}天 · 约 ¥{game.billsSummary.nextDueAmount}
                    {game.billsSummary.unpaidCount > 0 ? ` · ${game.billsSummary.unpaidCount} 张未缴` : ""}
                  </div>
                </section>
                <section className="phone-card">
                  <div className="phone-card-title">账单</div>
                  {wallet.bills.length === 0 && <div className="empty-state">还没有账单。房租/水电/话费每 30 天一期。</div>}
                  {wallet.bills.map((bill) => (
                    <div key={bill.id} className="meal-row">
                      <span className="meal-info">
                        <b>
                          {BILL_LABELS[bill.kind] ?? bill.kind} ¥{bill.amount}
                        </b>
                        <em>
                          {bill.dueText} ·{" "}
                          {bill.status === "paid" ? "已缴" : bill.status === "overdue" ? "已逾期" : "待缴"}
                          {bill.autoPay ? " · 自动扣款" : ""}
                        </em>
                      </span>
                      {bill.status !== "paid" && (
                        <button className="btn-gold small" disabled={busy} onClick={() => payBill(bill.id)}>
                          补缴
                        </button>
                      )}
                    </div>
                  ))}
                </section>
                {wallet.loans.length > 0 && (
                  <section className="phone-card">
                    <div className="phone-card-title">贷款</div>
                    {wallet.loans.map((loan) => (
                      <div key={loan.id} className="meal-row">
                        <span className="meal-info">
                          <b>购车贷款</b>
                          <em>
                            剩余 ¥{loan.remaining} · 月供 ¥{loan.monthlyPayment} ·{" "}
                            {loan.status === "paid" ? "已还清" : `下次还款第${loan.nextDueDay + 1}天`}
                          </em>
                        </span>
                      </div>
                    ))}
                  </section>
                )}
                <section className="phone-card">
                  <div className="phone-card-title">流水</div>
                  {wallet.transactions.length === 0 && <div className="empty-state">还没有流水。</div>}
                  {wallet.transactions.map((tx, i) => (
                    <div key={i} className="tx-row">
                      <span className="tx-info">
                        <b>{tx.text}</b>
                        <em>{fmtMinute(tx.minute)}</em>
                      </span>
                      {tx.delta !== undefined && tx.delta !== 0 && (
                        <span className={`tx-delta ${tx.delta > 0 ? "plus" : "minus"}`}>
                          {tx.delta > 0 ? `+¥${tx.delta}` : `−¥${-tx.delta}`}
                        </span>
                      )}
                    </div>
                  ))}
                </section>
              </>
            )}
          </main>
        )}

        {app === "schedule" && (
          <main className="phone-sub">
            {!schedule && <div className="empty-state">正在看日程…</div>}
            {schedule && (
              <>
                <div className="phone-card-sub sched-head">{schedule.timeText} 的安排</div>
                {schedule.entries.length === 0 && <div className="empty-state">今天没有安排。自由活动吧。</div>}
                {schedule.entries.map((entry, i) => (
                  <div key={i} className="sched-row">
                    <span className="sched-time">
                      {fmtClockOfDay(entry.startMin)}–{fmtClockOfDay(entry.endMin)}
                    </span>
                    <span className="meal-info">
                      <b>{entry.title}</b>
                      {(entry.sceneName || entry.npcName) && (
                        <em>{[entry.sceneName, entry.npcName].filter(Boolean).join(" · ")}</em>
                      )}
                    </span>
                  </div>
                ))}
              </>
            )}
          </main>
        )}

        {app === "vehicle" && (
          <main className="phone-sub">
            {!vehicles && <div className="empty-state">正在看车库…</div>}
            {vehicles && (
              <section className="phone-card">
                <div className="phone-card-title">我的车</div>
                {vehicles.vehicles.length === 0 && (
                  <div className="empty-state">还没有车。步行、公交、网约车先凑合，或在下面买一辆。</div>
                )}
                {vehicles.vehicles.map((vehicle) => (
                  <div key={vehicle.id} className="vehicle-row">
                    <div className="meal-row">
                      <span className="meal-info">
                        <b>{vehicle.name}</b>
                        <em>
                          {vehicle.kind === "ebike" ? "电动车" : "汽车"} · 车况 {vehicle.condition} · 购入 ¥
                          {vehicle.purchasePrice}
                          {vehicle.loanRemaining !== undefined && vehicle.loanRemaining > 0
                            ? ` · 贷款剩余 ¥${vehicle.loanRemaining}`
                            : ""}
                        </em>
                      </span>
                    </div>
                    <NeedBar
                      label={vehicle.kind === "ebike" ? "电量" : "油量"}
                      value={vehicle.batteryOrFuel}
                      warnBelow={15}
                    />
                    {vehicle.kind === "ebike" && vehicle.batteryOrFuel < 15 && (
                      <div className="phone-card-sub">电量低于 15% 骑不了，记得充电。</div>
                    )}
                  </div>
                ))}
                {vehicles.loans.length > 0 && (
                  <>
                    <div className="phone-card-title vehicle-loan-title">贷款</div>
                    {vehicles.loans.map((loan) => (
                      <div key={loan.id} className="meal-row">
                        <span className="meal-info">
                          <b>购车贷款</b>
                          <em>
                            剩余 ¥{loan.remaining} · 月供 ¥{loan.monthlyPayment} ·{" "}
                            {loan.status === "paid" ? "已还清" : `下次还款第${loan.nextDueDay + 1}天`}
                          </em>
                        </span>
                      </div>
                    ))}
                  </>
                )}
              </section>
            )}
            {vehicleShop && (
              <section className="phone-card">
                <div className="phone-card-title">车店 · 现金 ¥{vehicleShop.money}</div>
                {vehicleShop.models.map((model) => {
                  const choice = payChoice[model.modelId] ?? (model.canLoan ? 24 : 0);
                  const payNow = choice > 0 ? model.downPayment : model.price;
                  const monthly =
                    model.monthlyByMonths.find((m) => m.months === choice)?.monthlyPayment ?? 0;
                  const affordable = vehicleShop.money >= payNow;
                  return (
                    <div key={model.modelId} className="vehicle-shop-row">
                      <div className="meal-row">
                        <span className="meal-info">
                          <b>
                            {model.name}
                            {model.owned ? " · 已购" : ""}
                          </b>
                          <em>
                            ¥{model.price}
                            {model.canLoan ? ` · 首付 ¥${model.downPayment} · 车险 ¥120/月` : " · 无贷款"}
                          </em>
                          <em>{model.desc}</em>
                        </span>
                      </div>
                      {model.canLoan && (
                        <div className="life-btn-row">
                          <button
                            className={`chip ${choice === 0 ? "on" : ""}`}
                            disabled={busy}
                            onClick={() => setPayChoice((prev) => ({ ...prev, [model.modelId]: 0 }))}
                          >
                            全款
                          </button>
                          {model.monthsOptions.map((months) => (
                            <button
                              key={months}
                              className={`chip ${choice === months ? "on" : ""}`}
                              disabled={busy}
                              onClick={() =>
                                setPayChoice((prev) => ({ ...prev, [model.modelId]: months }))
                              }
                            >
                              {months} 期
                            </button>
                          ))}
                        </div>
                      )}
                      <div className="life-btn-row">
                        <span className="phone-card-sub vehicle-pay-note">
                          {choice > 0
                            ? `现在付首付 ¥${payNow}，之后月供 ¥${monthly}`
                            : `现在付全款 ¥${payNow}`}
                          {affordable ? "" : " · 现金不够"}
                        </span>
                        <button
                          className="btn-gold small"
                          disabled={busy || !affordable}
                          onClick={() => buyVehicle(model.modelId, choice)}
                        >
                          购买
                        </button>
                      </div>
                    </div>
                  );
                })}
              </section>
            )}
          </main>
        )}

        {app === "chat" && !chatNpc && (
          <main className="phone-sub">
            {!chats && <div className="empty-state">正在打开微聊…</div>}
            {chats && chats.chats.length === 0 && (
              <div className="empty-state">
                还没有联系人。
                <br />
                在场景里点一个人聊聊，聊得投机时问一句「可以加个微信吗」，加了就能在这里聊天。
              </div>
            )}
            {chats?.chats.map((row) => (
              <button key={row.npcId} className="chat-list-row" onClick={() => void openChat(row)}>
                <span className={`chat-avatar ${paletteClass(row.npcId)}`}>
                  <span className="portrait">{initialOf(row.name)}</span>
                  <RosterAvatarImg avatarId={row.avatarId} />
                  {row.unread > 0 && <span className="app-badge">{row.unread}</span>}
                </span>
                <span className="chat-list-info">
                  <b>
                    {row.name}
                    <em>{row.title}</em>
                  </b>
                  <span className="chat-last">{row.lastText}</span>
                </span>
                <span className="chat-list-time">{row.lastMinuteText}</span>
              </button>
            ))}
          </main>
        )}

        {app === "chat" && chatNpc && (
          <main className="phone-sub chat-page">
            <div className="chat-scroll" ref={chatScrollRef}>
              {chatMsgs.length === 0 && (
                <div className="empty-state">和{chatNpc.name}打个招呼吧。</div>
              )}
              {chatMsgs.map((m) => (
                <div key={m.id} className={`chat-row ${m.role}`}>
                  {m.role === "npc" && (
                    <span className={`chat-avatar small ${paletteClass(chatNpc.npcId)}`}>
                      <span className="portrait">{initialOf(chatNpc.name)}</span>
                      <RosterAvatarImg avatarId={chatNpc.avatarId} />
                    </span>
                  )}
                  <span className="chat-bubble-wrap">
                    <span className="chat-bubble">{m.text}</span>
                    <span className="chat-time">{m.timeText}</span>
                  </span>
                </div>
              ))}
              {chatTyping && (
                <div className="chat-row npc">
                  <span className={`chat-avatar small ${paletteClass(chatNpc.npcId)}`}>
                    <span className="portrait">{initialOf(chatNpc.name)}</span>
                    <RosterAvatarImg avatarId={chatNpc.avatarId} />
                  </span>
                  <span className="chat-bubble typing">对方正在输入…</span>
                </div>
              )}
            </div>
            <div className="chat-input-row">
              <input
                className="chat-input"
                value={chatInput}
                placeholder={`发消息给${chatNpc.name}`}
                onChange={(e) => setChatInput(e.target.value.slice(0, 500))}
                onKeyDown={(e) => {
                  if (e.key === "Enter") void sendChat();
                }}
              />
              <button className="btn-gold small" disabled={!chatInput.trim() || chatTyping} onClick={() => void sendChat()}>
                发送
              </button>
            </div>
          </main>
        )}

        {app === "settings" && (
          <main className="phone-sub">
            <section className="phone-card">
              <div className="phone-card-title">存档</div>
              <div className="phone-card-sub">
                {game.save.name} · 档位 {game.save.slot} · {p.name}
                <br />
                {p.currentSceneName} · {p.timeText} · 住处 {game.home.homeSceneName}
              </div>
              <div className="life-btn-row">
                <button className="btn-ghost" disabled={busy} onClick={onBackToSaves}>
                  返回存档列表
                </button>
                <button className="btn-ghost" disabled={busy} onClick={() => void exportCurrentSave(false)}>
                  导出存档 JSON
                </button>
                <button className="btn-ghost" disabled={busy} onClick={() => void exportCurrentSave(true)}>
                  复制导出 JSON
                </button>
              </div>
              {savesList && (
                <div className="settings-save-list">
                  {savesList.map((sv) => (
                    <div key={sv.saveId} className="settings-save-row">
                      <span className="settings-save-info">
                        档位 {sv.slot} · {sv.playerName} · {sv.currentSceneName} · {sv.timeText}
                        {sv.saveId === saveId ? "（当前）" : ""}
                      </span>
                      {confirmKey === `delete:${sv.saveId}` ? (
                        <>
                          <button
                            className="btn-danger small"
                            disabled={busy}
                            onClick={() => void deleteSaveRow(sv.saveId)}
                          >
                            确认删除
                          </button>
                          <button className="btn-ghost small" disabled={busy} onClick={() => setConfirmKey("")}>
                            取消
                          </button>
                        </>
                      ) : (
                        <button
                          className="btn-ghost small"
                          disabled={busy}
                          onClick={() => setConfirmKey(`delete:${sv.saveId}`)}
                        >
                          删除
                        </button>
                      )}
                    </div>
                  ))}
                  <div className="phone-card-sub">
                    {nextSlot === null
                      ? "档位已满（20 个），删掉一个旧档才能新建。"
                      : `新建存档将使用档位 ${nextSlot}（在存档列表页填名字开始）。删档不可恢复，关联数据一并清理，全局图片资产保留。`}
                  </div>
                </div>
              )}
            </section>
            <section className="phone-card">
              <div className="phone-card-title">内容设置</div>
              <div className="phone-card-sub">
                成人模式{game.settings.adultMode ? "已开启" : "已关闭"}：关闭后隐藏加微信/请喝奶茶等亲近向快捷入口。
                未成年角色在任何设置下都只有普通互动，服务端硬限制不变。
              </div>
              <div className="life-btn-row">
                {confirmKey === "adult" ? (
                  <>
                    <button className="btn-gold small" disabled={busy} onClick={() => void toggleAdultMode()}>
                      {game.settings.adultMode ? "确认关闭成人模式" : "确认开启成人模式（我已成年）"}
                    </button>
                    <button className="btn-ghost small" disabled={busy} onClick={() => setConfirmKey("")}>
                      取消
                    </button>
                  </>
                ) : (
                  <button className="btn-ghost" disabled={busy} onClick={() => setConfirmKey("adult")}>
                    {game.settings.adultMode ? "关闭成人模式" : "开启成人模式"}
                  </button>
                )}
              </div>
            </section>
            <section className="phone-card">
              <div className="phone-card-title">AI 接口</div>
              <div className="phone-card-sub">
                {apiEnabled ? "自有 API 启用中（密钥只存本机）" : "当前使用 Muse 内置 AI（队列 + 5 秒轮询）"}
              </div>
              <div className="life-btn-row">
                <button className="btn-ghost" disabled={busy} onClick={onOpenApiSettings}>
                  AI 接口设置
                </button>
              </div>
            </section>
            <section className="phone-card">
              <div className="phone-card-title">本机图片缓存</div>
              <div className="phone-card-sub">
                头像 / 地图 / 场景图缓存在本机（IndexedDB）
                {cacheCount !== null
                  ? `，当前 ${cacheCount} 张${cacheBytes !== null ? `，约 ${(cacheBytes / 1024 / 1024).toFixed(1)} MB` : ""}`
                  : ""}
                。清理后下次打开会重新拉取。
              </div>
              <div className="life-btn-row">
                <button
                  className="btn-ghost"
                  disabled={busy}
                  onClick={() => {
                    void (async () => {
                      await clearImageCache();
                      setCacheCount(0);
                      setCacheBytes(0);
                      onToast("本机图片缓存已清理");
                    })();
                  }}
                >
                  清理图片缓存
                </button>
              </div>
            </section>
          </main>
        )}
      </div>
    </div>
  );
}
