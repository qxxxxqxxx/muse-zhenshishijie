import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import { api, type ApiResponse } from "./api";
import { backdropOf, landingBackdrop, timeOfDay } from "./backdrops";
import { callCustomAi, testCustomAi, type ApiConfig } from "./directAi";
import { buildTurnSegments, type StorySegment } from "./segments";
import { clearResume, loadApiConfig, loadLastSaveId, loadResume, saveApiConfig, saveLastSaveId, saveResume } from "./storage";
import {
  Dock,
  TransportSheet,
  fmtMinute,
  glowClass,
  initialOf,
  paletteClass,
  type TransportPlanRow,
  type TransportPlansView,
} from "./life";
import { PhoneShell } from "./phone/PhoneShell";
import { HudBar } from "./HudBar";
import { cacheImageFromUrl, getCachedImageUrl, putCachedImage, useAssetImage } from "./imageCache";
import { MapNodeView, type MapNodeViewData } from "./map/MapNodeView";
import { useDialogOpacity } from "./dialogPrefs";
import { HeroAvatar } from "./hero";
import { spriteFitStyle } from "./spriteFit";
import type { MapViewState } from "./map/usePanZoom";

type SaveRow = ApiResponse<typeof api, "listSaves">["saves"][number];
type GameView = ApiResponse<typeof api, "getGameState">;
type PeopleView = ApiResponse<typeof api, "getScenePeople">;
type PersonRow = PeopleView["people"][number];
type StartView = ApiResponse<typeof api, "startStory">;
type TurnLog = ApiResponse<typeof api, "getStoryLog">["turns"][number];
type Proposal = NonNullable<ApiResponse<typeof api, "inputStoryTurn">["pendingAction"]>;
type Phase = "boot" | "landing" | "scene" | "story";

interface LivePending {
  turnId: number;
  turnNo: number;
  playerText: string;
  waitedSec: number;
}

interface PlayState {
  turnId: number;
  turnNo: number;
  playerText: string;
  segments: StorySegment[];
  index: number;
  chars: number;
  done: boolean;
}

function errText(e: unknown): string {
  return e instanceof Error ? e.message : String(e);
}

// ---------------------------------------------------------------------------
// 图标（内联 SVG，细线风格）
// ---------------------------------------------------------------------------

function IconGear() {
  return (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="3.1" />
      <path d="M19.4 15a1.7 1.7 0 0 0 .34 1.87l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.7 1.7 0 0 0-1.87-.34 1.7 1.7 0 0 0-1.03 1.56V21a2 2 0 1 1-4 0v-.09A1.7 1.7 0 0 0 8.9 19.3a1.7 1.7 0 0 0-1.87.34l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.7 1.7 0 0 0 4.7 15a1.7 1.7 0 0 0-1.56-1.03H3a2 2 0 1 1 0-4h.09A1.7 1.7 0 0 0 4.7 8.9a1.7 1.7 0 0 0-.34-1.87l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.7 1.7 0 0 0 9 4.7a1.7 1.7 0 0 0 1.03-1.56V3a2 2 0 1 1 4 0v.09a1.7 1.7 0 0 0 1.03 1.56 1.7 1.7 0 0 0 1.87-.34l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.7 1.7 0 0 0 19.3 9c.24.6.82 1.02 1.47 1.03H21a2 2 0 1 1 0 4h-.09a1.7 1.7 0 0 0-1.51.97z" />
    </svg>
  );
}

function IconBack() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M15 18l-6-6 6-6" />
    </svg>
  );
}

function IconSend() {
  return (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 19V5" />
      <path d="M6 11l6-6 6 6" />
    </svg>
  );
}

function IconChevronRight() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M9 6l6 6-6 6" />
    </svg>
  );
}

function IconChevronDown() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M6 9l6 6 6-6" />
    </svg>
  );
}

function IconLog() {
  return (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
      <path d="M5 7h14M5 12h14M5 17h9" />
    </svg>
  );
}

function IconX() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" aria-hidden="true">
      <path d="M6 6l12 12M18 6L6 18" />
    </svg>
  );
}

// ---------------------------------------------------------------------------
// 全屏场景底图（照片 / 插画）+ 时段色调 + 淡色蒙版（露出场景，保证浅色 UI 可读）
// ---------------------------------------------------------------------------

function Backdrop({
  sceneId,
  minute,
  sceneType,
  imageUrl,
}: {
  sceneId: string;
  minute: number;
  sceneType?: string;
  /** 场景专属图（Wave 4）就绪后覆盖模板底图，淡入替换 */
  imageUrl?: string | null;
}) {
  return (
    <>
      <div
        key={imageUrl ?? "template"}
        className={`backdrop ${imageUrl ? "backdrop-fade" : ""}`}
        style={{ backgroundImage: `url("${imageUrl ?? backdropOf(sceneId, sceneType)}")` }}
      />
      <div className={`backdrop-tint tod-${timeOfDay(minute)}`} />
      <div className="backdrop-veil" />
    </>
  );
}

/** 头像照片层（Wave 4）：缓存/资产就绪后淡入覆盖字母占位；无资产时什么都不渲染 */
function AvatarImg({ avatarId, className }: { avatarId: string; className: string }) {
  const url = useAssetImage(avatarId);
  if (!avatarId || !url) return null;
  // Wave 40：空白填充卡是整卡图，cover 填满
  // Wave 42：人物卡立绘按 alpha 包围盒 trim 后等比例放大贴满 3:4 卡框（普通人/sprite30 统一）
  const blank = avatarId.startsWith("blankcard_");
  const cls = blank ? `${className} blankcard-img` : className;
  const style = !blank && className.includes("sprite-img") ? spriteFitStyle(avatarId) : undefined;
  return <img className={cls} style={style} src={url} alt="" draggable={false} />;
}

/** Wave 40 交互选项图标（内联 SVG，低饱和描边） */
function InteractIcon({ kind }: { kind: string }) {
  const paths: Record<string, string> = {
    chat: "M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5Z",
    shop: "M6 7h15l-1.5 9h-12z M6 7L5 3H2 M9 20a1 1 0 1 0 0-2 1 1 0 0 0 0 2Zm9 0a1 1 0 1 0 0-2 1 1 0 0 0 0 2Z",
    order: "M5 3v8 M9 3v8 M7 11v10 M7 3v4 M17 3c-2 0-3 3-3 6 0 2 1 3 3 3v9 M17 3v9",
    gift: "M4 11h16v10H4z M12 11v10 M4 7h16v4H4z M12 7a3 3 0 1 1 3-3c0 2-3 3-3 3Zm0 0a3 3 0 1 0-3-3c0 2 3 3 3 3Z",
    register: "M8 3h8v4H8z M8 5H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-2 M9 14l2 2 4-4",
    heal: "M12 21s-7-4.5-9.5-9A5.5 5.5 0 0 1 12 6a5.5 5.5 0 0 1 9.5 6C19 16.5 12 21 12 21Z M12 9v6 M9 12h6",
    bank: "M3 21h18 M4 18h16 M6 18v-7 M10 18v-7 M14 18v-7 M18 18v-7 M12 3 3 8h18z",
    library: "M4 19.5A2.5 2.5 0 0 1 6.5 17H20V4H6.5A2.5 2.5 0 0 0 4 6.5z M4 19.5A2.5 2.5 0 0 0 6.5 22H20v-5",
    info: "M11 5a6 6 0 1 0 0 12 6 6 0 0 0 0-12Z M21 21l-4.3-4.3 M11 8v4 M11 15h.01",
  };
  return (
    <svg className="interact-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={paths[kind] ?? paths.info} />
    </svg>
  );
}

/** 人物卡背景层（Wave 20）：90 种背景按 NPC 种子随机，缺图回退卡片渐变 */
function CardBgImg({ bgId }: { bgId: string }) {
  const url = useAssetImage(bgId);
  if (!bgId || !url) return null;
  return <img className="card-bg-img" src={url} alt="" draggable={false} />;
}

// ---------------------------------------------------------------------------
// API 设置弹层
// ---------------------------------------------------------------------------

function ApiSheet({ initial, onSave, onClose }: { initial: ApiConfig; onSave: (cfg: ApiConfig) => void; onClose: () => void }) {
  const [draft, setDraft] = useState<ApiConfig>(initial);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ ok: boolean; message: string } | null>(null);
  const set = (patch: Partial<ApiConfig>) => setDraft((prev) => ({ ...prev, ...patch }));

  async function runTest() {
    setTesting(true);
    setTestResult(null);
    try {
      const r = await testCustomAi(draft);
      setTestResult(r);
    } catch (e) {
      setTestResult({ ok: false, message: `连接失败：${errText(e)}` });
    } finally {
      setTesting(false);
    }
  }

  return (
    <div className="sheet-mask" onClick={onClose}>
      <div className="sheet" onClick={(e) => e.stopPropagation()}>
        <div className="sheet-head">
          <div>
            <div className="sheet-title">AI 接口</div>
            <div className="sheet-sub">接入 OpenAI 兼容 API · 密钥只保存在本机浏览器</div>
          </div>
          <button className="icon-btn" onClick={onClose} aria-label="关闭">
            <IconX />
          </button>
        </div>

        <div className="api-status">
          <span className={`status-dot ${draft.enabled ? "on" : "gold"}`} />
          <span>
            {draft.enabled
              ? "自有API优先 · 失败回退Muse"
              : "Muse内置AI"}
          </span>
        </div>

        <div className="switch-row">
          <div className="switch-text">
            <b>启用自有 API</b>
            <span>开启后直连下方接口</span>
          </div>
          <button
            className={`switch ${draft.enabled ? "on" : ""}`}
            onClick={() => set({ enabled: !draft.enabled })}
            aria-pressed={draft.enabled}
            aria-label="启用自有 API"
          />
        </div>

        <label className="form-field">
          <span>Base URL（OpenAI 兼容）</span>
          <input
            value={draft.baseUrl}
            placeholder="https://api.deepseek.com/v1"
            onChange={(e) => set({ baseUrl: e.target.value })}
            autoCapitalize="off"
            autoCorrect="off"
            spellCheck={false}
          />
        </label>
        <label className="form-field">
          <span>API Key</span>
          <input
            type="password"
            value={draft.apiKey}
            placeholder="sk-..."
            onChange={(e) => set({ apiKey: e.target.value })}
            autoComplete="off"
            spellCheck={false}
          />
        </label>
        <label className="form-field">
          <span>模型</span>
          <input
            value={draft.model}
            placeholder="deepseek-chat / gpt-4o-mini / …"
            onChange={(e) => set({ model: e.target.value })}
            autoCapitalize="off"
            autoCorrect="off"
            spellCheck={false}
          />
        </label>
        <div className="two-col">
          <label className="form-field">
            <span>温度 {draft.temperature.toFixed(2)}</span>
            <div className="range-field">
              <input
                type="range"
                min={0}
                max={1.5}
                step={0.05}
                value={draft.temperature}
                onChange={(e) => set({ temperature: Number(e.target.value) })}
              />
            </div>
          </label>
          <label className="form-field">
            <span>输出上限</span>
            <input
              type="number"
              min={256}
              max={4096}
              step={64}
              value={draft.maxTokens}
              onChange={(e) => set({ maxTokens: Math.max(256, Math.min(4096, Number(e.target.value) || 1400)) })}
            />
          </label>
        </div>

        {testResult && <div className={`test-result ${testResult.ok ? "ok" : "err"}`}>{testResult.message}</div>}

        <div className="api-note">
          <b>说明：</b>密钥只存本机浏览器，不上传。失败自动交回 Muse 队列；跨域被拦截时换支持直连的接口或关闭此项。
        </div>

        <div className="sheet-actions">
          <button className="btn-ghost" onClick={runTest} disabled={testing}>
            {testing ? "测试中…" : "测试连接"}
          </button>
          <button className="btn-gold" onClick={() => onSave(draft)}>
            保存
          </button>
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// 剧情记录弹层
// ---------------------------------------------------------------------------

function HistorySheet({ turns, onClose }: { turns: TurnLog[]; onClose: () => void }) {
  return (
    <div className="sheet-mask" onClick={onClose}>
      <div className="sheet" onClick={(e) => e.stopPropagation()}>
        <div className="sheet-head">
          <div>
            <div className="sheet-title">剧情记录</div>
            <div className="sheet-sub">共 {turns.length} 回合</div>
          </div>
          <button className="icon-btn" onClick={onClose} aria-label="关闭">
            <IconX />
          </button>
        </div>
        {turns.length === 0 && <div className="empty-state">暂无回合</div>}
        <div className="log-list">
          {turns.map((t) => (
            <div key={t.turnId} className="log-item">
              <div className="log-player">你：{t.playerText}</div>
              <div className="log-pages">{t.pages.join("\n")}</div>
              {t.deltas.length > 0 && (
                <div className="log-deltas">
                  {t.deltas.map((d, i) => (
                    <span key={i} className="mod-chip">
                      {d}
                    </span>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// 主应用
// ---------------------------------------------------------------------------

export function App() {
  const [phase, setPhase] = useState<Phase>("boot");

  // 选档 / 新游戏
  const [saves, setSaves] = useState<SaveRow[]>([]);
  const [nameInput, setNameInput] = useState("陈默");
  const [gender, setGender] = useState<"m" | "f">("m");
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);

  // 场景
  const [saveId, setSaveId] = useState<number | null>(null);
  const [game, setGame] = useState<GameView | null>(null);
  const [people, setPeople] = useState<PeopleView | null>(null);
  const [showAll, setShowAll] = useState(false);
  const [giftFor, setGiftFor] = useState<{ npcId: string; name: string } | null>(null);
  const [interact, setInteract] = useState<{
    person: PersonRow;
    giftedToday: boolean;
    trajectory: Array<{ fromLabel: string; toLabel: string; sceneId: string; sceneName: string; current: boolean }> | null;
    /** Wave48 剧情框架：阶段名+模糊线索+待确认抉择 */
    plot: {
      stageTitle: string; clue: string; completed: boolean;
      pendingChoice: { prompt: string; options: Array<{ id: string; label: string }> } | null;
    } | null;
  } | null>(null);
  const [shop, setShop] = useState<{ title: string; sceneName: string; money: number; available: boolean; reason: string; items: Array<{ itemId: string; name: string; price: number; kind: string; attrText: string; icon: string }> } | null>(null);
  const [sceneActions, setSceneActions] = useState<ApiResponse<typeof api, "getSceneActions"> | null>(null);
  // Wave50 银行存款 / 图书馆借书面板
  const [bankPanel, setBankPanel] = useState<ApiResponse<typeof api, "getBankAccount"> | null>(null);
  const [bankAmount, setBankAmount] = useState("");
  const [libraryPanel, setLibraryPanel] = useState<ApiResponse<typeof api, "getLibraryPanel"> | null>(null);
  const [shopPick, setShopPick] = useState<string | null>(null);
  const [bagGifts, setBagGifts] = useState<Array<{ itemId: string; name: string; qty: number }>>([]);

  // 剧情舞台
  const [story, setStory] = useState<StartView | null>(null);
  const [turns, setTurns] = useState<TurnLog[]>([]);
  const [livePending, setLivePending] = useState<LivePending | null>(null);
  const [card, setCard] = useState<Proposal | null>(null);
  const [play, setPlay] = useState<PlayState | null>(null);
  const [polishing, setPolishing] = useState<{ turnId: number } | null>(null);
  const [historyOpen, setHistoryOpen] = useState(false);

  // 输入 / 状态
  const [input, setInput] = useState("");
  // Wave47 下一步建议（AI 给的优先，模板兜底）：点选只填输入框，不自动发送
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [toast, setToast] = useState("");
  const [apiOpen, setApiOpen] = useState(false);
  const [phoneOpen, setPhoneOpen] = useState(false);
  const [phoneInitialApp, setPhoneInitialApp] = useState<"vehicle" | "chat" | "wallet" | "status" | "hero" | null>(null);
  // 通知（Wave 5）
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState<ApiResponse<typeof api, "getNotifications"> | null>(null);
  const [transportPlans, setTransportPlans] = useState<TransportPlansView | null>(null);
  // 地图（Wave 3）：城市/片区两级，视角按存档存 localStorage mapView:<saveId>
  const [mapLevel, setMapLevel] = useState<"node" | null>(null);
  const [mapNode, setMapNode] = useState<MapNodeViewData | null>(null);
  const [mapViews, setMapViews] = useState<Record<string, MapViewState | null>>({
  });
  const [apiCfg, setApiCfg] = useState<ApiConfig>(() => loadApiConfig());
  // 场景专属图（Wave 4）：手点 [✨] 生成；已生成先查本机缓存，不自动生成
  const [sceneImg, setSceneImg] = useState<{
    sceneId: string;
    status: "idle" | "generating" | "ready" | "failed";
    url: string | null;
  }>({ sceneId: "", status: "idle", url: null });
  const sceneImgPollRef = useRef<number | null>(null);
  // Wave 20：对话框透明度（设置 App 调节）+ 说话人立绘/背景图
  const dialogOpacity = useDialogOpacity();
  const spriteUrl = useAssetImage(story?.npc.spriteId ?? "");
  const heroSpriteUrl = useAssetImage(game?.player.heroSpriteId ?? "");

  const apiCfgRef = useRef(apiCfg);
  apiCfgRef.current = apiCfg;
  const bootedRef = useRef(false);
  const directStartedRef = useRef<Set<number>>(new Set());

  const refreshLog = useCallback(async (sessionId: string): Promise<TurnLog[]> => {
    const res = await api.getStoryLog({ sessionId });
    setTurns(res.turns);
    return res.turns;
  }, []);

  /** 状态变更后统一刷新：游戏状态 + 当前场景在场 + 地点功能（money/needs/time/底图时段同步） */
  const refreshGame = useCallback(async () => {
    if (saveId === null) return;
    const [g, p, sa] = await Promise.all([
      api.getGameState({ saveId }),
      api.getScenePeople({ saveId }),
      api.getSceneActions({ saveId }).catch(() => null),
    ]);
    setGame(g);
    setPeople(p);
    setSceneActions(sa);
  }, [saveId]);

  const openNotifications = useCallback(async () => {
    if (saveId === null) return;
    setNotifOpen(true);
    try {
      setNotifications(await api.getNotifications({ saveId }));
    } catch (e) {
      setToast(errText(e));
    }
  }, [saveId]);

  const jumpNotification = useCallback(
    async (item: { id: number; target: string | null }) => {
      if (saveId === null) return;
      try {
        await api.markNotificationsRead({ saveId, ids: [item.id] });
        setNotifications(await api.getNotifications({ saveId }));
        await refreshGame();
      } catch {
        /* 标记失败不阻塞跳转 */
      }
      setNotifOpen(false);
      if (item.target === "wallet" || item.target === "chat" || item.target === "status") {
        setPhoneInitialApp(item.target);
        setPhoneOpen(true);
      }
    },
    [saveId, refreshGame],
  );

  const markAllNotifications = useCallback(async () => {
    if (saveId === null) return;
    try {
      await api.markNotificationsRead({ saveId });
      setNotifications(await api.getNotifications({ saveId }));
      await refreshGame();
    } catch (e) {
      setToast(errText(e));
    }
  }, [saveId, refreshGame]);

  /** 把已就绪的场景图写入本机缓存（@v<version> + 无版本别名供快速命中）并显示 */
  const adoptSceneImage = useCallback(async (sceneId: string, url: string, version?: number) => {
    const key = version ? `scene_bg:${sceneId}@v${version}` : `scene_bg:${sceneId}`;
    const cached = await cacheImageFromUrl(key, url);
    if (cached && version) {
      // 别名指向同一 blob：下次进场景先查 scene_bg:<sceneId> 直接命中
      const blob = await (await fetch(cached)).blob().catch(() => null);
      if (blob) await putCachedImage(`scene_bg:${sceneId}`, blob);
    }
    setSceneImg({ sceneId, status: "ready", url: cached ?? url });
  }, []);

  const stopSceneImgPoll = useCallback(() => {
    if (sceneImgPollRef.current !== null) {
      window.clearInterval(sceneImgPollRef.current);
      sceneImgPollRef.current = null;
    }
  }, []);

  /** 轮询场景图生成结果：每 2 秒查一次，最多 120 秒；失败/超时恢复可重试，模板底图保留 */
  const pollSceneImage = useCallback(
    (sid: number, sceneId: string) => {
      stopSceneImgPoll();
      const deadline = Date.now() + 120_000;
      sceneImgPollRef.current = window.setInterval(() => {
        void (async () => {
          try {
            const r = await api.getSceneImage({ saveId: sid, sceneId });
            if (r.status === "ready" && r.url) {
              stopSceneImgPoll();
              await adoptSceneImage(sceneId, r.url, r.version);
              setToast("场景图已生成");
            } else if (r.status === "failed") {
              stopSceneImgPoll();
              setSceneImg({ sceneId, status: "failed", url: null });
              setToast(r.error ?? "生成失败 · 重试");
            } else if (Date.now() > deadline) {
              stopSceneImgPoll();
              setSceneImg({ sceneId, status: "failed", url: null });
              setToast("生成超时 · 重试");
            }
          } catch {
            if (Date.now() > deadline) {
              stopSceneImgPoll();
              setSceneImg({ sceneId, status: "failed", url: null });
            }
          }
        })();
      }, 2000);
    },
    [adoptSceneImage, stopSceneImgPoll],
  );

  /** 手点 [✨]：请求生成（服务端幂等，不重复下单），然后轮询 */
  const requestSceneImg = useCallback(async () => {
    if (saveId === null || !game) return;
    const sceneId = game.player.currentSceneId;
    setSceneImg({ sceneId, status: "generating", url: null });
    try {
      const r = await api.requestSceneImage({ saveId, sceneId });
      if (r.status === "ready") {
        const got = await api.getSceneImage({ saveId, sceneId });
        if (got.status === "ready" && got.url) {
          await adoptSceneImage(sceneId, got.url, got.version);
          return;
        }
      }
      pollSceneImage(saveId, sceneId);
    } catch (e) {
      setSceneImg({ sceneId, status: "failed", url: null });
      setToast(errText(e));
    }
  }, [saveId, game, adoptSceneImage, pollSceneImage]);

  // 进场景时：先查本机缓存（命中直接显示），未命中再问服务端是否已生成（不自动生成）
  const currentSceneId = game?.player.currentSceneId ?? null;
  useEffect(() => {
    if (saveId === null || !currentSceneId || phase !== "scene") return;
    let alive = true;
    stopSceneImgPoll();
    setSceneImg({ sceneId: currentSceneId, status: "idle", url: null });
    void (async () => {
      const cached = await getCachedImageUrl(`scene_bg:${currentSceneId}`);
      if (!alive) return;
      if (cached) {
        setSceneImg({ sceneId: currentSceneId, status: "ready", url: cached });
        return;
      }
      try {
        const r = await api.getSceneImage({ saveId, sceneId: currentSceneId });
        if (!alive) return;
        if (r.status === "ready" && r.url) await adoptSceneImage(currentSceneId, r.url, r.version);
        else if (r.status === "generating") {
          setSceneImg({ sceneId: currentSceneId, status: "generating", url: null });
          pollSceneImage(saveId, currentSceneId);
        }
      } catch {
        /* 无图不阻塞：保持模板底图 */
      }
    })();
    return () => {
      alive = false;
    };
  }, [saveId, currentSceneId, phase, adoptSceneImage, pollSceneImage, stopSceneImgPoll]);

  useEffect(() => stopSceneImgPoll, [stopSceneImgPoll]);

  const startPlayTurn = useCallback((turn: TurnLog, npcName: string) => {
    const segments = buildTurnSegments(turn.playerText, turn.pages, npcName);
    setPlay({
      turnId: turn.turnId,
      turnNo: turn.turnNo,
      playerText: turn.playerText,
      segments,
      index: 0,
      chars: 0,
      done: false,
    });
  }, []);

  const runDirectAi = useCallback(async (sessionId: string, turnId: number) => {
    const cfg = apiCfgRef.current;
    const configured = cfg.enabled && cfg.apiKey.length > 0 && cfg.baseUrl.length > 0 && cfg.model.length > 0;
    if (!configured) return;
    if (directStartedRef.current.has(turnId)) return;
    directStartedRef.current.add(turnId);
    try {
      const job = await api.claimAiJob({ sessionId, turnId });
      if (!job.available || job.requestId === null || !job.idempotencyKey) return;
      try {
        const result = await callCustomAi(cfg, job.payload, job.instructions ?? "");
        const sub = await api.submitAiResult({
          requestId: job.requestId,
          idempotencyKey: job.idempotencyKey,
          result,
        });
        if (!sub.accepted && sub.error) setToast(`自有 API 返回未通过校验，已交回 Muse：${sub.error}`);
      } catch (e) {
        await api.releaseAiJob({ requestId: job.requestId, idempotencyKey: job.idempotencyKey }).catch(() => undefined);
        setToast(`自有 API 调用失败，已交回 Muse 队列：${errText(e)}`);
      }
    } catch {
      /* 认领失败（可能已被 Muse 钩子认领）则不影响轮询 */
    }
  }, []);

  const hydrateSession = useCallback(
    async (sid: number, sess: StartView, pendingAction: Proposal | null) => {
      setStory(sess);
      saveResume({ saveId: sid, sessionId: sess.sessionId });
      setPlay(null);
      setLivePending(null);
      setPolishing(null);
      setCard(pendingAction);
      setTurns([]);
      setError("");
      setPhase("story");
      const logRes = await api.getStoryLog({ sessionId: sess.sessionId });
      const list = logRes.turns;
      if (list.length > 0) {
        const latest = list[list.length - 1]!;
        let stillPending = false;
        try {
          const t = await api.getStoryTurn({ sessionId: sess.sessionId, turnId: latest.turnId });
          if (t.status === "pending") {
            stillPending = true;
            setTurns(list.slice(0, -1));
            setLivePending({
              turnId: latest.turnId,
              turnNo: latest.turnNo,
              playerText: latest.playerText,
              waitedSec: t.waitedSec,
            });
            if (t.pendingAction) setCard(t.pendingAction);
            if (t.notice) setToast(t.notice);
          }
        } catch {
          /* 忽略：按已完成处理 */
        }
        if (!stillPending) {
          setTurns(list);
          startPlayTurn(latest, sess.npc.name);
        }
      } else {
        setTurns(list);
      }
    },
    [startPlayTurn],
  );

  // 启动：拉存档列表 + 恢复上次的存档/剧情（修复刷新后跳回存档页）
  useEffect(() => {
    if (bootedRef.current) return;
    bootedRef.current = true;
    let cancelled = false;
    (async () => {
      try {
        const res = await api.listSaves({});
        if (cancelled) return;
        setSaves(res.saves);
        const r0 = loadResume();
        const lastId = loadLastSaveId();
        const fallbackId = res.saves.some((s) => s.saveId === lastId) ? lastId : res.saves[0]?.saveId ?? null;
        const r = r0 && res.saves.some((s) => s.saveId === r0.saveId) ? r0 : fallbackId ? { saveId: fallbackId, sessionId: null } : null;
        if (r) {
          try {
            const [g, p] = await Promise.all([
              api.getGameState({ saveId: r.saveId }),
              api.getScenePeople({ saveId: r.saveId }),
            ]);
            if (cancelled) return;
            setGame(g);
            setPeople(p);
            setSaveId(r.saveId);
            saveLastSaveId(r.saveId);
            const act = await api.getActiveStory({ saveId: r.saveId });
            if (cancelled) return;
            if (act.active && act.session) {
              await hydrateSession(r.saveId, { ...act.session, reused: true }, act.pendingAction);
            } else {
              saveResume({ saveId: r.saveId, sessionId: null });
              setPhase("scene");
            }
          } catch {
            clearResume();
            if (cancelled) return;
            setSaveId(null);
            setGame(null);
            setPeople(null);
            setPhase("landing");
          }
        } else {
          if (!cancelled) setPhase("landing");
        }
      } catch (e) {
        if (!cancelled) {
          setError(errText(e));
          setPhase("landing");
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [hydrateSession]);

  // 新回合输入等待：轮询 getStoryTurn，AI 返回后刷新记录并开始逐段播放
  useEffect(() => {
    if (!story || !livePending) return;
    const sessionId = story.sessionId;
    const npcName = story.npc.name;
    const turnId = livePending.turnId;
    let cancelled = false;
    let timer: number | undefined;
    const started = Date.now();

    const completeLive = async () => {
      if (cancelled) return;
      let list: TurnLog[] = [];
      try {
        list = await refreshLog(sessionId);
      } catch {
        list = [];
      }
      if (cancelled) return;
      setLivePending(null);
      const latest = list[list.length - 1];
      if (latest) startPlayTurn(latest, npcName);
    };

    const tick = async () => {
      try {
        const res = await api.getStoryTurn({ sessionId, turnId });
        if (cancelled) return;
        if (res.status === "pending") {
          setLivePending((prev) => (prev ? { ...prev, waitedSec: res.waitedSec } : prev));
          if (res.pendingAction) setCard(res.pendingAction);
          if (Date.now() - started < (res.timeoutSec + 6) * 1000) {
            timer = window.setTimeout(tick, 1400);
          } else {
            await completeLive();
          }
        } else {
          if (res.notice) setToast(res.notice);
          if (res.pendingAction) setCard(res.pendingAction);
          if (res.suggestions.length > 0) setSuggestions(res.suggestions);
          if (res.status === "template" && res.expired) setToast("离线版接上");
          else if (res.status === "template" && res.aiFailed) setToast("离线版接上");
          await completeLive();
        }
      } catch {
        if (!cancelled && Date.now() - started < 185_000) timer = window.setTimeout(tick, 2600);
      }
    };

    timer = window.setTimeout(tick, 800);
    if (apiCfgRef.current.enabled && apiCfgRef.current.apiKey.trim()) {
      void runDirectAi(sessionId, turnId);
    }
    return () => {
      cancelled = true;
      if (timer !== undefined) window.clearTimeout(timer);
    };
  }, [story?.sessionId, livePending?.turnId, refreshLog, runDirectAi, startPlayTurn]);

  // 硬动作结算后：模板结果先展示，AI 润色好了再替换当前回合
  useEffect(() => {
    if (!story || !polishing) return;
    const sessionId = story.sessionId;
    const npcName = story.npc.name;
    const turnId = polishing.turnId;
    if (turnId <= 0) {
      setPolishing(null);
      return;
    }
    let cancelled = false;
    let timer: number | undefined;
    const started = Date.now();

    const tick = async () => {
      try {
        const res = await api.getStoryTurn({ sessionId, turnId });
        if (cancelled) return;
        if (res.status === "pending") {
          if (Date.now() - started < (res.timeoutSec + 5) * 1000) timer = window.setTimeout(tick, 1600);
          else setPolishing(null);
          return;
        }
        if (res.notice) setToast(res.notice);
        if (res.pendingAction) setCard(res.pendingAction);
        let list: TurnLog[] = [];
        try {
          list = await refreshLog(sessionId);
        } catch {
          list = [];
        }
        if (cancelled) return;
        setPolishing(null);
        const updated = list.find((t) => t.turnId === turnId);
        if (updated && updated.pagesSource === "ai") {
          setPlay((prev) => {
            if (!prev || prev.turnId !== turnId || !prev.done) return prev;
            return {
              ...prev,
              segments: buildTurnSegments(updated.playerText, updated.pages, npcName),
              index: 0,
              chars: 0,
              done: false,
            };
          });
        }
      } catch {
        if (!cancelled) timer = window.setTimeout(tick, 3000);
      }
    };

    timer = window.setTimeout(tick, 1500);
    if (apiCfgRef.current.enabled && apiCfgRef.current.apiKey.trim()) {
      void runDirectAi(sessionId, turnId);
    }
    return () => {
      cancelled = true;
      if (timer !== undefined) window.clearTimeout(timer);
    };
  }, [story?.sessionId, polishing?.turnId, refreshLog, runDirectAi]);

  // 打字机：当前段逐字出现（Wave47 长段加速：每 tick 按段长出 1–6 字，点一下仍可跳过）
  useEffect(() => {
    if (!play || play.done) return;
    const seg = play.segments[play.index];
    if (!seg) return;
    if (play.chars >= seg.text.length) return;
    const step = seg.text.length > 240 ? 6 : seg.text.length > 120 ? 3 : 1;
    const timer = window.setTimeout(() => {
      setPlay((prev) => {
        if (!prev || prev.done) return prev;
        const cur = prev.segments[prev.index];
        if (!cur) return prev;
        return { ...prev, chars: Math.min(cur.text.length, prev.chars + step) };
      });
    }, 24);
    return () => window.clearTimeout(timer);
  }, [play?.index, play?.chars, play?.done, play?.turnId]);

  // toast 自动消失
  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(""), 4200);
    return () => window.clearTimeout(timer);
  }, [toast]);

  function advancePlay() {
    setPlay((prev) => {
      if (!prev || prev.done) return prev;
      const cur = prev.segments[prev.index];
      if (!cur) return { ...prev, done: true };
      if (prev.chars < cur.text.length) return { ...prev, chars: cur.text.length };
      if (prev.index < prev.segments.length - 1) return { ...prev, index: prev.index + 1, chars: 0 };
      return { ...prev, done: true };
    });
  }

  function saveApiCfgAndClose(cfg: ApiConfig) {
    setApiCfg(cfg);
    saveApiConfig(cfg);
    setApiOpen(false);
    setToast(cfg.enabled ? "已启用自有 API" : "已切换为 Muse 内置 AI");
  }

  async function createGame() {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const maxSlot = saves.reduce((m, s) => Math.max(m, s.slot), 0);
      if (maxSlot >= 20) {
        setError("档位已满 20/20");
        return;
      }
      const nextSlot = maxSlot + 1;
      const res = await api.createSave({
        playerName: nameInput.trim().slice(0, 20) || "陈默",
        gender,
        slot: nextSlot,
      });
      await openSave(res.saveId);
    } catch (e) {
      setError(errText(e));
    } finally {
      setBusy(false);
    }
  }

  async function deleteSaveFromLanding(id: number) {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await api.deleteSave({ saveId: id });
      setConfirmDeleteId(null);
      const res = await api.listSaves({});
      setSaves(res.saves);
      setToast("存档已删除");
    } catch (e) {
      setError(errText(e));
    } finally {
      setBusy(false);
    }
  }

  async function openSave(id: number) {
    setBusy(true);
    setError("");
    try {
      const [g, p] = await Promise.all([
        api.getGameState({ saveId: id }),
        api.getScenePeople({ saveId: id }),
      ]);
      setGame(g);
      setPeople(p);
      setSaveId(id);
      saveLastSaveId(id);
      setShowAll(false);
      setPhase("scene");
      saveResume({ saveId: id, sessionId: null });
      const act = await api.getActiveStory({ saveId: id });
      if (act.active && act.session) {
        await hydrateSession(id, { ...act.session, reused: true }, act.pendingAction);
      }
    } catch (e) {
      setError(errText(e));
    } finally {
      setBusy(false);
    }
  }

  async function backToSaves() {
    clearResume();
    setPhoneOpen(false);
    setStory(null);
    setTurns([]);
    setPlay(null);
    setLivePending(null);
    setCard(null);
    setPolishing(null);
    setHistoryOpen(false);
    setSaveId(null);
    setGame(null);
    setPeople(null);
    setInput("");
    setError("");
    setPhase("landing");
    try {
      const res = await api.listSaves({});
      setSaves(res.saves);
    } catch {
      /* ignore */
    }
  }

  async function enterStory(npcId: string) {
    if (saveId === null || busy) return;
    setPhoneOpen(false);
    setBusy(true);
    setError("");
    try {
      const res = await api.startStory({ saveId, npcId });
      await hydrateSession(saveId, res, null);
    } catch (e) {
      setError(errText(e));
    } finally {
      setBusy(false);
    }
  }

  /** Wave46 地点功能：购物/点餐开格子商店，看病/登记直接结算（服务端复核岗位在场）；
   * Wave50：存取款开银行面板、借书开图书馆面板 */
  async function doSceneFunction(kind: "shop" | "order" | "heal" | "register" | "bank" | "library") {
    if (saveId === null || busy) return;
    if (kind === "bank" || kind === "library") {
      try {
        if (kind === "bank") {
          setLibraryPanel(null);
          setBankPanel(await api.getBankAccount({ saveId }));
        } else {
          setBankPanel(null);
          setLibraryPanel(await api.getLibraryPanel({ saveId }));
        }
      } catch (e) {
        setToast(errText(e));
      }
      return;
    }
    if (kind === "shop" || kind === "order") {
      try {
        const r = await api.getSceneShop({ saveId });
        setShop({ ...r, title: kind === "order" ? "点餐" : "购物" });
        setShopPick(null);
      } catch (e) {
        setToast(errText(e));
      }
      return;
    }
    setBusy(true);
    try {
      const r = kind === "heal"
        ? await api.healAtScene({ saveId })
        : await api.registerAtScene({ saveId });
      setToast(r.message);
      await refreshGame();
    } catch (e) {
      setToast(errText(e));
    } finally {
      setBusy(false);
    }
  }

  async function exitStory() {
    if (!story || busy) return;
    setBusy(true);
    setError("");
    try {
      await api.exitStory({ sessionId: story.sessionId });
      setStory(null);
      setTurns([]);
      setPlay(null);
      setLivePending(null);
      setCard(null);
      setPolishing(null);
      setHistoryOpen(false);
      setInput("");
      setPhase("scene");
      if (saveId !== null) {
        saveResume({ saveId, sessionId: null });
        await refreshGame();
      }
    } catch (e) {
      setError(errText(e));
    } finally {
      setBusy(false);
    }
  }

  /** 点「去哪儿」目的地：先弹交通面板选方式（Wave 2），不再直接步行 */
  async function openTransport(sceneId: string) {
    if (saveId === null || busy) return;
    if (game && sceneId === game.player.currentSceneId) return;
    setBusy(true);
    setError("");
    try {
      setTransportPlans(await api.listTransportPlans({ saveId, sceneId }));
    } catch (e) {
      setError(errText(e));
    } finally {
      setBusy(false);
    }
  }

  function loadMapViews(sid: number) {
    try {
      const raw = localStorage.getItem(`mapNodeView:${sid}`);
      if (raw) {
        setMapViews(JSON.parse(raw) as Record<string, MapViewState>);
        return;
      }
    } catch {
      /* 视角记录损坏则用默认视角 */
    }
    setMapViews({});
  }

  function saveMapView(nodeId: string, view: MapViewState) {
    setMapViews((prev) => {
      const next = { ...prev, [nodeId]: view };
      if (saveId !== null) {
        try {
          localStorage.setItem(`mapNodeView:${saveId}`, JSON.stringify(next));
        } catch {
          /* 存储不可用时只保留内存视角 */
        }
      }
      return next;
    });
  }

  /** Wave 9 嵌套地图：打开任意层级节点（大世界/区/大地点/内部/楼层） */
  async function openMapNode(nodeId: string) {
    if (saveId === null || busy) return;
    setBusy(true);
    setError("");
    try {
      loadMapViews(saveId);
      setMapNode(await api.getMapNode({ saveId, nodeId }));
      setMapLevel("node");
    } catch (e) {
      setToast(errText(e));
    } finally {
      setBusy(false);
    }
  }

  async function pickTransport(plan: TransportPlanRow) {
    if (saveId === null || busy || !transportPlans) return;
    setBusy(true);
    setError("");
    try {
      const res = await api.travelWith({
        saveId,
        sceneId: transportPlans.toSceneId,
        mode: plan.mode as "walk" | "bus" | "ridehail" | "ebike" | "car",
      });
      setTransportPlans(null);
      setMapLevel(null);
      setShowAll(false);
      await refreshGame();
      const notes = [...res.notifications];
      if (res.vehicle && res.vehicle.kind === "ebike" && res.vehicle.batteryOrFuel < 15) {
        notes.push(`电动车电量只剩 ${res.vehicle.batteryOrFuel}%，记得充电`);
      }
      if (res.vehicle && res.vehicle.kind === "car" && res.vehicle.batteryOrFuel < 15) {
        notes.push(`汽车油量只剩 ${res.vehicle.batteryOrFuel}%，记得加油`);
      }
      setToast([`${res.label} ${res.minutes} 分钟，来到 ${res.sceneName}`, ...notes].join("；"));
    } catch (e) {
      setError(errText(e));
    } finally {
      setBusy(false);
    }
  }

  async function sendInput(raw?: string) {
    if (!story || busy) return;
    if (card) {
      setToast("先确认或取消下面的行动");
      return;
    }
    const text = (raw ?? input).trim().slice(0, 1000);
    if (!text) return;
    setBusy(true);
    setError("");
    setInput("");
    try {
      const res = await api.inputStoryTurn({ sessionId: story.sessionId, text });
      if (res.suggestions.length > 0) setSuggestions(res.suggestions);
      if (res.turnId) {
        setPlay(null);
        setCard(null);
        setLivePending({ turnId: res.turnId, turnNo: res.turnNo ?? 0, playerText: res.playerText, waitedSec: 0 });
      }
    } catch (e) {
      setInput(text);
      setError(errText(e));
    } finally {
      setBusy(false);
    }
  }

  async function confirmCard() {
    if (!story || !card || busy) return;
    setBusy(true);
    setError("");
    try {
      const res = await api.confirmStoryAction({ sessionId: story.sessionId });
      if (!res.legal) {
        setCard(null);
        setError(res.reason ?? "做不了");
        return;
      }
      setCard(null);
      let list: TurnLog[] = [];
      try {
        list = await refreshLog(story.sessionId);
      } catch {
        list = [];
      }
      const target =
        (res.turnId !== undefined ? list.find((t) => t.turnId === res.turnId) : undefined) ?? list[list.length - 1];
      if (target) {
        startPlayTurn(target, story.npc.name);
        setPolishing({ turnId: target.turnId });
      }
      if (saveId !== null) {
        api
          .getGameState({ saveId })
          .then(setGame)
          .catch(() => undefined);
      }
    } catch (e) {
      setError(errText(e));
    } finally {
      setBusy(false);
    }
  }

  async function cancelCard() {
    if (!story || busy) return;
    setBusy(true);
    setError("");
    try {
      await api.cancelPendingAction({ sessionId: story.sessionId });
      setCard(null);
    } catch (e) {
      setError(errText(e));
    } finally {
      setBusy(false);
    }
  }

  // -------------------------------------------------------------------------
  // 画面
  // -------------------------------------------------------------------------

  if (phase === "boot") {
    return (
      <div className="app-frame">
        <div className="boot-screen">
          <div className="boot-mark">临</div>
          <div>载入中…</div>
        </div>
      </div>
    );
  }

  if (phase === "landing") {
    return (
      <div className="app-frame">
        <div className="landing">
          <div className="landing-bg" style={{ backgroundImage: `url("${landingBackdrop()}")` }} />
          <div className="landing-veil" />
          <header className="landing-top">
            <div className="brand-mark">
              <span className="brand-dot" />
              临江 · LINJIANG
            </div>
            <button className="icon-btn" onClick={() => setApiOpen(true)} aria-label="AI 接口设置">
              <IconGear />
            </button>
          </header>
          <main className="landing-main">
            <section className="hero">
              <div className="hero-kicker">TEXT LIFE SIMULATION</div>
              <h1 className="hero-title">临江日常</h1>
              <p className="hero-sub">在临江市醒来。走进街巷，遇见人，写下你的选择——他们会回应你。</p>
            </section>

            {error && <div className="error-bar">{error}</div>}

            {saves.length > 0 && (
              <section>
                <div className="section-cap">继续故事</div>
                <div className="save-list">
                  {saves.map((s) => (
                    <div key={s.saveId} className="save-card-wrap">
                      <button className="save-card" disabled={busy} onClick={() => openSave(s.saveId)}>
                        <span className={`save-avatar ${paletteClass(`save:${s.saveId}`)}`}>{initialOf(s.playerName)}</span>
                        <span className="save-info">
                          <span className="save-name">
                            {s.playerName} · {s.name}
                          </span>
                          <span className="save-meta">
                            {s.currentSceneName} · {s.timeText} · #{s.slot}
                          </span>
                        </span>
                        <span className="save-enter">
                          进入 <IconChevronRight />
                        </span>
                      </button>
                      {confirmDeleteId === s.saveId ? (
                        <span className="save-delete-confirm">
                          <button
                            className="btn-danger small"
                            disabled={busy}
                            onClick={() => void deleteSaveFromLanding(s.saveId)}
                          >
                            确认删除
                          </button>
                          <button className="btn-ghost small" disabled={busy} onClick={() => setConfirmDeleteId(null)}>
                            取消
                          </button>
                        </span>
                      ) : (
                        <button
                          className="btn-ghost small save-delete"
                          disabled={busy}
                          onClick={() => setConfirmDeleteId(s.saveId)}
                        >
                          删除
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </section>
            )}

            <section className="glass new-card">
              <div className="section-cap">新的开始</div>
              <div className="new-row">
                <label className="field">
                  <span>你的名字</span>
                  <input
                    value={nameInput}
                    placeholder="陈默"
                    onChange={(e) => setNameInput(e.target.value.slice(0, 20))}
                  />
                </label>
                <div className="gender-toggle" role="group" aria-label="主角性别">
                  <button className={gender === "m" ? "on" : ""} onClick={() => setGender("m")}>
                    男
                  </button>
                  <button className={gender === "f" ? "on" : ""} onClick={() => setGender("f")}>
                    女
                  </button>
                </div>
              </div>
              <button className="btn-gold wide" disabled={busy} onClick={createGame}>
                {busy ? "正在抵达临江…" : "开始第一天"}
              </button>
            </section>

            <div className="landing-foot">
              AI 接口：{apiCfg.enabled && apiCfg.apiKey.trim() ? "自有 API" : "Muse 内置"} · 点右上角可配置
            </div>
          </main>
        </div>
        {apiOpen && (
          <ApiSheet initial={apiCfg} onSave={saveApiCfgAndClose} onClose={() => setApiOpen(false)} />
        )}
      </div>
    );
  }

  if (phase === "scene") {
    if (!game) {
      return (
        <div className="app-frame">
          <div className="boot-screen">载入中…</div>
        </div>
      );
    }
    const nearby = people?.people ?? [];
    const shown = showAll ? nearby : nearby.slice(0, 12);
    const p = game.player;
    return (
      <div className="app-frame">
        <div className="scene-screen">
          <Backdrop
            sceneId={p.currentSceneId}
            minute={p.gameMinute}
            sceneType={p.currentSceneType}
            imageUrl={sceneImg.sceneId === p.currentSceneId ? sceneImg.url : null}
          />
          <button
            className={`scene-img-btn ${sceneImg.status === "generating" ? "busy" : ""}`}
            disabled={sceneImg.status === "generating" || sceneImg.status === "ready"}
            onClick={() => void requestSceneImg()}
            aria-label="生成本场景专属图"
          >
            ✨{" "}
            {sceneImg.sceneId === p.currentSceneId && sceneImg.status === "generating"
              ? "生成中…"
              : sceneImg.sceneId === p.currentSceneId && sceneImg.status === "ready"
                ? "已生成"
                : sceneImg.sceneId === p.currentSceneId && sceneImg.status === "failed"
                  ? "重试场景图"
                  : "场景图"}
          </button>

          <header className="scene-top scene-top-clean">
            <button
              className="scene-title scene-title-btn"
              onClick={() => void openMapNode(p.currentNodeId)}
              aria-label={`打开${p.currentSceneName}所在地图`}
            >
              <h1>{p.currentSceneName}</h1>
              <p>
                {p.timeText} · {p.currentDistrictName}
              </p>
            </button>
            <button
              className="scene-hero"
              onClick={() => { setPhoneInitialApp("hero"); setPhoneOpen(true); }}
              aria-label={`主角形象：${p.heroLabel}`}
              title={p.heroLabel}
            >
              <HeroAvatar spriteId={p.heroSpriteId} bgId={p.heroBgId} name={p.name} />
            </button>
            <button className="scene-bell" onClick={() => void openNotifications()} aria-label={`通知${game.unreadNotifications > 0 ? `，${game.unreadNotifications} 条未读` : ""}`}>
              <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M6 16v-5a6 6 0 0 1 12 0v5l1.5 3h-15L6 16Zm4.5 5a1.8 1.8 0 0 0 3 0" />
              </svg>
              {game.unreadNotifications > 0 && <i className="scene-bell-badge">{game.unreadNotifications > 99 ? "99+" : game.unreadNotifications}</i>}
            </button>
          </header>

          <HudBar money={p.money} health={p.health} energy={p.energy} satiety={p.satiety} mood={p.mood} />
          {(p.hungry || p.exhausted || game.billsSummary.unpaidCount > 0 || p.injuries.length > 0) && (
            <div className="resource-ribbon hud-warns">
              {p.hungry && <span className="res-chip warn">饿了 <b>吃点东西</b></span>}
              {p.exhausted && <span className="res-chip warn">很困 <b>回家睡觉</b></span>}
              {game.billsSummary.unpaidCount > 0 && (
                <span className="res-chip warn">账单未缴 <b>{game.billsSummary.unpaidCount} 张</b></span>
              )}
              {p.injuries.length > 0 && (
                <span className="res-chip warn">伤势 <b>{p.injuries.join("、")}</b></span>
              )}
            </div>
          )}

          <main className="scene-main">

            {error && <div className="error-bar">{error}</div>}


            {sceneActions && sceneActions.actions.length > 0 && (
              <section className="interact-panel scene-actions">
                <div className="interact-grid">
                  {sceneActions.actions.map((a) => (
                    <button
                      key={a.kind}
                      type="button"
                      className="interact-btn"
                      disabled={busy || !a.available}
                      onClick={() => void doSceneFunction(a.kind)}
                    >
                      <InteractIcon kind={a.kind} />
                      <span className="interact-text">
                        <b>{a.label}</b>
                        <span>{a.available ? (a.staffName ? `${a.staffName}在场` : "无人值守 · 自助") : a.reason}</span>
                      </span>
                    </button>
                  ))}
                </div>
              </section>
            )}

            <div className="people-cap">
              <span className="cap-title">附近人</span>
              <span className="cap-count">
                {`${nearby.length}人`}
              </span>
            </div>

            {shown.length === 0 && (
              <div className="empty-state">
                附近无人
                <br />
                换个地方看看
              </div>
            )}

            <div className="people-grid">
              {shown.map((person: PersonRow) => (
                <div key={person.npcId} className="person-wrap">
                <button
                  className={`person-card ${paletteClass(person.npcId)} ${glowClass(person.glow)}`}
                  disabled={busy}
                  onClick={() => {
                    if (!saveId) return;
                    void api.getPersonPage({ saveId, npcId: person.npcId })
                      .then((r) => { setGiftFor(null); setInteract({ person, giftedToday: r.giftedToday, trajectory: r.trajectory, plot: r.plot }); })
                      .catch((e) => setToast(errText(e)));
                  }}
                  aria-label={`${person.name}，${person.age}岁，${person.title}`}
                >
                  <CardBgImg bgId={person.bgId} />
                  <span className="portrait">{initialOf(person.name)}</span>
                  {/* Wave 26：卡内与对话同一张立绘图（spriteId），不再用另一批头像池 */}
                  <AvatarImg avatarId={person.spriteId} className="portrait-img sprite-img" />
                  <span className="person-foot">
                    <span className="person-name">{person.name}</span>
                    <span className="person-sub">
                      {person.gender === "f" ? "女" : "男"} · {person.age}岁
                    </span>
                    <span className="person-role">{person.title}</span>
                    {(person.pinned || person.met) && (
                      <span className="card-tags">
                        {person.pinned && <span className="tag">{person.role}</span>}
                        {person.met && <span className="tag known">已认识</span>}
                      </span>
                    )}
                  </span>
                </button>
                </div>
              ))}
            </div>

            {interact && (
              <div className="person-page" role="dialog" aria-label={`${interact.person.name}的人物页`}>
                <div className="person-page-head">
                  <button type="button" className="person-page-back" aria-label="返回场景" onClick={() => { setInteract(null); setGiftFor(null); }}>‹</button>
                  <div className="person-page-title">{interact.person.name}</div>
                  <span className="person-page-head-spacer" />
                </div>
                <div className="person-page-body">
                  <div className="person-page-hero">
                    <div className={`person-card person-page-card ${paletteClass(interact.person.npcId)} ${glowClass(interact.person.glow)}`}>
                      <CardBgImg bgId={interact.person.bgId} />
                      <span className="portrait">{initialOf(interact.person.name)}</span>
                      <AvatarImg avatarId={interact.person.spriteId} className="portrait-img sprite-img" />
                    </div>
                    <div className="person-page-meta">
                      <b>{interact.person.name}</b>
                      <span>{interact.person.gender === "f" ? "女" : "男"} · {interact.person.age}岁</span>
                      <span>{interact.person.title}</span>
                      {interact.person.met && <span className="tag known">已认识</span>}
                      {interact.person.pinned && <span className="tag">{interact.person.role}</span>}
                    </div>
                  </div>
                  {interact.plot && (
                    <section className="phone-card plot-panel">
                      <div className="phone-card-title">她的故事 · {interact.plot.stageTitle}</div>
                      <div className="phone-card-sub">{interact.plot.clue}</div>
                      {interact.plot.pendingChoice && (
                        <>
                          <div className="phone-card-sub">{interact.plot.pendingChoice.prompt}</div>
                          <div className="life-btn-row">
                            {interact.plot.pendingChoice.options.map((opt) => (
                              <button
                                key={opt.id}
                                type="button"
                                className="btn-gold small"
                                disabled={busy || !saveId}
                                onClick={() => {
                                  if (!saveId) return;
                                  setBusy(true);
                                  void api.confirmPlotChoice({ saveId, npcId: interact.person.npcId, optionId: opt.id })
                                    .then((r) => {
                                      setToast(r.message);
                                      setInteract((prev) => (prev ? { ...prev, plot: r.plot } : prev));
                                      void refreshGame();
                                    })
                                    .catch((e) => setToast(errText(e)))
                                    .finally(() => setBusy(false));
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
                  {interact.trajectory && interact.trajectory.length > 0 && (
                    <section className="phone-card trajectory-panel">
                      <div className="phone-card-title">今日行踪</div>
                      {interact.trajectory.map((row, i) => (
                        <button
                          key={i}
                          type="button"
                          className={`trajectory-row${row.current ? " current" : ""}`}
                          disabled={busy}
                          onClick={() => { setInteract(null); void openTransport(row.sceneId); }}
                        >
                          <span className="trajectory-time">{row.fromLabel}-{row.toLabel}</span>
                          <span className="trajectory-place">{row.sceneName}{row.current ? "（现在）" : ""}</span>
                          <span className="trajectory-go">前往 ›</span>
                        </button>
                      ))}
                    </section>
                  )}
                  {giftFor ? (
                <section className="phone-card gift-picker">
                  <div className="phone-card-title">当面送给{giftFor.name}</div>
                  {bagGifts.length === 0 && (
                    <div className="phone-card-sub">背包里没有礼物。去商场/超市买入背包，再当面送。</div>
                  )}
                  {bagGifts.map((g) => (
                    <div key={g.itemId} className="meal-row">
                      <span className="meal-info"><b>{g.name} ×{g.qty}</b></span>
                      <button
                        className="btn-gold small"
                        disabled={busy || !saveId}
                        onClick={() => {
                          if (!saveId) return;
                          setBusy(true);
                          void api.giveGift({ saveId, npcId: giftFor.npcId, giftId: g.itemId.replace("item_gift_", "") })
                            .then((r) => { setToast([r.message, r.milestone, r.plotNotice].filter(Boolean).join(" ")); setGiftFor(null); setInteract((prev) => (prev ? { ...prev, giftedToday: true } : prev)); void refreshGame(); })
                            .catch((e) => setToast(errText(e)))
                            .finally(() => setBusy(false));
                        }}
                      >
                        送出
                      </button>
                    </div>
                  ))}
                  <button className="btn-ghost small" onClick={() => setGiftFor(null)}>‹ 返回选项</button>
                </section>
                  ) : (
                    <section className="interact-panel">
                      <div className="interact-grid">
                        <button
                          type="button"
                          className="interact-btn"
                          disabled={busy || !saveId}
                          onClick={() => { setInteract(null); enterStory(interact.person.npcId); }}
                        >
                          <InteractIcon kind="chat" />
                          <span className="interact-text"><b>对话</b><span>面对面聊聊</span></span>
                        </button>
                        <button
                          type="button"
                          className="interact-btn"
                          disabled={busy || !saveId || interact.giftedToday}
                          onClick={() => {
                            if (!saveId) return;
                            setGiftFor({ npcId: interact.person.npcId, name: interact.person.name });
                            void api.getInventory({ saveId })
                              .then((inv) => setBagGifts(inv.items.filter((i) => i.itemId.startsWith("item_gift_") && i.qty > 0)))
                              .catch((e) => setToast(errText(e)));
                          }}
                        >
                          <InteractIcon kind="gift" />
                          <span className="interact-text">
                            <b>{interact.giftedToday ? "今日已送" : "当面送礼"}</b>
                            <span>{interact.giftedToday ? "每人每天限送一次" : "从背包选礼物送出"}</span>
                          </span>
                        </button>
                      </div>
                    </section>
                  )}
                </div>
              </div>
            )}
            {shop && (
              <section className="phone-card shop-panel">
                <div className="phone-card-title">{shop.sceneName} · {shop.title}（现金 ¥{shop.money}）</div>
                {!shop.available && <div className="phone-card-sub">{shop.reason}</div>}
                {shop.items.length === 0 && <div className="phone-card-sub">这里没什么可买的。</div>}
                <div className="shop-grid">
                  {shop.items.map((item) => (
                    <button
                      key={`${item.kind}-${item.itemId}`}
                      type="button"
                      className={`shop-cell ${shopPick === item.itemId ? "on" : ""}`}
                      disabled={busy || !shop.available}
                      onClick={() => setShopPick(shopPick === item.itemId ? null : item.itemId)}
                    >
                      <span className="shop-icon">{item.icon}</span>
                      <b>{item.name}</b>
                      <span className="shop-price">¥{item.price}</span>
                      <span className="shop-attr">{item.attrText}</span>
                    </button>
                  ))}
                </div>
                {shopPick && (() => {
                  const item = shop.items.find((i) => i.itemId === shopPick);
                  if (!item || !saveId) return null;
                  return (
                    <div className="shop-confirm">
                      <span><b>{item.name}</b> · ¥{item.price} · {item.attrText}</span>
                      <button
                        className="btn-gold small"
                        disabled={busy || !shop.available || shop.money < item.price}
                        onClick={() => {
                          setBusy(true);
                          const buy = item.kind === "equipment"
                            ? api.buyEquipment({ saveId, itemId: item.itemId }).then((r) => r.message)
                            : item.kind === "food"
                              ? api.eatMeal({ saveId, itemId: item.itemId, source: "shop" }).then((r) => `吃下了${item.name}（${r.deltas.join(" ")}）`)
                              : api.buyItem({ saveId, itemId: item.itemId }).then((r) => r.message);
                          void buy
                            .then((msg) => {
                              setToast(msg);
                              setShopPick(null);
                              void api.getSceneShop({ saveId }).then((r) => setShop((prev) => (prev ? { ...r, title: prev.title } : prev))).catch(() => undefined);
                              void refreshGame();
                            })
                            .catch((e) => setToast(errText(e)))
                            .finally(() => setBusy(false));
                        }}
                      >
                        购买
                      </button>
                    </div>
                  );
                })()}
                <button className="btn-ghost small" onClick={() => setShop(null)}>‹ 关闭</button>
              </section>
            )}
            {bankPanel && (
              <section className="phone-card shop-panel">
                <div className="phone-card-title">{bankPanel.sceneName} · 存取款</div>
                <div className="phone-card-sub">
                  现金 ¥{bankPanel.money} · 存款余额 ¥{bankPanel.balance} · 活期年利率 {(bankPanel.annualRate * 100).toFixed(1)}%（利息日结）
                  {bankPanel.staffName ? ` · ${bankPanel.staffName}在场` : ""}
                </div>
                {!bankPanel.available && <div className="phone-card-sub">{bankPanel.reason}</div>}
                <div className="bank-amount-row">
                  <input
                    className="bank-amount-input"
                    type="number"
                    inputMode="numeric"
                    min={1}
                    placeholder="金额（元）"
                    value={bankAmount}
                    onChange={(e) => setBankAmount(e.target.value.replace(/[^\d]/g, "").slice(0, 9))}
                    aria-label="存取款金额"
                  />
                  {[100, 500, 1000].map((n) => (
                    <button key={n} type="button" className="btn-ghost small" onClick={() => setBankAmount(String(n))}>
                      ¥{n}
                    </button>
                  ))}
                </div>
                <div className="bank-amount-row">
                  <button
                    type="button"
                    className="btn-gold small"
                    disabled={busy || !bankPanel.available || !bankAmount || Number(bankAmount) > bankPanel.money}
                    onClick={() => {
                      if (!saveId) return;
                      setBusy(true);
                      void api.bankDeposit({ saveId, amount: Number(bankAmount) })
                        .then(async (r) => {
                          setToast(r.message);
                          setBankAmount("");
                          setBankPanel(await api.getBankAccount({ saveId }));
                          await refreshGame();
                        })
                        .catch((e) => setToast(errText(e)))
                        .finally(() => setBusy(false));
                    }}
                  >
                    存入
                  </button>
                  <button
                    type="button"
                    className="btn-gold small"
                    disabled={busy || !bankPanel.available || !bankAmount || Number(bankAmount) > bankPanel.balance}
                    onClick={() => {
                      if (!saveId) return;
                      setBusy(true);
                      void api.bankWithdraw({ saveId, amount: Number(bankAmount) })
                        .then(async (r) => {
                          setToast(r.message);
                          setBankAmount("");
                          setBankPanel(await api.getBankAccount({ saveId }));
                          await refreshGame();
                        })
                        .catch((e) => setToast(errText(e)))
                        .finally(() => setBusy(false));
                    }}
                  >
                    取出
                  </button>
                  <button type="button" className="btn-ghost small" onClick={() => setBankPanel(null)}>‹ 关闭</button>
                </div>
                {bankPanel.txns.length > 0 && (
                  <>
                    <div className="phone-card-sub">最近流水</div>
                    {bankPanel.txns.map((t, i) => (
                      <div key={`${t.day}-${i}`} className="bank-txn-row">
                        <span>{t.dateText} · {t.label}</span>
                        <span>{t.amount > 0 ? `+¥${t.amount}` : `-¥${-t.amount}`} · 余额 ¥{t.balanceAfter}</span>
                      </div>
                    ))}
                  </>
                )}
              </section>
            )}
            {libraryPanel && (
              <section className="phone-card shop-panel">
                <div className="phone-card-title">{libraryPanel.sceneName} · 借书</div>
                <div className="phone-card-sub">
                  借期 {libraryPanel.loanDays} 天 · 同时最多 {libraryPanel.maxActive} 本 · 逾期每天罚款 ¥{libraryPanel.finePerDay}
                  {libraryPanel.staffName ? ` · ${libraryPanel.staffName}在场` : ""}
                </div>
                {!libraryPanel.available && <div className="phone-card-sub">{libraryPanel.reason}</div>}
                {libraryPanel.loans.some((l) => l.status === "active") && (
                  <>
                    <div className="phone-card-sub">我的借阅（未还）</div>
                    {libraryPanel.loans.filter((l) => l.status === "active").map((l) => (
                      <div key={l.id} className="library-loan-row">
                        <span>
                          <b>《{l.title}》</b>
                          <span className="loan-meta">
                            {" "}{l.borrowDateText} 借 · {l.dueDateText} 到期
                            {l.overdueDays > 0 ? ` · 已逾期 ${l.overdueDays} 天，罚款 ¥${l.fineNow}` : ""}
                          </span>
                        </span>
                        <button
                          type="button"
                          className="btn-gold small"
                          disabled={busy || !libraryPanel.available}
                          onClick={() => {
                            if (!saveId) return;
                            setBusy(true);
                            void api.returnBook({ saveId, loanId: l.id })
                              .then(async (r) => {
                                setToast(r.message);
                                setLibraryPanel(await api.getLibraryPanel({ saveId }));
                                await refreshGame();
                              })
                              .catch((e) => setToast(errText(e)))
                              .finally(() => setBusy(false));
                          }}
                        >
                          还书
                        </button>
                      </div>
                    ))}
                  </>
                )}
                <div className="phone-card-sub">馆藏书目（点选借出）</div>
                <div className="shop-grid">
                  {libraryPanel.books.map((b) => (
                    <button
                      key={b.id}
                      type="button"
                      className="shop-cell"
                      disabled={busy || !libraryPanel.available || b.borrowed}
                      onClick={() => {
                        if (!saveId) return;
                        setBusy(true);
                        void api.borrowBook({ saveId, bookId: b.id })
                          .then(async (r) => {
                            setToast(r.message);
                            setLibraryPanel(await api.getLibraryPanel({ saveId }));
                            await refreshGame();
                          })
                          .catch((e) => setToast(errText(e)))
                          .finally(() => setBusy(false));
                      }}
                    >
                      <span className="shop-icon">书</span>
                      <b>《{b.title}》</b>
                      <span className="shop-price">{b.borrowed ? "已借出" : "可借"}</span>
                      <span className="shop-attr">{b.category} · {b.author}</span>
                    </button>
                  ))}
                </div>
                {libraryPanel.loans.some((l) => l.status === "returned") && (
                  <>
                    <div className="phone-card-sub">借阅记录</div>
                    {libraryPanel.loans.filter((l) => l.status === "returned").slice(0, 5).map((l) => (
                      <div key={l.id} className="library-loan-row">
                        <span>
                          《{l.title}》
                          <span className="loan-meta">
                            {" "}{l.borrowDateText} 借 · {l.returnDateText} 还{l.fine > 0 ? ` · 罚款 ¥${l.fine}` : ""}
                          </span>
                        </span>
                      </div>
                    ))}
                  </>
                )}
                <button type="button" className="btn-ghost small" onClick={() => setLibraryPanel(null)}>‹ 关闭</button>
              </section>
            )}
            {nearby.length > 12 && (
              <button className="expand-btn" onClick={() => setShowAll((v) => !v)}>
                {showAll ? "收起" : `展开全部 ${nearby.length} 人`}
              </button>
            )}
          </main>
        </div>
        {mapLevel === "node" && mapNode && (
          <MapNodeView
            key={mapNode.node.id}
            data={mapNode}
            minute={p.gameMinute}
            busy={busy}
            initialView={mapViews[mapNode.node.id] ?? null}
            onViewChange={(v) => saveMapView(mapNode.node.id, v)}
            onOpenNode={(nodeId) => void openMapNode(nodeId)}
            onGo={(sceneId) => void openTransport(sceneId)}
            onClose={() => setMapLevel(null)}
          />
        )}
        <Dock
          phoneBadge={game.unreadNotifications}
          active={phoneOpen ? "phone" : mapLevel ? "map" : "scene"}
          onMap={() => { setPhoneOpen(false); void openMapNode(p.currentNodeId); }}
          onScene={() => {
            setPhoneOpen(false);
            setMapLevel(null);
          }}
          onPhone={() => {
            setPhoneInitialApp(null);
            setPhoneOpen(true);
          }}
        />
        {transportPlans && (
          <TransportSheet
            plans={transportPlans}
            busy={busy}
            onPick={(plan) => void pickTransport(plan)}
            onBuyHint={() => {
              setTransportPlans(null);
              setPhoneInitialApp("vehicle");
              setPhoneOpen(true);
            }}
            onClose={() => setTransportPlans(null)}
          />
        )}
        {phoneOpen && saveId !== null && (
          <PhoneShell
            initialApp={phoneInitialApp}
            saveId={saveId}
            game={game}
            onClose={() => setPhoneOpen(false)}
            onGoHome={() => {
              setPhoneOpen(false);
              void openTransport(game.home.homeSceneId);
            }}
            onGoScene={(sceneId) => {
              setPhoneOpen(false);
              void openTransport(sceneId);
            }}
            onRefresh={refreshGame}
            onToast={setToast}
            onBackToSaves={() => {
              setPhoneOpen(false);
              void backToSaves();
            }}
            onOpenApiSettings={() => {
              setPhoneOpen(false);
              setApiOpen(true);
            }}
            apiEnabled={apiCfg.enabled && apiCfg.apiKey.trim().length > 0}
            notificationsUnread={game.unreadNotifications}
            onOpenNotifications={() => {
              setPhoneOpen(false);
              void openNotifications();
            }}
          />
        )}
        {apiOpen && (
          <ApiSheet initial={apiCfg} onSave={saveApiCfgAndClose} onClose={() => setApiOpen(false)} />
        )}
        {notifOpen && (
          <div className="phone-mask" onClick={() => setNotifOpen(false)}>
            <div className="phone-panel notif-panel" onClick={(e) => e.stopPropagation()}>
              <div className="phone-grab" />
              <header className="phone-top">
                <span className="phone-back-spacer" />
                <div className="phone-title">通知</div>
                <div className="phone-status">
                  {notifications && notifications.unread > 0 ? `${notifications.unread} 条未读` : "没有未读"}
                </div>
                <button className="phone-close" onClick={() => setNotifOpen(false)} aria-label="关闭通知">
                  ✕
                </button>
              </header>
              <main className="phone-sub">
                {!notifications && <div className="empty-state">载入中…</div>}
                {notifications && notifications.items.length === 0 && (
                  <div className="empty-state">暂无通知</div>
                )}
                {notifications?.items.map((item) => (
                  <button
                    key={item.id}
                    className={`notif-row ${item.read ? "" : "unread"}`}
                    onClick={() => void jumpNotification(item)}
                  >
                    <span className="notif-dot" />
                    <span className="notif-text">{item.text}</span>
                    <span className="notif-target">
                      {item.target === "wallet"
                        ? "钱包 ›"
                        : item.target === "chat"
                          ? "微聊 ›"
                          : ""}
                    </span>
                  </button>
                ))}
                {notifications && notifications.unread > 0 && (
                  <div className="life-btn-row">
                    <button className="btn-ghost" onClick={() => void markAllNotifications()}>
                      全部标为已读
                    </button>
                  </div>
                )}
              </main>
            </div>
          </div>
        )}
      {toast && <div className="toast">{toast}</div>}
      </div>
    );
  }

  // -------------------------------------------------------------------------
  // 剧情舞台（story）
  // -------------------------------------------------------------------------
  if (!story) {
    return (
      <div className="app-frame">
        <div className="boot-screen">载入中…</div>
      </div>
    );
  }

  const latestTurn = turns[turns.length - 1];
  const displayMinute = latestTurn ? latestTurn.minuteAfter : story.minute;
  const currentSeg = play ? play.segments[play.index] : undefined;
  const segLen = currentSeg?.text.length ?? 0;
  const segComplete = !play || play.chars >= segLen;
  const speaker: StorySegment["speaker"] = livePending ? "narrator" : currentSeg?.speaker ?? "narrator";
  const npcSpeaking = !livePending && speaker === "npc";
  const portraitDim = livePending !== null || (play !== null && !play.done && !npcSpeaking);
  const stageDone = !livePending && (!play || play.done);
  const showCardNow = !!card && stageDone;
  const showInputDock = !livePending && stageDone && !card;
  const shownText = play && currentSeg ? currentSeg.text.slice(0, play.chars) : "";
  const nameLabel =
    speaker === "npc"
      ? story.npc.name
      : speaker === "player"
        ? "你"
        : speaker === "other"
          ? (currentSeg?.speakerName ?? "旁白")
          : "旁白";
  const introText = `${story.location.sceneName} · ${story.location.anchorName}。${story.npc.name}（${story.npc.title}）就在你面前。写下你想说的话，或者想做的事…`;

  return (
    <div className="app-frame">
      <div className="story-screen">
        <Backdrop
          sceneId={story.location.sceneId}
          minute={displayMinute}
          imageUrl={sceneImg.sceneId === story.location.sceneId && sceneImg.url ? sceneImg.url : null}
        />

        <header className="story-topbar">
          <button className="icon-btn" disabled={busy} onClick={exitStory} aria-label="退出剧情">
            <IconBack />
          </button>
          <div className="story-loc">
            <b>
              {story.npc.name} · {story.npc.title} · {story.npc.age}岁
            </b>
            {story.location.sceneName} · {story.location.anchorName} · {fmtMinute(displayMinute)}
          </div>
          <div className="story-top-actions">
            <button className="icon-btn" onClick={() => setHistoryOpen(true)} aria-label="剧情记录">
              <IconLog />
            </button>
            <button className="icon-btn" onClick={() => setApiOpen(true)} aria-label="AI 接口设置">
              <IconGear />
            </button>
          </div>
        </header>

        <main className="stage-main" onClick={advancePlay}>
          {/* Wave 26：参与者大头照一行（6 个/行），当前说话人高亮；舞台只显说话人立绘 */}
          <div className="stage-heads" aria-label="对话参与者">
            <span className={`stage-head ${speaker === "player" ? "speaking" : ""}`} title="你">
              {heroSpriteUrl ? <img src={heroSpriteUrl} alt="" draggable={false} /> : <i>{initialOf(game?.player.name ?? "你")}</i>}
              <em>你</em>
            </span>
            <span className={`stage-head ${speaker === "npc" ? "speaking" : ""} ${glowClass(story.npc.glow)}`} title={story.npc.name}>
              {spriteUrl ? <img src={spriteUrl} alt="" draggable={false} /> : <i>{initialOf(story.npc.name)}</i>}
              <em>{story.npc.name}</em>
            </span>
          </div>
          <div className="stage-center">
            {speaker === "player" && heroSpriteUrl ? (
              <div className="gal-sprite-wrap speaking" aria-hidden="true">
                <img className="gal-sprite" src={heroSpriteUrl} alt="" draggable={false} />
              </div>
            ) : spriteUrl ? (
              <div className={`gal-sprite-wrap ${glowClass(story.npc.glow)} ${npcSpeaking ? "speaking" : ""} ${portraitDim ? "dim" : ""}`}>
                <img className="gal-sprite" src={spriteUrl} alt="" draggable={false} />
              </div>
            ) : (
              <div
                className={`standee ${paletteClass(story.npc.id)} ${glowClass(story.npc.glow)} ${npcSpeaking ? "speaking" : ""} ${
                  portraitDim ? "dim" : ""
                }`}
              >
                <span className="standee-letter">{initialOf(story.npc.name)}</span>
                <AvatarImg avatarId={story.npc.spriteId} className="standee-img sprite-img" />
                <div className="standee-plate">
                  <b>{story.npc.name}</b>
                  <span>
                    {story.npc.title} · {story.npc.age}岁
                  </span>
                  {story.npc.tags.length > 0 && <em>{story.npc.tags.slice(0, 3).join(" / ")}</em>}
                </div>
              </div>
            )}
          </div>

          {livePending && (
            <section className="thinking-card" style={{ "--dialog-opacity": dialogOpacity } as CSSProperties}>
              <div className="thinking-you">你说：{livePending.playerText}</div>
              <div className="thinking-row">
                <span className="dots">
                  <span />
                  <span />
                  <span />
                </span>
                <span>
                  {story.npc.name}正在回应… 已等 {livePending.waitedSec}s
                </span>
              </div>
            </section>
          )}

          {!livePending && play && currentSeg && (
            <section className={`dialogue-box ${speaker}`} style={{ "--dialog-opacity": dialogOpacity } as CSSProperties}>
              <div className={`dialogue-nameplate ${speaker === "npc" ? "" : speaker}`}>
                {nameLabel}
                {currentSeg.emotion && <span className="emo">{currentSeg.emotion}</span>}
              </div>
              <div className="dialogue-text">
                {shownText}
                {play.chars < segLen && <span className="caret" />}
              </div>
              <div className="dialogue-foot">
                <span>
                  {play.index + 1} / {play.segments.length}
                </span>
                {segComplete && !play.done && (
                  <span className="next-hint">
                    点击继续 <IconChevronDown />
                  </span>
                )}
              </div>
            </section>
          )}

          {!livePending && !play && (
            <section className="dialogue-box narrator" style={{ "--dialog-opacity": dialogOpacity } as CSSProperties}>
              <div className="dialogue-nameplate narrator">场景</div>
              <div className="dialogue-text">{introText}</div>
              {card && !stageDone && (
                <div className="dialogue-foot">
                  <span>1 / 1</span>
                  <span className="next-hint">
                    点击继续 <IconChevronDown />
                  </span>
                </div>
              )}
            </section>
          )}
        </main>

        <footer className="story-dock">
          {error && <div className="error-bar">{error}</div>}

          {showCardNow && card && (
            <div className="confirm-card" style={{ "--dialog-opacity": dialogOpacity } as CSSProperties}>
              <div className="confirm-head">
                <span className="confirm-kicker">行动确认</span>
                <span className="confirm-chance">
                  {card.chanceLabel} · 成功率 {card.chance}%
                </span>
              </div>
              {card.text && <div className="confirm-quote">「{card.text}」</div>}
              <div className="confirm-summary">你将：{card.summary || card.text}</div>
              {card.modifiers.length > 0 && (
                <div className="mod-row">
                  {card.modifiers.map((m, i) => (
                    <span key={i} className="mod-chip">
                      {m.label} {m.delta > 0 ? `+${m.delta}` : m.delta}
                    </span>
                  ))}
                </div>
              )}
              <div className="chance-meter">
                <span style={{ width: `${Math.max(4, Math.min(100, card.chance))}%` }} />
              </div>
              <div className="confirm-actions">
                <button className="btn-ghost" disabled={busy} onClick={cancelCard}>
                  算了
                </button>
                <button className="btn-gold" disabled={busy} onClick={confirmCard}>
                  {busy ? "结算中…" : "执行"}
                </button>
              </div>
            </div>
          )}

          {showInputDock && (
            <>
              {suggestions.length > 0 && (
                <div className="suggestion-row" aria-label="下一步建议（点选填入输入框）">
                  {suggestions.map((s) => (
                    <button
                      key={s}
                      type="button"
                      className="suggestion-chip"
                      onClick={() => setInput(s)}
                    >
                      {s}
                    </button>
                  ))}
                </div>
              )}
              <div className="input-row">
                <input
                  value={input}
                  placeholder="说点什么…（写下你的意图，剧情来演绎）"
                  onChange={(e) => setInput(e.target.value.slice(0, 1000))}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.nativeEvent.isComposing && !busy) {
                      e.preventDefault();
                      void sendInput();
                    }
                  }}
                />
                <button className="send-btn" disabled={busy || input.trim().length === 0} onClick={() => sendInput()} aria-label="发送">
                  <IconSend />
                </button>
              </div>
            </>
          )}

          {livePending && <div className="dock-hint">对方输入中…</div>}

          {!livePending && play && !play.done && (
            <div className="dock-hint">轻点继续</div>
          )}

          {!livePending && play && play.done && card && (
            <div className="dock-hint">轻点继续</div>
          )}
        </footer>
      </div>

      {apiOpen && <ApiSheet initial={apiCfg} onSave={saveApiCfgAndClose} onClose={() => setApiOpen(false)} />}
      {historyOpen && <HistorySheet turns={turns} onClose={() => setHistoryOpen(false)} />}
      {toast && <div className="toast">{toast}</div>}
    </div>
  );
}
