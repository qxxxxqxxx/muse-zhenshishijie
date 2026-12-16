/**
 * AI 演出层（只写文字，不改状态）：
 *  - buildStoryTurnPayload：服务端程序拼好「这一回合已经发生的事实 + 硬约束」，交给 narration 队列；
 *  - validateStoryTurnResult：校验 AI 返回的 JSON（分页正文 + 可选记忆短句），不合格就退回模板页；
 *  - 不依赖 zod（引擎层可被 Node 直接跑单测），zod 只在 actions 入口做参数校验。
 */
import type { NpcRuntime, StoryState, TurnResolution } from "./types.ts";

export const STORY_TURN_TIMEOUT_SEC = 120;
export const STORY_TURN_MAX_PAGES = 5;
export const STORY_TURN_MAX_PAGE_CHARS = 220;
export const STORY_TURN_MAX_TOTAL_CHARS = 1000;
export const STORY_TURN_MAX_MEMORY_CHARS = 60;

export const STORY_TURN_FORMAT_HINT = `只输出一个 JSON 对象，不要 Markdown 代码块、不要解释：
{"pages":["第一页正文（动作/画面/对白）","第二页正文","…"],"memorySentence":"她事后会记住的一句短话（可选，≤60字）"}
要求：
1) pages 1–5 页，每页 ≤220 字，全文 ≤1000 字；按「画面推进」切页，每页结尾停在动作、对白或悬念处。
2) 只写这个角色视角看到/听到/感受到的内容；不要写玩家的心理决定，不要替玩家加动作。
3) 已发生的事实（钱、伤势、是否昏迷/被绑/被藏、位置、时间、她说没说出口）以【系统结算】为准，不得改写、不得增删数值。
4) 只输出 pages 与 memorySentence 两个字段；禁止输出 money / effects / stats / state 等任何会改状态的字段。`;

export interface StoryTurnPayloadInput {
  saveId: number;
  sessionId: string;
  turnId: number;
  turnNo: number;
  npc: NpcRuntime;
  sceneName: string;
  anchorName: string;
  timeText: string;
  playerName: string;
  /** 结算后的状态（只取必要字段进 payload，避免把整局状态都传出去） */
  state: StoryState;
  resolution: TurnResolution;
  /** 最近相关记忆短句（已由服务端按重要度/新近筛过，最多 5 条） */
  memories: string[];
}

export interface StoryTurnPayload {
  purpose: "story_turn";
  kind: "narration";
  formatVersion: 1;
  saveId: number;
  sessionId: string;
  turnId: number;
  turnNo: number;
  playerName: string;
  npc: {
    id: string;
    name: string;
    age: number;
    gender: "f" | "m";
    title: string;
    tags: string[];
  };
  location: { sceneName: string; anchorName: string; timeText: string };
  playerAction: { raw: string; verb: string; tier: string; chance?: number; roll?: number };
  outcome: { deltas: string[]; templatePages: string[] };
  npcCondition: { conscious: boolean; restrained: boolean; hidden: boolean };
  memories: string[];
  limits: {
    maxPages: number;
    maxCharsPerPage: number;
    maxTotalChars: number;
    maxMemoryChars: number;
    timeoutSec: number;
    stateMutable: false;
  };
  outputFormat: { type: "json"; keys: string[]; hint: string };
  instructions: string;
}

export function buildStoryTurnPayload(input: StoryTurnPayloadInput): StoryTurnPayload {
  const { resolution } = input;
  const instructions = [
    "你是《临江日常》的剧情演出者（Galgame 文字演出），只负责把一个已经结算完的回合写成 1–5 页可读的分页正文。",
    "",
    "【现场】",
    `- 人物：${input.npc.name}（${input.npc.gender === "f" ? "女" : "男"}，${input.npc.age}岁，${input.npc.title}；性格标签：${input.npc.tags.join("、") || "无"}）`,
    `- 对方此刻状态：${input.npc.condition.conscious ? "清醒" : "昏迷"}${input.npc.condition.restrained ? "、被控制住" : ""}${input.npc.condition.hidden ? "、被藏了起来" : ""}`,
    `- 玩家：${input.playerName}`,
    `- 地点：${input.sceneName} · ${input.anchorName}　时间：${input.timeText}`,
    `- 玩家本回合想做的事：「${resolution.intent.raw}」（判定结果：${storyTierLabel(resolution.tier)}${resolution.chance !== undefined ? `，成功率约 ${resolution.chance}%` : ""}${resolution.roll !== undefined ? `，掷骰 ${resolution.roll}` : ""}）`,
    "",
    "【系统结算（事实，不可改）】",
    ...(resolution.deltas.length > 0 ? resolution.deltas.map((d) => `- ${d}`) : ["- 无变化"]),
    "",
    input.memories.length > 0 ? `【她记得的往事】\n${input.memories.map((m) => `- ${m}`).join("\n")}` : "【她记得的往事】\n- （初次相遇或此前无相关记忆）",
    "",
    STORY_TURN_FORMAT_HINT,
  ].join("\n");

  return {
    purpose: "story_turn",
    kind: "narration",
    formatVersion: 1,
    saveId: input.saveId,
    sessionId: input.sessionId,
    turnId: input.turnId,
    turnNo: input.turnNo,
    playerName: input.playerName,
    npc: {
      id: input.npc.id,
      name: input.npc.name,
      age: input.npc.age,
      gender: input.npc.gender,
      title: input.npc.title,
      tags: [...input.npc.tags],
    },
    location: { sceneName: input.sceneName, anchorName: input.anchorName, timeText: input.timeText },
    playerAction: {
      raw: resolution.intent.raw,
      verb: resolution.intent.verb,
      tier: resolution.tier ?? "bigSuccess",
      chance: resolution.chance,
      roll: resolution.roll,
    },
    outcome: {
      deltas: [...resolution.deltas],
      templatePages: [...resolution.templatePages],
    },
    npcCondition: {
      conscious: input.npc.condition.conscious,
      restrained: input.npc.condition.restrained,
      hidden: input.npc.condition.hidden,
    },
    memories: [...input.memories],
    limits: {
      maxPages: STORY_TURN_MAX_PAGES,
      maxCharsPerPage: STORY_TURN_MAX_PAGE_CHARS,
      maxTotalChars: STORY_TURN_MAX_TOTAL_CHARS,
      maxMemoryChars: STORY_TURN_MAX_MEMORY_CHARS,
      timeoutSec: STORY_TURN_TIMEOUT_SEC,
      stateMutable: false,
    },
    outputFormat: {
      type: "json",
      keys: ["pages", "memorySentence"],
      hint: STORY_TURN_FORMAT_HINT,
    },
    instructions,
  };
}

export function storyTierLabel(tier: unknown): string {
  switch (tier) {
    case "bigSuccess":
      return "大成功";
    case "success":
      return "成功";
    case "partial":
      return "部分成功";
    case "fail":
      return "失败";
    case "bigFail":
      return "大失败";
    default:
      return "直接成功";
  }
}

export interface StoryTurnResult {
  ok: boolean;
  pages?: string[];
  memorySentence?: string;
  /** 记忆短句被丢弃的原因（不影响 pages 生效） */
  memoryRejected?: string;
  error?: string;
}

const FORBIDDEN_TOP_KEYS = ["effects", "money", "stats", "state", "deltas", "inventory", "items", "hp", "health"];

function splitTextPages(text: string): string[] {
  return text
    .split(/\n{2,}|\n/)
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
}

/** 校验 AI 演出结果；不通过时调用方应保留模板页（保证离线/失败可玩） */
export function validateStoryTurnResult(raw: unknown): StoryTurnResult {
  let data: unknown = raw;
  if (typeof raw === "string") {
    try {
      data = JSON.parse(raw);
    } catch {
      return { ok: false, error: "结果不是合法 JSON" };
    }
  }
  if (!data || typeof data !== "object" || Array.isArray(data)) {
    return { ok: false, error: "结果必须是 JSON 对象" };
  }
  const obj = data as Record<string, unknown>;
  for (const key of FORBIDDEN_TOP_KEYS) {
    if (key in obj) return { ok: false, error: `AI 结果不允许携带状态修改字段：${key}` };
  }

  let rawPages: string[];
  if (Array.isArray(obj.pages)) {
    if (obj.pages.length < 1 || obj.pages.length > STORY_TURN_MAX_PAGES + 1) {
      return { ok: false, error: `pages 数量必须在 1–${STORY_TURN_MAX_PAGES} 页` };
    }
    if (!obj.pages.every((p) => typeof p === "string")) {
      return { ok: false, error: "pages 每一项必须是字符串" };
    }
    rawPages = obj.pages as string[];
  } else if (typeof obj.text === "string") {
    rawPages = splitTextPages(obj.text);
  } else {
    return { ok: false, error: "缺少 pages 或 text" };
  }

  const pages: string[] = [];
  let total = 0;
  for (let i = 0; i < rawPages.length; i += 1) {
    const page = rawPages[i]!.trim();
    if (!page) continue;
    if (page.length > STORY_TURN_MAX_PAGE_CHARS) {
      return { ok: false, error: `第 ${i + 1} 页过长（>${STORY_TURN_MAX_PAGE_CHARS} 字）` };
    }
    if (/<script|<iframe|javascript:/i.test(page)) {
      return { ok: false, error: "正文包含不允许的标签" };
    }
    pages.push(page);
    total += page.length;
  }
  if (pages.length < 1) return { ok: false, error: "没有有效正文页" };
  if (pages.length > STORY_TURN_MAX_PAGES) {
    return { ok: false, error: `pages 超过 ${STORY_TURN_MAX_PAGES} 页` };
  }
  if (total > STORY_TURN_MAX_TOTAL_CHARS) {
    return { ok: false, error: `正文总字数超过 ${STORY_TURN_MAX_TOTAL_CHARS}` };
  }

  const out: StoryTurnResult = { ok: true, pages };
  if (typeof obj.memorySentence === "string") {
    const s = obj.memorySentence.trim().replace(/\s+/g, " ");
    if (s.length === 0) {
      // 视为没给
    } else if (s.length > STORY_TURN_MAX_MEMORY_CHARS) {
      out.memoryRejected = "记忆短句过长，已保留模板句";
    } else {
      out.memorySentence = s;
    }
  }
  return out;
}

/** 通用 dialogue / narration 结果校验（非 story_turn 的 AI 输出） */
export function validateNarrationResult(raw: unknown): { ok: boolean; pages?: string[]; text?: string; error?: string } {
  let data: unknown = raw;
  if (typeof raw === "string") {
    try {
      data = JSON.parse(raw);
    } catch {
      data = { text: raw };
    }
  }
  if (typeof data === "string") {
    const text = data.trim();
    return text ? { ok: true, text } : { ok: false, error: "正文为空" };
  }
  if (!data || typeof data !== "object" || Array.isArray(data)) {
    return { ok: false, error: "结果必须是 JSON 对象或字符串" };
  }
  const obj = data as Record<string, unknown>;
  if (typeof obj.text === "string" && obj.text.trim()) return { ok: true, text: obj.text.trim() };
  if (Array.isArray(obj.pages) && obj.pages.length > 0 && obj.pages.every((p) => typeof p === "string")) {
    const pages = (obj.pages as string[]).map((p) => p.trim()).filter(Boolean);
    if (pages.length > 0) return { ok: true, pages, text: pages.join("\n") };
  }
  return { ok: false, error: "缺少非空的 text 或 pages" };
}
