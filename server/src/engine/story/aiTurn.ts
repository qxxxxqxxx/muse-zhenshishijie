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
3) 已发生的事实（钱、位置、时间、她说没说出口）以【系统结算】为准，不得改写、不得增删数值。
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
  npcCondition: { conscious: boolean };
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
    `- 对方此刻状态：${input.npc.condition.conscious ? "清醒" : "昏迷"}`,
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

// ===========================================================================
// 自由扮演（AI 主笔）：自由输入 → AI 理解并演出 + 轻量 ops 提议
// ===========================================================================

import {
  FREE_TURN_MAX_MEMORY_CHARS,
  FREE_TURN_MAX_PAGE_CHARS,
  FREE_TURN_MAX_PAGES,
  FREE_TURN_MAX_TOTAL_CHARS,
} from "./freeform.ts";
import type { CharacterCard, PlotStageBrief, TrajectoryContext } from "./brief.ts";
import { TAVERN_BODY_MAX_CHARS, TAVERN_BODY_MIN_CHARS } from "./brief.ts";

export interface FreeTurnPayloadInput {
  saveId: number;
  sessionId: string;
  turnId: number;
  turnNo: number;
  playerName: string;
  npc: NpcRuntime;
  relationship: { affection: number; trust: number; familiarity: number; contactAdded: boolean };
  sceneName: string;
  anchorName: string;
  timeText: string;
  nearby: string[];
  memories: string[];
  recentTurns: Array<{ player: string; npc: string }>;
  playerText: string;
  /** Wave47 酒馆式简报（服务端发送时组装）；有则作为 instructions 全文 */
  brief?: string;
  card?: CharacterCard;
  plotBrief?: PlotStageBrief | null;
  trajectory?: TrajectoryContext | null;
}

export interface FreeTurnPayload {
  purpose: "free_turn";
  kind: "narration";
  formatVersion: 3;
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
    isMinor: boolean;
  };
  relationship: { affection: number; trust: number; familiarity: number; contactAdded: boolean };
  condition: { conscious: boolean };
  location: { sceneName: string; anchorName: string; timeText: string };
  nearby: string[];
  memories: string[];
  recentTurns: Array<{ player: string; npc: string }>;
  playerText: string;
  /** Wave47 结构化简报素材（钩子/直连共用；instructions 为组装全文） */
  card?: CharacterCard;
  plotBrief?: PlotStageBrief | null;
  trajectory?: TrajectoryContext | null;
  limits: {
    maxPages: number;
    maxCharsPerPage: number;
    maxTotalChars: number;
    bodyMinChars: number;
    bodyMaxChars: number;
    maxMemoryChars: number;
    timeoutSec: number;
    stateMutable: false;
    opsMode: "proposal-only";
  };
  outputFormat: { type: "json"; keys: string[]; protocol: string };
  instructions: string;
}

const OPS_EXAMPLE_SOCIAL =
  '[[ops]]{"social":{"kind":"chat","affection":0,"trust":0,"familiarity":1,"minutes":2,"contactAdded":false}}[[/ops]]';

export function buildFreeTurnPayload(input: FreeTurnPayloadInput): FreeTurnPayload {
  const npc = input.npc;
  const rel = input.relationship;
  const minor = npc.age < 18;

  // Wave47：服务端简报（角色卡+轨迹+记忆分层+意图）为 instructions 全文；无简报时走旧短拼装兜底
  const instructions = input.brief ?? [
    "你是《临江日常》的剧情演出者与角色扮演主持人（酒馆式沉浸长剧情）。玩家在下面输入了一段自由文字（可能含连续多个动作/对白）；请你整体理解它，扩写并续写成剧本式的剧情，切成若干段（对话框一次点一下推进一屏）。",
    "",
    "【角色（NPC 档案）】",
    `- 姓名：${npc.name}（${npc.gender === "f" ? "女" : "男"}，${npc.age}岁，${npc.title}）`,
    `- 性格标签：${npc.tags.join("、") || "普通"}；对玩家的关系：好感 ${rel.affection}、信任 ${rel.trust}、熟悉度 ${rel.familiarity}${rel.contactAdded ? "；已交换联系方式" : ""}`,
    `- 此刻状态：${npc.condition.conscious ? "清醒" : "昏迷"}`,
    minor
      ? "- 年龄限制：对方未满 18 岁——只能写日常/普通互动；绝对禁止恋爱、调情、亲密或性暗示内容，也不要写要微信号/约会成功之类。"
      : "- 年龄限制：对方是成年人——感情与亲密互动可按剧情自然展开，不必刻意回避。",
    "",
    "【场景】",
    `- 地点：${input.sceneName} · ${input.anchorName}；时间：${input.timeText}`,
    `- 玩家：${input.playerName}`,
    input.nearby.length > 0 ? `- 眼前可碰到的东西：${input.nearby.join("、")}` : "- 眼前没有特别的东西",
    "",
    input.memories.length > 0
      ? `【${npc.name}记得的往事】\n${input.memories.map((m) => `- ${m}`).join("\n")}`
      : `【${npc.name}记得的往事】\n- （初次接触或没有特别记忆）`,
    input.recentTurns.length > 0
      ? `【最近发生过的对话】\n${input.recentTurns.map((t) => `- 玩家说：「${t.player}」→ ${npc.name}一方：${t.npc}`).join("\n")}`
      : "",
    "",
    "【玩家这一句（自由输入，什么都可能是）】",
    `「${input.playerText}」`,
    "",
    "【你的任务】",
    `1) 写出沉浸式长剧情（按画面/对白推进切段，每段不超过 ${FREE_TURN_MAX_PAGE_CHARS} 字）：先接住玩家这段输入里的连续动作与对白，再续写${npc.name}的反应、对白与下一步进展，写到最近的决策点停。`,
    "2) 分段格式（必须遵守）：旁白/动作/环境直接写，不加前缀；${npc.name}说的话或做的动作单独成段，以【她】开头（男角色用【他】），可带情绪如【她·生气】【她·害羞】【她·笑】【她·冷淡】；需要回显玩家的话时以【你】开头。每段只放一件事，像 Galgame 剧本一样一段一停，不要把大段文字塞进同一段。\n3) 用第二人称“你”称呼玩家；不要替玩家说话、做决定或添加动作；不要跳出角色解释规则；不要输出“没听明白”之类系统话——任何输入都要用剧情接住。",
    "4) 玩家输入的是聊天、提问、调侃、撒娇、道歉、安慰、邀约、要联系方式、表达情绪等「软互动」（或连续多个软动作）时：按角色性格自然演出来，并在 page[0] 最前面放 social 操作标记。",
    "5) 玩家输入含冲突（吵架、威胁、动手、抢东西等）时：只在对话文字里演出对方的反应与事态（躲开、喊人、报警、离开等都可以写），不做任何数值/物品/位置结算，不写抢到多少钱、掉血数字之类系统结果；social 标记按对方态度给（好感多为负）。",
    "",
    "【操作标记协议（必须遵守）】",
    "page[0] 的最开头先放操作标记（服务端解析后会删掉，不会显示给玩家），紧接着写第一段的段首（如【她】或旁白）：",
    OPS_EXAMPLE_SOCIAL,
    "软互动的 kind 只能从这些里选：chat 闲聊 / comfort 安慰 / joke 玩笑 / flirt 调情(仅成年) / invite 邀约(仅成年) / ask_contact 要联系方式(仅成年) / gift 送心意 / help 帮忙 / apologize 道歉 / tease 打趣 / threaten_soft 口头吓唬 / other 其他。",
    "数值只是给服务端的“提议”，服务端会按上限裁剪后落账：affection ∈ [-3,3]、trust ∈ [-1,1]、familiarity ∈ [0,2]、minutes ∈ [1,5]；contactAdded 仅在 kind=ask_contact、对方成年、且剧情中确实答应时设为 true。",
    "若对方未成年：kind 不能是 flirt / invite / ask_contact，contactAdded 必须 false（程序也会强制拦截）。",
    "",
    "【输出格式】只输出一个 JSON 对象，不要 Markdown 代码块、不要解释：",
    '{"pages":["【她】第一段（如带操作标记则写在最前面）","第二段旁白或【你】","…"],"memorySentence":"她事后会记住的一句短话（可选，≤60字，不要编造数字）"}',
    "禁止输出 money / effects / stats / state / deltas / inventory 等字段；一切数值与结果由服务端裁决。",
  ]
    .filter((line, index, arr) => !(line === "" && arr[index - 1] === ""))
    .join("\n");

  return {
    purpose: "free_turn",
    kind: "narration",
    formatVersion: 3,
    saveId: input.saveId,
    sessionId: input.sessionId,
    turnId: input.turnId,
    turnNo: input.turnNo,
    playerName: input.playerName,
    npc: {
      id: npc.id,
      name: npc.name,
      age: npc.age,
      gender: npc.gender,
      title: npc.title,
      tags: [...npc.tags],
      isMinor: minor,
    },
    relationship: { ...rel },
    condition: {
      conscious: npc.condition.conscious,
    },
    location: {
      sceneName: input.sceneName,
      anchorName: input.anchorName,
      timeText: input.timeText,
    },
    nearby: [...input.nearby],
    memories: [...input.memories],
    recentTurns: input.recentTurns.map((t) => ({ ...t })),
    playerText: input.playerText,
    ...(input.card ? { card: input.card } : {}),
    ...(input.plotBrief !== undefined ? { plotBrief: input.plotBrief } : {}),
    ...(input.trajectory !== undefined ? { trajectory: input.trajectory } : {}),
    limits: {
      maxPages: FREE_TURN_MAX_PAGES,
      maxCharsPerPage: FREE_TURN_MAX_PAGE_CHARS,
      maxTotalChars: FREE_TURN_MAX_TOTAL_CHARS,
      bodyMinChars: TAVERN_BODY_MIN_CHARS,
      bodyMaxChars: TAVERN_BODY_MAX_CHARS,
      maxMemoryChars: FREE_TURN_MAX_MEMORY_CHARS,
      timeoutSec: STORY_TURN_TIMEOUT_SEC,
      stateMutable: false,
      opsMode: "proposal-only",
    },
    outputFormat: {
      type: "json",
      keys: ["pages", "memorySentence", "suggestions"],
      protocol: "第一页开头可带 [[ops]]{...}[[/ops]] 操作标记；social 提议轻量变化，冲突只走对话文字无结算；正文 600–900 字",
    },
    instructions,
  };
}
