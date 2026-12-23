/**
 * 手机壳（Wave 1）：全屏浅色玻璃抽屉 + 3×3 九 App。
 * 完整实现：状态/背包/名册/相册/钱包/日程/设置；Wave 2 车辆、Wave 5 微聊完整实现。
 * 状态源在 App.tsx，这里通过 props 注入 saveId/game 与刷新回调。
 */
import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import { api, type ApiResponse } from "../api";
import { callCustomAi } from "../directAi";
import { loadApiConfig } from "../storage";
import { backdropOf } from "../backdrops";
import { NeedBar, fmtClockOfDay, fmtDateOfDay, fmtMinute, glowClass, initialOf, paletteClass } from "../life";
import { clearImageCache, imageCacheStats, useAssetImage } from "../imageCache";
import {
  DIALOG_OPACITY_MAX,
  DIALOG_OPACITY_MIN,
  saveDialogOpacity,
  useDialogOpacity,
} from "../dialogPrefs";
import { BossApp, BusinessApp, FeedApp, WorkApp } from "./WorkApps";
import { HudBar } from "../HudBar";
import { HERO_BG_IDS, HERO_LOOKS, HeroAvatar, HeroFigure } from "../hero";
import { spriteFitStyle } from "../spriteFit";
import { HousingCard, RentApp } from "./RentApp";
import { GoalsCard, RelationshipsCard } from "./LifeApp";
import { actionFields } from "@hatch/space-sdk/fields" with { type: "macro" };
import type { Actions } from "../../../server/src/actions";

const FIELDS = actionFields<typeof Actions>();

/** 名册头像照片层（Wave 4）：资产就绪后淡入覆盖字母占位 */
function RosterAvatarImg({ avatarId, className = "portrait-img" }: { avatarId: string; className?: string }) {
  const url = useAssetImage(avatarId);
  if (!avatarId || !url) return null;
  // Wave 42：名册/详情卡立绘按 alpha 包围盒等比例放大贴满 3:4 卡框（同 App.tsx）
  const blank = avatarId.startsWith("blankcard_");
  const cls = blank ? `${className} blankcard-img` : className;
  const style = !blank && className.includes("sprite-img") ? spriteFitStyle(avatarId) : undefined;
  return <img className={cls} style={style} src={url} alt="" draggable={false} />;
}

function RosterBgImg({ bgId }: { bgId: string }) {
  const url = useAssetImage(bgId);
  if (!bgId || !url) return null;
  return <img className="card-bg-img" src={url} alt="" draggable={false} />;
}

type GameView = ApiResponse<typeof api, "getGameState">;
type MealsView = ApiResponse<typeof api, "getHomeMeals">;
type WalletView = ApiResponse<typeof api, "getWallet">;
type InventoryView = ApiResponse<typeof api, "getInventory">;
type RosterView = ApiResponse<typeof api, "getRoster">;
type ScheduleView = ApiResponse<typeof api, "getSchedule">;
type AlbumView = ApiResponse<typeof api, "getAlbum">;
type VehiclesView = ApiResponse<typeof api, "getVehicles">;
type EquipmentView = ApiResponse<typeof api, "getEquipment">;
type ChatListView = ApiResponse<typeof api, "getChatList">;
type ChatRow = ChatListView["chats"][number];
type ChatMsg = ApiResponse<typeof api, "getChatMessages">["messages"][number];
type VehicleShopView = ApiResponse<typeof api, "getVehicleShop">;
type SaveListRow = ApiResponse<typeof api, "listSaves">["saves"][number];

type AppKey = "status" | "bag" | "roster" | "album" | "chat" | "schedule" | "wallet" | "vehicle" | "settings" | "work" | "boss" | "feed" | "business" | "rent" | "hero" | "wallpaper";

const APPS: Array<{ key: AppKey; name: string; glyph: string; color: string }> = [
  { key: "status", name: "状态", glyph: "状", color: "#b07a5e" },
  { key: "bag", name: "背包", glyph: "包", color: "#a98a5f" },
  { key: "roster", name: "名册", glyph: "册", color: "#7d9480" },
  { key: "album", name: "相册", glyph: "相", color: "#75899a" },
  { key: "chat", name: "微聊", glyph: "聊", color: "#74997c" },
  { key: "schedule", name: "日程", glyph: "程", color: "#a37a84" },
  { key: "wallet", name: "钱包", glyph: "钱", color: "#b3945e" },
  { key: "vehicle", name: "车辆", glyph: "车", color: "#7d8a9c" },
  { key: "settings", name: "设置", glyph: "设", color: "#8a8378" },
  { key: "work", name: "工作技能", glyph: "工", color: "#6b948c" },
  { key: "boss", name: "Boss直聘", glyph: "聘", color: "#5f93a8" },
  { key: "feed", name: "小红书", glyph: "红", color: "#b06a6e" },
  { key: "business", name: "创业", glyph: "创", color: "#7d6a9e" },
  { key: "rent", name: "租房", glyph: "房", color: "#5f8a82" },
  { key: "hero", name: "形象", glyph: "形", color: "#a8738a" },
  { key: "wallpaper", name: "壁纸", glyph: "壁", color: "#6d8aa8" },
];

/** App 图标（Wave 34 生图新图标 icon_<key> 优先，缺图回退旧 phone_icon_，再缺回退字形） */
function AppIconImg({ appKey }: { appKey: AppKey }) {
  const url = useAssetImage(`icon_${appKey}`);
  const legacyUrl = useAssetImage(`phone_icon_${appKey}`);
  const src = url ?? legacyUrl;
  if (!src) return null;
  return <img className="phone-app-icon-img" src={src} alt="" draggable={false} />;
}

function WallpaperCell({ idx, on, onPick }: { idx: number; on: boolean; onPick: () => void }) {
  const url = useAssetImage(`phone_wallpaper_${idx + 1}`);
  return (
    <button className={`wallpaper-cell ${on ? "on" : ""}`} onClick={onPick} aria-label={`壁纸 ${idx + 1}`}>
      {url ? <img src={url} alt="" draggable={false} /> : <span>壁纸 {idx + 1}</span>}
      {on && <em>使用中</em>}
    </button>
  );
}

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

function HeroBgCell({ id, on, onPick }: { id: string; on: boolean; onPick: () => void }) {
  const url = useAssetImage(id);
  return (
    <button className={`hero-bg-cell ${on ? "on" : ""}`} onClick={onPick} aria-label={`背景 ${id}`}>
      {url ? <img src={url} alt="" draggable={false} loading="lazy" /> : <span>{id.slice(3)}</span>}
    </button>
  );
}

export interface PhoneShellProps {
  /** 打开手机时直接进的 App（交通面板未购车辆引导 / 通知跳转用） */
  initialApp?: "vehicle" | "chat" | "wallet" | "status" | "hero" | null;
  /** 未读通知数（Wave 5：手机桌面提醒 + 微聊红点） */
  notificationsUnread?: number;
  onOpenNotifications?: () => void;
  saveId: number;
  game: GameView;
  onClose: () => void;
  /** 状态变更后统一刷新（getGameState + getScenePeople + getSceneActions） */
  onRefresh: () => Promise<void>;
  onToast: (text: string) => void;
  onBackToSaves: () => void;
  onOpenApiSettings: () => void;
  /** 回家：关手机弹交通选择（步行/公交/打车/自有车辆） */
  onGoHome?: () => void;
  /** 行踪地点前往：关手机弹交通选择（复用回家交通弹窗） */
  onGoScene?: (sceneId: string) => void;
  apiEnabled: boolean;
}

export function PhoneShell({ initialApp, saveId, game, onClose, onRefresh, onToast, onBackToSaves, onOpenApiSettings, apiEnabled, notificationsUnread = 0, onGoHome, onGoScene }: PhoneShellProps) {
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
  const [equipment, setEquipment] = useState<EquipmentView | null>(null);
  const [openSlot, setOpenSlot] = useState<string>("");
  const [confirmKey, setConfirmKey] = useState("");
  const [homePage, setHomePage] = useState(0);
  const [statusTab, setStatusTab] = useState<"top" | "home" | "stats" | "equip" | "life">("top");
  const [statTip, setStatTip] = useState<string | null>(null);
  const [walletTab, setWalletTab] = useState<"bills" | "loans" | "tx">("bills");
  const [detailNpcId, setDetailNpcId] = useState<string | null>(null);
  const [npcDetail, setNpcDetail] = useState<ApiResponse<typeof api, "getNpcDetail"> | null>(null);
  const [wallpaperIdx, setWallpaperIdx] = useState(() => {
    try {
      return Math.min(2, Math.max(0, Number(localStorage.getItem("lzj-wallpaper") ?? 0) || 0));
    } catch {
      return 0;
    }
  });
  const wallpaperUrl = useAssetImage(`phone_wallpaper_${wallpaperIdx + 1}`);
  const dialogOpacity = useDialogOpacity();
  // Wave 22 主角形象：本地预览，点选即保存
  const [heroDraft, setHeroDraft] = useState<{ spriteId: string; bgId: string } | null>(null);
  const heroSpriteId = heroDraft?.spriteId ?? game.player.heroSpriteId;
  const heroBgId = heroDraft?.bgId ?? game.player.heroBgId;
  const heroSpriteUrl = useAssetImage(heroSpriteId);
  const saveHero = async (spriteId: string, bgId: string) => {
    setHeroDraft({ spriteId, bgId });
    try {
      await api.setHeroLook({ saveId, heroSpriteId: spriteId, heroBgId: bgId });
      await onRefresh();
      onToast("形象已保存");
    } catch (e) {
      setError(errText(e));
    }
  };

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
  const chatSpriteUrl = useAssetImage(chatNpc?.spriteId ?? "");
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
        if (key === "status") {
          const [m, eq] = await Promise.all([api.getHomeMeals({ saveId }), api.getEquipment({ saveId })]);
          setMeals(m);
          setEquipment(eq);
        }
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

  useEffect(() => {
    if (app !== "roster" || !detailNpcId) return;
    let alive = true;
    void api.getNpcDetail({ saveId, npcId: detailNpcId })
      .then((res) => { if (alive) setNpcDetail(res); })
      .catch((e) => { if (alive) setError(errText(e)); });
    return () => { alive = false; };
  }, [app, detailNpcId, saveId]);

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


  // Wave 12 属性与装备
  const equipItem = (inventoryId: number) =>
    act(async () => (await api.equipItem({ saveId, inventoryId })).message);
  const unequipItem = (slot: string) =>
    act(async () =>
      (await api.unequipItem({ saveId, slot: slot as "head" | "torso" | "legs" | "feet" | "accessory" })).message,
    );
  const repairEquipment = (inventoryId: number) =>
    act(async () => (await api.repairEquipment({ saveId, inventoryId })).message);
  const exercise = () =>
    act(async () => {
      const res = await api.exercise({ saveId });
      return [res.message, ...res.notifications].join("；");
    });
  const treatInjury = () =>
    act(async () => {
      const res = await api.treatInjury({ saveId });
      return [res.message, ...res.notifications].join("；");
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


  // Wave 7 设置：成人模式 / 删档（二次确认）/ 导出摘要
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
      onToast(res.settings.adultMode ? "成人模式已开启" : "成人模式已关");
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
        { id: sent.messageId, role: "player" as const, text, minute: p.gameMinute, timeText: p.timeText, spriteId: "" },
      ]);
      setChatTyping(true);
      // Wave47 微聊补直连：自有 API 优先认领（key 只存 localStorage），失败交回 Muse 队列兜底，不连点重试
      void (async () => {
        const cfg = loadApiConfig();
        if (!cfg.enabled || !cfg.apiKey.trim() || !cfg.baseUrl.trim() || !cfg.model.trim()) return;
        try {
          const job = await api.claimAiJob({ requestId: sent.requestId });
          if (!job.available || job.requestId === null || !job.idempotencyKey) return;
          try {
            const result = await callCustomAi(cfg, job.payload, job.instructions ?? "", 600);
            const sub = await api.submitAiResult({
              requestId: job.requestId,
              idempotencyKey: job.idempotencyKey,
              result,
            });
            if (!sub.accepted && sub.error) onToast(`自有 API 微聊未通过校验，已交回 Muse：${sub.error}`);
          } catch (e) {
            await api.releaseAiJob({ requestId: job.requestId, idempotencyKey: job.idempotencyKey }).catch(() => undefined);
            onToast(`自有 API 微聊失败，已交回 Muse 队列：${errText(e)}`);
          }
        } catch {
          /* 认领失败（可能已被 Muse 钩子认领）则不影响轮询 */
        }
      })();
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
      <div
        className={`phone-panel ${!app && wallpaperUrl ? "has-wallpaper" : ""}`}
        style={!app && wallpaperUrl ? { backgroundImage: `linear-gradient(rgba(20,16,12,0.18), rgba(20,16,12,0.42)), url(${wallpaperUrl})` } : undefined}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="phone-statusbar" aria-hidden="true">
          <span className="sb-time">{p.timeText.replace(/^\d{4}\/\d{2}\/\d{2}\s*/, "")}</span>
          <span className="sb-icons">
            <svg width="17" height="11" viewBox="0 0 17 11"><rect x="0" y="7" width="3" height="4" rx="1"/><rect x="4.5" y="5" width="3" height="6" rx="1"/><rect x="9" y="2.5" width="3" height="8.5" rx="1"/><rect x="13.5" y="0" width="3" height="11" rx="1"/></svg>
            <svg width="16" height="11" viewBox="0 0 16 11"><path d="M8 10.2 1.2 3.6a10 10 0 0 1 13.6 0Z"/></svg>
            <span className="sb-battery"><i style={{ width: `${Math.max(8, Math.min(100, p.energy))}%` }} /></span>
          </span>
        </div>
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
          <div className="phone-title">{app === "chat" && chatNpc ? chatNpc.name : app ? appName : ""}</div>
          {app && <div className="phone-status">{p.timeText}</div>}
          <button className="phone-close" onClick={onClose} aria-label="关闭手机">
            ✕
          </button>
        </header>

        {error && <div className="error-bar">{error}</div>}

        {!app && (
          <main className="phone-home">
            {(p.hungry || p.exhausted || game.billsSummary.unpaidCount > 0) && (
              <div className="phone-alerts">
                {p.hungry && <span className="res-chip warn">饿了 · 饱食 {p.satiety}</span>}
                {p.exhausted && <span className="res-chip warn">很困 · 精力 {p.energy}</span>}
                {game.billsSummary.unpaidCount > 0 && (
                  <span className="res-chip warn">有 {game.billsSummary.unpaidCount} 张账单未缴</span>
                )}
              </div>
            )}
            <div
              className="phone-pages"
              onScroll={(e) => {
                const el = e.currentTarget;
                setHomePage(Math.round(el.scrollLeft / Math.max(1, el.clientWidth)));
              }}
            >
              {Array.from({ length: Math.ceil(APPS.length / 16) }, (_, i) => APPS.slice(i * 16, i * 16 + 16)).map((pageApps, pageIdx) => (
                <div key={pageIdx} className="phone-page">
                  <div className="phone-grid">
                    {pageApps.map((a) => (
                      <button key={a.key} className="phone-app" onClick={() => setApp(a.key)}>
                        <span className="phone-app-icon" style={{ background: a.color }}>
                          <AppIconImg appKey={a.key} />
                          <span className="phone-app-glyph">{a.glyph}</span>
                          {a.key === "chat" && notificationsUnread > 0 && (
                            <span className="app-badge">{notificationsUnread > 99 ? "99+" : notificationsUnread}</span>
                          )}
                        </span>
                        <span className="phone-app-name">{a.name}</span>
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
            {APPS.length > 16 && (
              <div className="phone-dots" aria-hidden="true">
                {Array.from({ length: Math.ceil(APPS.length / 16) }, (_, i) => (
                  <i key={i} className={homePage === i ? "on" : ""} />
                ))}
              </div>
            )}
          </main>
        )}

        {app === "wallpaper" && (
          <main className="phone-sub">
            <div className="wallpaper-grid">
              {[0, 1, 2].map((idx) => (
                <WallpaperCell
                  key={idx}
                  idx={idx}
                  on={wallpaperIdx === idx}
                  onPick={() => {
                    setWallpaperIdx(idx);
                    try {
                      localStorage.setItem("lzj-wallpaper", String(idx));
                    } catch {
                      /* ignore */
                    }
                    onToast("壁纸已更换");
                  }}
                />
              ))}
            </div>
          </main>
        )}

        {app === "status" && (
          <main className="phone-sub">
            <nav className="app-tabs" aria-label="状态页签">
              {([
                ["top", "状态"],
                ["home", "住房目标"],
                ["stats", "属性"],
                ["equip", "装备"],
                ["life", "吃饭睡觉"],
              ] as const).map(([id, label]) => (
                <button
                  key={id}
                  className={`app-tab ${statusTab === id ? "on" : ""}`}
                  onClick={() => setStatusTab(id)}
                >
                  {label}
                </button>
              ))}
            </nav>
            {statusTab === "top" && (<section className="phone-card">
              <div className="status-hero-row">
                <HeroFigure spriteId={p.heroSpriteId} bgId={p.heroBgId} name={p.name} className="status-hero" />
                <div>
                  <div className="phone-card-title">
                    {p.name} · {p.timeText}
                  </div>
                  <div className="phone-card-sub">形象 · {p.heroLabel}</div>
                  <button className="btn-ghost small" onClick={() => setApp("hero")}>换形象</button>
                </div>
              </div>
              <div className="phone-card-sub">
                {p.currentSceneName} · 现金 ¥{p.money} · 声誉 {p.reputation}
                {p.hungry ? " · 饿了" : ""}
                {p.exhausted ? " · 很困" : ""}
              </div>
              <HudBar money={p.money} health={p.health} energy={p.energy} satiety={p.satiety} mood={p.mood} />
              <div className="stat-grid">
                <span>伤势 {p.injuries.length > 0 ? p.injuries.join("、") : "无"}</span>
              </div>
              <div className="life-btn-row">
                {game.home.hasHome ? (
                  <button className="btn-gold" disabled={busy} onClick={() => onGoHome?.()}>
                    回家（{game.home.homeSceneName}）
                  </button>
                ) : (
                  <button className="btn-ghost" disabled={busy} onClick={() => setApp("rent")}>
                    暂无住所 · 先租房
                  </button>
                )}
              </div>
              {equipment?.status.injury && (
                <>
                  <div className="phone-card-sub">
                    {equipment.status.injury.label}：工作效率 {Math.round(equipment.status.injury.workFactor * 100)}% ·
                    步行耗时 ×{equipment.status.injury.moveFactor} ·
                    睡眠恢复 {Math.round(equipment.status.injury.energyRecoveryFactor * 100)}% ·
                    预计{fmtDateOfDay(equipment.status.injury.recoverDay - 1)}自然恢复
                  </div>
                  <div className="life-btn-row">
                    <button
                      className="btn-gold"
                      disabled={busy || !equipment.status.injury.canTreat}
                      onClick={treatInjury}
                    >
                      {equipment.status.injury.atHospital
                        ? `治疗${equipment.status.injury.label} ¥${equipment.status.injury.treatCost}（约${equipment.status.injury.treatMinutes}分钟）`
                        : `去医院治疗（¥${equipment.status.injury.treatCost}）`}
                    </button>
                  </div>
                </>
              )}
            </section>
            )}

            {statusTab === "home" && (<>
              <HousingCard saveId={saveId} busy={busy} act={act} currentSceneId={p.currentSceneId} money={p.money} />
              <GoalsCard saveId={saveId} busy={busy} act={act} money={p.money} />
            </>)}

            {statusTab === "stats" && (<section className="phone-card">
              <div className="phone-card-title">属性</div>
              {!equipment && <div className="empty-state">载入中…</div>}
              {equipment?.status.stats.map((s) => (
                <div key={s.key}>
                  <button
                    type="button"
                    className="stat-row-btn"
                    aria-label={`${s.label} ${s.effective}`}
                    onClick={() => setStatTip(statTip === s.key ? null : s.key)}
                  >
                    <NeedBar label={`${s.label} ${s.effective}${s.bonus ? `（装备${s.bonus > 0 ? "+" : ""}${s.bonus}）` : ""}`} value={s.effective} />
                  </button>
                  {statTip === s.key && (
                    <div className="hud-tip" role="status">
                      <b>{s.label} {s.effective}（基础 {s.base}{s.bonus ? ` · 装备 ${s.bonus > 0 ? "+" : ""}${s.bonus}` : ""}）</b>
                      <span>{({
                        strength: "影响负重与体力活效率。搬运、锻炼可提升。",
                        agility: "影响步行速度与行动效率。跑动、锻炼可提升。",
                        physique: "影响生命上限与恢复。锻炼、规律作息可提升。",
                        charm: "影响社交好感、面试与谈判成功率。社交、打扮可提升。",
                        intelligence: "影响学习速度、工作效率与创业决策。读书、上课可提升。",
                      } as Record<string, string>)[s.key] ?? ""} 经验 {s.exp}/{s.expNext}。</span>
                    </div>
                  )}
                </div>
              ))}
              {equipment && (
                <div className="stat-grid">
                  <span>生命上限 {equipment.status.derived.maxHp}</span>
                  <span>负重 {equipment.status.derived.carryKg}kg</span>
                  <span>社交 {equipment.status.derived.socialBonus >= 0 ? "+" : ""}{equipment.status.derived.socialBonus}</span>
                </div>
              )}
              {equipment && equipment.status.activeSets.length > 0 && (
                <div className="phone-card-sub">
                  套装生效：{equipment.status.activeSets.map((s) => `${s.name}×${s.count}`).join("、")}
                </div>
              )}
              {equipment?.exercise.available && (
                <div className="life-btn-row">
                  <button className="btn-gold" disabled={busy} onClick={exercise}>
                    锻炼一小时{equipment.exercise.gym ? "（健身房效果更好）" : ""}
                  </button>
                </div>
              )}
            </section>
            )}

            {statusTab === "equip" && (<><section className="phone-card">
              <div className="phone-card-title">装备</div>
              {!equipment && <div className="empty-state">载入中…</div>}
              {equipment?.slots.map((slot) => (
                <div key={slot.slot}>
                  <div className="meal-row">
                    <span className="meal-info">
                      <b>
                        {slot.slotLabel}：{slot.item ? slot.item.name : "空"}
                      </b>
                      <em>
                        {slot.item
                          ? `${slot.item.bonusText} · 耐久 ${slot.item.durability}/${slot.item.durabilityMax}${slot.item.durability <= 0 ? "（已损坏不生效）" : ""}`
                          : "点右侧穿上"}
                      </em>
                    </span>
                    <button
                      className="btn-ghost small"
                      disabled={busy}
                      onClick={() => setOpenSlot(openSlot === slot.slot ? "" : slot.slot)}
                    >
                      {openSlot === slot.slot ? "收起" : "换装"}
                    </button>
                    {slot.item && (
                      <button className="btn-ghost small" disabled={busy} onClick={() => unequipItem(slot.slot)}>
                        卸下
                      </button>
                    )}
                  </div>
                  {openSlot === slot.slot &&
                    equipment.bag
                      .filter((b) => b.slot === slot.slot)
                      .map((b) => (
                        <div key={b.inventoryId} className="meal-row">
                          <span className="meal-info">
                            <b>
                              {b.name}
                              {b.equipped ? "（已穿）" : ""}
                            </b>
                            <em>
                              {b.bonusText} · 耐久 {b.durability}/{b.durabilityMax}
                            </em>
                          </span>
                          {!b.equipped && (
                            <button className="btn-gold small" disabled={busy} onClick={() => equipItem(b.inventoryId)}>
                              穿上
                            </button>
                          )}
                          {b.repairCost > 0 && (
                            <button className="btn-ghost small" disabled={busy} onClick={() => repairEquipment(b.inventoryId)}>
                              修 ¥{b.repairCost}
                            </button>
                          )}
                        </div>
                      ))}
                  {openSlot === slot.slot && equipment.bag.every((b) => b.slot !== slot.slot) && (
                    <div className="empty-state">暂无该槽位装备</div>
                  )}
                </div>
              ))}
            </section>

            </>)}

            {statusTab === "life" && (<><section className="phone-card">
              <div className="phone-card-title">吃饭（背包食物；买吃的用场景里的购物/点餐按钮）</div>
              {!meals && <div className="empty-state">载入中…</div>}
              {meals && meals.meals.length === 0 && (
                <div className="empty-state">暂无食物</div>
              )}
              {meals?.meals.filter((m) => m.source === "bag").map((m, i) => (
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
              <div className="phone-card-sub">等待会消耗饱食与精力，跨过午夜会结算账单。</div>
            </section>

            <section className="phone-card">
              <div className="phone-card-title">睡觉</div>
              <div className="phone-card-sub">
                {canSleep
                  ? "睡至07:00 · 精力回满"
                  : game.home.hasHome
                    ? `只能在家里或宿舍睡。住处：${game.home.homeSceneName}`
                    : "暂无住所 · 网咖/宾馆/长椅过夜"}
              </div>
              <div className="life-btn-row">

                {!game.home.hasHome && (
                  <button className="btn-ghost" disabled={busy} onClick={() => setApp("rent")}>
                    去租房
                  </button>
                )}
                <button className="btn-gold" disabled={busy || !canSleep} onClick={sleep}>
                  睡觉
                </button>
              </div>
            </section>
            </>)}
          </main>
        )}

        {app === "bag" && (
          <main className="phone-sub">
            {!inventory && <div className="empty-state">载入中…</div>}
            {inventory && inventory.items.length === 0 && (
              <div className="empty-state">
                背包为空
                <div className="life-btn-row empty-actions">
                  <button className="btn-gold small" onClick={() => setApp("work")}>去赚钱</button>
                  <button className="btn-ghost small" onClick={onClose}>回场景逛逛</button>
                </div>
              </div>
            )}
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

        {app === "roster" && detailNpcId && (
          <main className="phone-sub">
            <button className="btn-ghost small" onClick={() => { setDetailNpcId(null); setNpcDetail(null); }}>‹ 名册</button>
            {!npcDetail && <div className="empty-state">载入中…</div>}
            {npcDetail && (
              <>
                <section className="phone-card npc-detail-head">
                  <div className={`person-card roster-portrait ${paletteClass(npcDetail.npcId)} ${glowClass(npcDetail.glow)}`}>
                    <RosterBgImg bgId={npcDetail.bgId} />
                    <span className="portrait">{initialOf(npcDetail.name)}</span>
                    <RosterAvatarImg avatarId={npcDetail.spriteId} className="portrait-img sprite-img" />
                    <span className="person-foot">
                      <span className="person-name">{npcDetail.name}</span>
                      <span className="person-sub">{npcDetail.gender === "f" ? "女" : "男"} · {npcDetail.age}岁</span>
                      <span className="person-role">{npcDetail.title}</span>
                    </span>
                  </div>
                  <div className="npc-detail-meta">
                    <b>{npcDetail.stageLabel}</b>
                    <span>好感 {npcDetail.affection} · 信任 {npcDetail.trust}{npcDetail.contactAdded ? " · 已加微信" : ""}</span>
                    <span>{npcDetail.profession ? `职业 ${npcDetail.profession}` : npcDetail.title}{npcDetail.skillTitle ? ` · ${npcDetail.skillTitle}${npcDetail.skillLevel ? ` Lv${npcDetail.skillLevel}` : ""}` : ""}</span>
                    <span>生日 {npcDetail.birthdayInDays === 0 ? "就是今天" : `${npcDetail.birthdayInDays} 天后`}</span>
                    {npcDetail.tags.length > 0 && <span>{npcDetail.tags.join(" · ")}</span>}
                    {npcDetail.nowSceneName && <span>现在可能在：{npcDetail.nowSceneName}</span>}
                  </div>
                </section>
                {npcDetail.plot && (
                  <section className="phone-card plot-panel">
                    <div className="phone-card-title">她的故事 · {npcDetail.plot.stageTitle}</div>
                    <div className="phone-card-sub">{npcDetail.plot.clue}</div>
                    {npcDetail.plot.pendingChoice && (
                      <>
                        <div className="phone-card-sub">{npcDetail.plot.pendingChoice.prompt}</div>
                        <div className="life-btn-row">
                          {npcDetail.plot.pendingChoice.options.map((opt) => (
                            <button
                              key={opt.id}
                              type="button"
                              className="btn-gold small"
                              disabled={busy}
                              onClick={() => {
                                void act(async () => {
                                  const r = await api.confirmPlotChoice({
                                    saveId, npcId: npcDetail.npcId, optionId: opt.id,
                                  });
                                  const fresh = await api.getNpcDetail({ saveId, npcId: npcDetail.npcId });
                                  setNpcDetail(fresh);
                                  return r.message;
                                });
                              }}
                            >
                              {opt.label}
                            </button>
                          ))}
                        </div>
                      </>
                    )}
                  </section>
                )}
                <section className="phone-card">
                  <div className="phone-card-title">{npcDetail.trajectory ? "今日行踪" : "线索"}</div>
                  {npcDetail.trajectory?.map((row, i) => (
                    <button
                      key={i}
                      type="button"
                      className={`trajectory-row${row.current ? " current" : ""}`}
                      disabled={busy}
                      onClick={() => onGoScene?.(row.sceneId)}
                    >
                      <span className="trajectory-time">{row.fromLabel}-{row.toLabel}</span>
                      <span className="trajectory-place">{row.sceneName}{row.current ? "（现在）" : ""}</span>
                      <span className="trajectory-go">前往 ›</span>
                    </button>
                  ))}
                  {npcDetail.hangouts.length > 0 && (
                    <div className="phone-card-sub">常去：{npcDetail.hangouts.join("、")}</div>
                  )}
                  <div className="phone-card-sub">住处线索：{npcDetail.homeLabel}</div>
                  {npcDetail.knownClues.map((c, i) => (
                    <div key={i} className="phone-card-sub">{c}</div>
                  ))}
                </section>
                {npcDetail.memories.length > 0 && (
                  <section className="phone-card">
                    <div className="phone-card-title">记忆</div>
                    {npcDetail.memories.map((m, i) => (
                      <div key={i} className="phone-card-sub">{fmtMinute(m.minute)} · {m.text}</div>
                    ))}
                  </section>
                )}
              </>
            )}
          </main>
        )}

        {app === "roster" && !detailNpcId && (
          <main className="phone-sub">
            {!roster && <div className="empty-state">载入中…</div>}
            {roster && roster.people.length === 0 && (
              <div className="empty-state">
                暂无熟人
                <div className="life-btn-row empty-actions">
                  <button className="btn-gold small" onClick={onClose}>找人</button>
                </div>
              </div>
            )}
            <div className="roster-grid">
              {roster?.people.map((person) => (
                <button key={person.npcId} type="button" className="roster-card roster-card-btn" onClick={() => { setDetailNpcId(person.npcId); setNpcDetail(null); }}>
                  <div className={`person-card roster-portrait ${paletteClass(person.npcId)} ${glowClass(person.glow)}`}>
                    <RosterBgImg bgId={person.bgId} />
                    <span className="portrait">{initialOf(person.name)}</span>
                    <RosterAvatarImg avatarId={person.spriteId} className="portrait-img sprite-img" />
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
                </button>
              ))}
            </div>
            <RelationshipsCard saveId={saveId} busy={busy} act={act} money={p.money} />
          </main>
        )}

        {app === "album" && (
          <main className="phone-sub">
            {!album && <div className="empty-state">载入中…</div>}
            {album && album.scenes.length === 0 && (
              <div className="empty-state">
                暂无到访记录
                <div className="life-btn-row empty-actions">
                  <button className="btn-gold small" onClick={onClose}>出发</button>
                </div>
              </div>
            )}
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
            {!wallet && <div className="empty-state">载入中…</div>}
            {wallet && (
              <>
                <section className="phone-card">
                  <div className="phone-card-title">现金 ¥{wallet.money} · 银行存款 ¥{wallet.bankBalance}</div>
                  <div className="phone-card-sub">
                    下一账期：{fmtDateOfDay(game.billsSummary.nextDueDay)} · 约 ¥{game.billsSummary.nextDueAmount}
                    {game.billsSummary.unpaidCount > 0 ? ` · ${game.billsSummary.unpaidCount} 张未缴` : ""}
                  </div>
                </section>
                <nav className="app-tabs" aria-label="钱包页签">
                  {([["bills", "账单"], ["loans", "贷款"], ["tx", "流水"]] as const).map(([id, label]) => (
                    <button key={id} className={`app-tab ${walletTab === id ? "on" : ""}`} onClick={() => setWalletTab(id)}>
                      {label}
                    </button>
                  ))}
                </nav>
                {walletTab === "bills" && (<section className="phone-card">
                  <div className="phone-card-title">账单</div>
                  {wallet.bills.length === 0 && <div className="empty-state">暂无账单 · 30天/期</div>}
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
                </section>)}
                {walletTab === "loans" && (
                  <section className="phone-card">
                    <div className="phone-card-title">贷款</div>
                    {wallet.loans.length === 0 && <div className="empty-state">暂无贷款</div>}
                    {wallet.loans.map((loan) => (
                      <div key={loan.id} className="meal-row">
                        <span className="meal-info">
                          <b>购车贷款</b>
                          <em>
                            剩余 ¥{loan.remaining} · 月供 ¥{loan.monthlyPayment} ·{" "}
                            {loan.status === "paid" ? "已还清" : `下次还款 ${fmtDateOfDay(loan.nextDueDay, true)}`}
                          </em>
                        </span>
                      </div>
                    ))}
                  </section>
                )}
                {walletTab === "tx" && (<section className="phone-card">
                  <div className="phone-card-title">流水</div>
                  {wallet.transactions.length === 0 && <div className="empty-state">暂无流水</div>}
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
                </section>)}
              </>
            )}
          </main>
        )}

        {app === "schedule" && (
          <main className="phone-sub">
            {!schedule && <div className="empty-state">载入中…</div>}
            {schedule && (
              <>
                <div className="phone-card-sub sched-head">{schedule.timeText} 的安排</div>
                {schedule.entries.length === 0 && (
                  <div className="empty-state">
                    今天没有安排。自由活动吧。
                    <div className="life-btn-row empty-actions">
                      <button className="btn-gold small" onClick={() => setApp("work")}>找份工作</button>
                      <button className="btn-ghost small" onClick={onClose}>回场景</button>
                    </div>
                  </div>
                )}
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
            {!vehicles && <div className="empty-state">载入中…</div>}
            {vehicles && (
              <section className="phone-card">
                <div className="phone-card-title">我的车</div>
                {vehicles.vehicles.length === 0 && (
                  <div className="empty-state">暂无车辆</div>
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
                      <div className="phone-card-sub">电量不足 · 需充电</div>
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
                            {loan.status === "paid" ? "已还清" : `下次还款 ${fmtDateOfDay(loan.nextDueDay, true)}`}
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
            {!chats && <div className="empty-state">载入中…</div>}
            {chats && chats.chats.length === 0 && (
              <div className="empty-state">
                还没有联系人。
                <br />
                在场景里点一个人聊聊，聊得投机时问一句「可以加个微信吗」，加了就能在这里聊天。
                <div className="life-btn-row empty-actions">
                  <button className="btn-gold small" onClick={onClose}>找人</button>
                </div>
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
          <main
            className="phone-sub chat-page"
            style={{ "--dialog-opacity": dialogOpacity } as CSSProperties}
          >
            {chatSpriteUrl && (
              <div className="chat-gal-stage" aria-hidden="true">
                <img className="chat-gal-bg" src={backdropOf(p.currentSceneId, p.currentSceneType)} alt="" draggable={false} />
                {chatSpriteUrl && (
                  <img
                    className={`chat-gal-sprite ${chatTyping ? "speaking" : ""}`}
                    src={chatSpriteUrl}
                    alt=""
                    draggable={false}
                  />
                )}
                {heroSpriteUrl && (
                  <img className="chat-gal-sprite hero" src={heroSpriteUrl} alt="" draggable={false} />
                )}
                <span className="chat-gal-nameplate">{chatNpc.name}</span>
              </div>
            )}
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
                  {m.role === "player" && (
                    <span className="chat-avatar small hero">
                      <HeroAvatar spriteId={p.heroSpriteId} bgId={p.heroBgId} name={p.name} />
                    </span>
                  )}
                </div>
              ))}
              {chatTyping && (
                <div className="chat-row npc">
                  <span className={`chat-avatar small ${paletteClass(chatNpc.npcId)}`}>
                    <span className="portrait">{initialOf(chatNpc.name)}</span>
                    <RosterAvatarImg avatarId={chatNpc.avatarId} />
                  </span>
                  <span className="chat-bubble typing">对方输入中…</span>
                </div>
              )}
            </div>
            <div className="chat-input-row">
              <input
                {...FIELDS.sendChatMessage.text}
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

        {app === "hero" && (
          <main className="phone-sub">
            <section className="phone-card hero-preview-card">
              <HeroFigure spriteId={heroSpriteId} bgId={heroBgId} name={p.name} className="hero-preview" />
              <div className="phone-card-title">{p.name} · {HERO_LOOKS.find((h) => h.id === heroSpriteId)?.label ?? p.heroLabel}</div>
              <div className="life-btn-row">
                <button
                  className="btn-ghost small"
                  disabled={busy}
                  onClick={() =>
                    void act(async () => {
                      const r = await api.setHeroLook({ saveId, reset: true });
                      setHeroDraft({ spriteId: r.heroSpriteId, bgId: r.heroBgId });
                      return "已恢复默认";
                    })
                  }
                >
                  默认
                </button>
              </div>
            </section>
            <div className="phone-card-title hero-sec">形象</div>
            <div className="hero-grid">
              {HERO_LOOKS.map((h) => (
                <button
                  key={h.id}
                  className={`hero-cell ${heroSpriteId === h.id ? "on" : ""}`}
                  onClick={() => void saveHero(h.id, heroBgId)}
                  aria-label={h.label}
                >
                  <HeroFigure spriteId={h.id} bgId={heroBgId} name={h.label} />
                  <span>{h.label}</span>
                </button>
              ))}
            </div>
            <div className="phone-card-title hero-sec">背景</div>
            <div className="hero-bg-grid">
              {HERO_BG_IDS.map((id) => (
                <HeroBgCell key={id} id={id} on={heroBgId === id} onPick={() => void saveHero(heroSpriteId, id)} />
              ))}
            </div>
          </main>
        )}

        {app === "work" && (
          <main className="phone-sub">
            <WorkApp saveId={saveId} busy={busy} act={act} />
          </main>
        )}
        {app === "boss" && (
          <main className="phone-sub">
            <BossApp saveId={saveId} busy={busy} act={act} />
          </main>
        )}
        {app === "feed" && (
          <main className="phone-sub">
            <FeedApp saveId={saveId} busy={busy} act={act} />
          </main>
        )}
        {app === "business" && (
          <main className="phone-sub">
            <BusinessApp saveId={saveId} busy={busy} act={act} />
          </main>
        )}
        {app === "rent" && (
          <main className="phone-sub">
            <RentApp saveId={saveId} busy={busy} act={act} currentSceneId={p.currentSceneId} money={p.money} />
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
                  存档列表
                </button>
                <button className="btn-ghost" disabled={busy} onClick={() => void exportCurrentSave(false)}>
                  导出存档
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
                      ? "档位已满 20/20"
                      : `新档位 ${nextSlot} · 删档不可恢复`}
                  </div>
                </div>
              )}
            </section>
            <section className="phone-card">
              <div className="phone-card-title">内容设置</div>
              <div className="phone-card-sub">
                成人模式{game.settings.adultMode ? "已开启" : "已关闭"}：关闭后隐藏加微信/请喝奶茶等亲近向快捷入口。
                未成年仅普通互动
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
              <div className="phone-card-sub">
                测试剧情{game.settings.plotTestEnabled ? "已开启" : "已关闭"}：剧情框架验证用（林晓雨一条非成人向测试剧情），正式剧情内容后置。
              </div>
              <div className="life-btn-row">
                <button
                  className="btn-ghost"
                  disabled={busy}
                  onClick={() => {
                    void act(async () => {
                      const res = await api.updateSettings({
                        saveId, plotTestEnabled: !game.settings.plotTestEnabled,
                      });
                      await onRefresh();
                      return res.settings.plotTestEnabled ? "测试剧情已开启" : "测试剧情已关闭";
                    });
                  }}
                >
                  {game.settings.plotTestEnabled ? "关闭测试剧情" : "开启测试剧情"}
                </button>
              </div>
            </section>
            <section className="phone-card">
              <div className="phone-card-title">对话框透明度</div>
              <div className="phone-card-sub">
                剧情与微聊对话框的底色透明度，当前 {Math.round(dialogOpacity * 100)}%。拖动即时预览，自动保存到本机。
              </div>
              <div className="dialog-opacity-preview-wrap">
                <div
                  className="dialogue-box narrator dialog-opacity-preview"
                  style={{ "--dialog-opacity": dialogOpacity } as CSSProperties}
                >
                  <div className="dialogue-nameplate">预览</div>
                  <div className="dialogue-text">「这样看着舒服吗？」</div>
                </div>
              </div>
              <div className="range-field dialog-opacity-range">
                <span>透</span>
                <input
                  type="range"
                  min={DIALOG_OPACITY_MIN}
                  max={DIALOG_OPACITY_MAX}
                  step={0.01}
                  value={dialogOpacity}
                  aria-label="对话框透明度"
                  onInput={(e) => saveDialogOpacity(Number((e.target as HTMLInputElement).value))}
                  onChange={(e) => saveDialogOpacity(Number(e.target.value))}
                />
                <span>实</span>
              </div>
            </section>
            <section className="phone-card">
              <div className="phone-card-title">AI 接口</div>
              <div className="phone-card-sub">
                {apiEnabled ? "自有API · 启用中" : "Muse内置AI"}
              </div>
              <div className="life-btn-row">
                <button className="btn-ghost" disabled={busy} onClick={onOpenApiSettings}>
                  AI 接口设置
                </button>
              </div>
            </section>
            <section className="phone-card">
              <div className="phone-card-title">图片缓存</div>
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
                      onToast("缓存已清");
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
