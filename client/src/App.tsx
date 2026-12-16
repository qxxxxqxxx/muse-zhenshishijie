import { useCallback, useEffect, useState } from "react";
import { api, type ApiResponse } from "./api";

type SaveRow = ApiResponse<typeof api, "listSaves">["saves"][number];
type GameView = ApiResponse<typeof api, "getGameState">;
type PeopleView = ApiResponse<typeof api, "getScenePeople">;
type StartView = ApiResponse<typeof api, "startStory">;
type Proposal = NonNullable<ApiResponse<typeof api, "proposeStoryAction">["proposal"]>;
type ConfirmView = ApiResponse<typeof api, "confirmStoryAction">;
type TurnView = ApiResponse<typeof api, "getStoryTurn">;
type ExitView = ApiResponse<typeof api, "exitStory">;

function errText(e: unknown): string {
  return e instanceof Error ? e.message : String(e);
}

function initialOf(name: string): string {
  return name.trim().slice(0, 1) || "？";
}

export function App() {
  const [booting, setBooting] = useState(true);
  const [saves, setSaves] = useState<SaveRow[]>([]);
  const [saveId, setSaveId] = useState<number | null>(null);
  const [game, setGame] = useState<GameView | null>(null);
  const [people, setPeople] = useState<PeopleView | null>(null);
  const [showAllPeople, setShowAllPeople] = useState(false);

  const [story, setStory] = useState<StartView | null>(null);
  const [proposal, setProposal] = useState<Proposal | null>(null);
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [turn, setTurn] = useState<ConfirmView | null>(null);
  const [polled, setPolled] = useState<TurnView | null>(null);
  const [lastActionText, setLastActionText] = useState("");
  const [exitInfo, setExitInfo] = useState<ExitView | null>(null);

  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [nameInput, setNameInput] = useState("陈默");
  const [gender, setGender] = useState<"f" | "m">("m");

  const loadSaves = useCallback(async () => {
    const res = await api.listSaves({});
    setSaves(res.saves);
  }, []);

  const loadGame = useCallback(async (id: number) => {
    const [g, p] = await Promise.all([api.getGameState({ saveId: id }), api.getScenePeople({ saveId: id })]);
    setGame(g);
    setPeople(p);
    setSaveId(id);
  }, []);

  useEffect(() => {
    loadSaves()
      .catch((e) => setError(errText(e)))
      .finally(() => setBooting(false));
  }, [loadSaves]);

  // 换场景 / 刷新在场名单时，回到「先显示前 12 人」
  useEffect(() => {
    setShowAllPeople(false);
  }, [people]);

  // 回合演出轮询：AI 回来前先展示模板页，每 1.5 秒问一次；离开剧情/换回合自动停
  useEffect(() => {
    if (!story || !turn || !turn.legal || !turn.turnId) return;
    if (turn.pagesSource !== "template") return;
    let stopped = false;
    let timer: number | undefined;
    const started = Date.now();
    const tick = async () => {
      if (stopped || !turn.turnId) return;
      try {
        const res = await api.getStoryTurn({ sessionId: story.sessionId, turnId: turn.turnId });
        if (stopped) return;
        setPolled(res);
        if (res.status === "pending" && Date.now() - started < (res.timeoutSec + 5) * 1000) {
          timer = window.setTimeout(tick, 1500);
        }
      } catch {
        if (!stopped && Date.now() - started < 180_000) {
          timer = window.setTimeout(tick, 3000);
        }
      }
    };
    timer = window.setTimeout(tick, 1000);
    return () => {
      stopped = true;
      if (timer !== undefined) window.clearTimeout(timer);
    };
  }, [story, turn]);

  async function createGame() {
    setBusy(true);
    setError("");
    try {
      const nextSlot = Math.min(20, saves.reduce((m, s) => Math.max(m, s.slot), 0) + 1);
      const res = await api.createSave({ playerName: nameInput.trim() || "陈默", gender, slot: nextSlot });
      await loadGame(res.saveId);
      await loadSaves();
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
      await loadGame(id);
    } catch (e) {
      setError(errText(e));
    } finally {
      setBusy(false);
    }
  }

  function backToSaves() {
    setStory(null);
    setTurn(null);
    setPolled(null);
    setProposal(null);
    setExitInfo(null);
    setSaveId(null);
    setGame(null);
    setPeople(null);
    loadSaves().catch(() => undefined);
  }

  async function enterStory(npcId: string) {
    if (saveId === null) return;
    setBusy(true);
    setError("");
    setExitInfo(null);
    setTurn(null);
    setPolled(null);
    setProposal(null);
    setSuggestions([]);
    try {
      const res = await api.startStory({ saveId, npcId });
      setStory(res);
    } catch (e) {
      setError(errText(e));
    } finally {
      setBusy(false);
    }
  }

  async function propose(text: string) {
    if (!story) return;
    const t = text.trim();
    if (!t) return;
    setBusy(true);
    setError("");
    try {
      const res = await api.proposeStoryAction({ sessionId: story.sessionId, text: t });
      setSuggestions(res.suggestions);
      if (res.ok && res.proposal) {
        setProposal(res.proposal);
      } else {
        setProposal(null);
        setError(res.reason ?? "这个行动现在做不了。");
      }
    } catch (e) {
      setError(errText(e));
    } finally {
      setBusy(false);
    }
  }

  async function confirmAction() {
    if (!story || !proposal) return;
    setBusy(true);
    setError("");
    try {
      const res = await api.confirmStoryAction({ sessionId: story.sessionId });
      if (!res.legal) {
        setError(res.reason ?? "这个行动现在做不了。");
        setProposal(null);
      } else {
        setLastActionText(proposal.text);
        setTurn(res);
        setPolled(null);
        setProposal(null);
        setInput("");
        if (saveId !== null) {
          api
            .getGameState({ saveId })
            .then(setGame)
            .catch(() => undefined);
        }
      }
    } catch (e) {
      setError(errText(e));
    } finally {
      setBusy(false);
    }
  }

  async function quitStory() {
    if (!story) return;
    setBusy(true);
    setError("");
    try {
      const res = await api.exitStory({ sessionId: story.sessionId });
      setExitInfo(res);
      setStory(null);
      setTurn(null);
      setPolled(null);
      setProposal(null);
      setSuggestions([]);
      if (saveId !== null) await loadGame(saveId);
    } catch (e) {
      setError(errText(e));
    } finally {
      setBusy(false);
    }
  }

  // -------------------------------------------------------------------------
  // 画面
  // -------------------------------------------------------------------------

  if (booting) {
    return (
      <div className="mx-auto flex min-h-screen w-full max-w-[430px] items-center justify-center bg-[var(--bg)] text-sm text-[var(--dim)]">
        正在进入临江市…
      </div>
    );
  }

  if (saveId === null || !game) {
    return (
      <div className="mx-auto flex min-h-screen w-full max-w-[430px] flex-col bg-[var(--bg)] text-[var(--text)]">
        <header className="border-b border-[var(--border)] px-4 py-3">
          <div className="text-base font-semibold">临江日常</div>
          <div className="text-xs text-[var(--dim)]">模拟真实世界 · 竖版文字互动</div>
        </header>
        <main className="flex-1 space-y-4 overflow-y-auto px-4 py-4">
          <section className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3">
            <div className="mb-2 text-xs text-[var(--accent)]">新游戏</div>
            <div className="flex gap-2">
              <input
                className="min-w-0 flex-1 rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm outline-none"
                value={nameInput}
                maxLength={20}
                placeholder="主角名字"
                onChange={(e) => setNameInput(e.target.value)}
              />
              <div className="flex overflow-hidden rounded-lg border border-[var(--border)]">
                <button
                  className={`px-3 py-2 text-xs ${gender === "m" ? "bg-[var(--accent)] text-[var(--on-accent)]" : ""}`}
                  onClick={() => setGender("m")}
                >
                  男
                </button>
                <button
                  className={`px-3 py-2 text-xs ${gender === "f" ? "bg-[var(--accent)] text-[var(--on-accent)]" : ""}`}
                  onClick={() => setGender("f")}
                >
                  女
                </button>
              </div>
            </div>
            <button
              className="mt-2 w-full rounded-lg bg-[var(--accent)] py-2 text-sm text-[var(--on-accent)] disabled:opacity-50"
              disabled={busy}
              onClick={createGame}
            >
              {busy ? "创建中…" : "开始在临江的第一天"}
            </button>
          </section>

          {error && <div className="rounded-lg bg-[var(--surface2)] px-3 py-2 text-xs text-[var(--bad)]">{error}</div>}

          <section className="space-y-2">
            <div className="text-xs text-[var(--accent)]">继续存档</div>
            {saves.length === 0 && <div className="text-xs text-[var(--dim)]">还没有存档。</div>}
            {saves.map((s) => (
              <button
                key={s.saveId}
                className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3 text-left disabled:opacity-50"
                disabled={busy}
                onClick={() => openSave(s.saveId)}
              >
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium">
                    {s.playerName} · {s.name}
                  </span>
                  <span className="text-[11px] text-[var(--dim)]">档位 {s.slot}</span>
                </div>
                <div className="mt-1 flex items-center justify-between text-xs text-[var(--dim)]">
                  <span>{s.currentSceneName}</span>
                  <span>{s.timeText}</span>
                </div>
              </button>
            ))}
          </section>
        </main>
      </div>
    );
  }

  // —— 剧情行动页 / 演出页 ——
  if (story) {
    const pages = polled?.pages ?? turn?.pages ?? [];
    const statusText = !turn
      ? ""
      : polled
        ? polled.status === "ai"
          ? "AI 演出"
          : polled.status === "pending"
            ? `AI 正在写…（已等 ${polled.waitedSec} 秒，${polled.timeoutSec} 秒后改用模板页）`
            : polled.expired
              ? "AI 超时，已使用模板页"
              : polled.aiFailed
                ? "AI 结果不合法，已使用模板页"
                : "模板页"
        : "模板页（先看结果，AI 演出随后替换）";

    return (
      <div className="mx-auto flex min-h-screen w-full max-w-[430px] flex-col bg-[var(--bg)] text-[var(--text)]">
        <header className="flex items-center justify-between border-b border-[var(--border)] px-4 py-3">
          <div>
            <div className="text-sm font-semibold">
              {story.npc.name}
              <span className="ml-1 text-xs font-normal text-[var(--dim)]">
                {story.npc.title} · {story.npc.age}岁
              </span>
            </div>
            <div className="text-xs text-[var(--dim)]">
              {story.location.sceneName} · {story.location.anchorName}
            </div>
          </div>
          <div className="text-right text-xs text-[var(--dim)]">
            <div>{turn?.timeText ?? story.timeText}</div>
            <div className="mt-0.5">剧情模式</div>
          </div>
        </header>

        <main className="flex-1 space-y-3 overflow-y-auto px-4 py-4">
          {!turn && (
            <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3 text-sm leading-relaxed">
              <div className="mb-1 text-xs text-[var(--dim)]">现场</div>
              <p>
                你在{story.location.sceneName}·{story.location.anchorName}，面前是 {story.npc.name}（{story.npc.title}）。
                直接写你想做的动作，系统先给出判定与成功率，确认后执行。
              </p>
              <div className="mt-2 flex flex-wrap gap-1 text-[11px] text-[var(--dim)]">
                {story.npc.tags.map((t) => (
                  <span key={t} className="rounded bg-[var(--surface2)] px-1.5 py-0.5">
                    {t}
                  </span>
                ))}
              </div>
            </div>
          )}

          {turn && (
            <>
              <div className="text-right">
                <span className="inline-block rounded-lg bg-[var(--user-bg)] px-3 py-2 text-sm">你的行动：{lastActionText}</span>
              </div>
              <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3">
                <div className="mb-1 flex items-center justify-between text-xs">
                  <span className="text-[var(--accent)]">
                    判定：{turn.tierLabel}
                    {turn.chance !== null && turn.chance !== undefined ? `（成功率 ${turn.chance}%）` : ""}
                    {turn.roll !== null && turn.roll !== undefined ? ` · 掷骰 ${turn.roll}` : ""}
                  </span>
                  <span className="text-[var(--dim)]">{statusText}</span>
                </div>
                {pages.map((p, i) => (
                  <p key={i} className="mb-1.5 text-sm leading-relaxed">
                    {p}
                  </p>
                ))}
              </div>
              <div className="rounded-xl border border-dashed border-[var(--border)] p-2">
                <div className="mb-1 text-xs text-[var(--dim)]">结算条（规则引擎，AI 不可修改）</div>
                <ul className="space-y-0.5 text-xs">
                  {turn.deltas.length === 0 && <li className="text-[var(--dim)]">没有数值变化</li>}
                  {turn.deltas.map((d, i) => (
                    <li key={i}>· {d}</li>
                  ))}
                </ul>
                {turn.police && (
                  <div className="mt-1 border-t border-[var(--border)] pt-1 text-[11px] text-[var(--dim)]">
                    治安：{turn.police.note}
                  </div>
                )}
              </div>
            </>
          )}

          {proposal && (
            <div className="rounded-xl border border-[var(--accent)] bg-[var(--surface)] p-3">
              <div className="mb-1 text-xs text-[var(--accent)]">行动确认</div>
              <div className="text-sm font-medium">你将：{proposal.summary}</div>
              <div className="mt-1 text-xs">
                成功率：{proposal.chance}%（{proposal.chanceLabel}）
              </div>
              {proposal.modifiers.length > 0 && (
                <ul className="mt-1 flex flex-wrap gap-1 text-[11px] text-[var(--dim)]">
                  {proposal.modifiers.map((m, i) => (
                    <li key={i} className="rounded bg-[var(--surface2)] px-1.5 py-0.5">
                      {m.label} {m.delta > 0 ? `+${m.delta}` : m.delta}
                    </li>
                  ))}
                </ul>
              )}
              <div className="mt-2 flex gap-2">
                <button
                  className="rounded-lg bg-[var(--accent)] px-3 py-1.5 text-xs text-[var(--on-accent)] disabled:opacity-50"
                  disabled={busy}
                  onClick={confirmAction}
                >
                  执行
                </button>
                <button
                  className="rounded-lg border border-[var(--border)] px-3 py-1.5 text-xs"
                  disabled={busy}
                  onClick={() => setProposal(null)}
                >
                  取消
                </button>
              </div>
            </div>
          )}

          {error && <div className="rounded-lg bg-[var(--surface2)] px-3 py-2 text-xs text-[var(--bad)]">{error}</div>}
        </main>

        <footer className="space-y-2 border-t border-[var(--border)] bg-[var(--surface)] p-3">
          {turn ? (
            <button
              className="w-full rounded-lg bg-[var(--accent)] py-2 text-sm text-[var(--on-accent)]"
              onClick={() => {
                setTurn(null);
                setPolled(null);
              }}
            >
              继续行动
            </button>
          ) : (
            <>
              <div className="flex flex-wrap gap-1">
                {(suggestions.length > 0 ? suggestions : ["和她聊几句", "威胁她", "搜她的身", "跟去她家"]).map((s) => (
                  <button
                    key={s}
                    className="rounded-full border border-[var(--border)] px-2 py-1 text-[11px] disabled:opacity-50"
                    disabled={busy}
                    onClick={() => propose(s)}
                  >
                    {s}
                  </button>
                ))}
              </div>
              <div className="flex gap-2">
                <input
                  className="min-w-0 flex-1 rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm outline-none"
                  placeholder="你想做什么？（例：我掏出刀威胁她）"
                  value={input}
                  maxLength={500}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !busy) propose(input);
                  }}
                />
                <button
                  className="rounded-lg bg-[var(--accent)] px-3 py-2 text-sm text-[var(--on-accent)] disabled:opacity-50"
                  disabled={busy}
                  onClick={() => propose(input)}
                >
                  提议
                </button>
              </div>
            </>
          )}
          <button
            className="w-full rounded-lg border border-[var(--border)] py-2 text-xs disabled:opacity-50"
            disabled={busy}
            onClick={quitStory}
          >
            退出剧情（回到最近的真实位置）
          </button>
        </footer>
      </div>
    );
  }

  // —— 场景页：附近的人 ——
  const nearby = people?.people ?? [];
  const shownPeople = showAllPeople ? nearby : nearby.slice(0, 12);
  return (
    <div className="mx-auto flex min-h-screen w-full max-w-[430px] flex-col bg-[var(--bg)] text-[var(--text)]">
      <header className="flex items-center justify-between border-b border-[var(--border)] px-4 py-3">
        <div>
          <div className="text-sm font-semibold">
            {game.player.currentSceneName}
            <span className="ml-1 text-xs font-normal text-[var(--dim)]">· 临江</span>
          </div>
          <div className="text-xs text-[var(--dim)]">{game.player.timeText}</div>
        </div>
        <button className="rounded-full border border-[var(--border)] px-3 py-1 text-xs" onClick={backToSaves}>
          存档
        </button>
      </header>

      <section className="border-b border-[var(--border)] bg-[var(--surface)] px-4 py-2 text-xs">
        <div className="flex justify-between">
          <span>
            {game.player.name}（{game.player.gender === "f" ? "女" : "男"}）
          </span>
          <span>
            现金 ¥{game.player.money} · 健康 {game.player.health}
          </span>
        </div>
        <div className="mt-1 flex justify-between text-[var(--dim)]">
          <span>
            精力 {game.player.energy} · 饱食 {game.player.satiety} · 心情 {game.player.mood}
          </span>
          <span>{game.player.injuries.length > 0 ? `伤势：${game.player.injuries.join("、")}` : "无伤"}</span>
        </div>
      </section>

      <main className="flex-1 space-y-3 overflow-y-auto px-4 py-4">
        {exitInfo && (
          <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3 text-sm">
            <div className="mb-1 text-xs text-[var(--accent)]">已退出剧情</div>
            <p>
              你回到真实地图：{exitInfo.sceneName} · {exitInfo.anchorName}
            </p>
            <p className="mt-1 text-xs text-[var(--dim)]">当前时间 {exitInfo.timeText}</p>
          </div>
        )}

        {error && <div className="rounded-lg bg-[var(--surface2)] px-3 py-2 text-xs text-[var(--bad)]">{error}</div>}

        <div className="flex items-center justify-between">
          <div className="text-xs text-[var(--accent)]">
            附近的人 · 共 {nearby.length} 人
            {nearby.length > 0 && people ? ` · 此刻容量 ${people.capacity}` : ""}
          </div>
          <div className="text-[11px] text-[var(--dim)]">点人物开始剧情</div>
        </div>

        {shownPeople.map((p) => (
          <button
            key={p.npcId}
            className="flex w-full items-center gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3 text-left disabled:opacity-50"
            disabled={busy}
            onClick={() => enterStory(p.npcId)}
          >
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[var(--surface2)] text-base font-semibold text-[var(--accent)]">
              {initialOf(p.name)}
            </span>
            <span className="min-w-0 flex-1">
              <span className="flex items-center gap-1.5">
                <span className="text-sm font-medium">{p.name}</span>
                <span className="text-[11px] text-[var(--dim)]">
                  {p.gender === "f" ? "女" : "男"} · {p.age}岁
                </span>
                {p.focus && (
                  <span className="rounded bg-[var(--surface2)] px-1 text-[10px] text-[var(--accent)]">❖ 焦点</span>
                )}
                {p.pinned && (
                  <span className="rounded bg-[var(--surface2)] px-1 text-[10px] text-[var(--dim)]">{p.role}</span>
                )}
                {p.met && (
                  <span className="rounded bg-[var(--surface2)] px-1 text-[10px] text-[var(--accent)]">已认识</span>
                )}
                {p.gender === "f" && p.appearanceScore > 0 && (
                  <span className="text-[10px] text-[var(--dim)]">容貌 {p.appearanceScore}</span>
                )}
              </span>
              <span className="mt-0.5 block truncate text-xs text-[var(--dim)]">
                {p.title} · {p.tagline}
              </span>
            </span>
            <span className="text-xs text-[var(--accent)]">{busy ? "…" : "搭话"}</span>
          </button>
        ))}

        {nearby.length > 12 && (
          <button
            className="w-full rounded-lg border border-[var(--border)] py-2 text-xs text-[var(--accent)]"
            onClick={() => setShowAllPeople((v) => !v)}
          >
            {showAllPeople ? "收起" : `展开全部 ${nearby.length} 人`}
          </button>
        )}
      </main>
    </div>
  );
}
