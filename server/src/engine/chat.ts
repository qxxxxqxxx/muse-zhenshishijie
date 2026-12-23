/**
 * 微聊规则层（Wave 5）：AI 回复校验 + 离线模板回复。
 * AI 只写一句聊天文本（≤200 字），不改任何数值/状态；超时或不可用时
 * 用按身份/人设的模板句兜底，确定性生成（同输入同输出），不卡死前端。
 * Wave50 拍板：微聊记记忆、不记好感——回合落库时写入 npc_memories
 * （简报记忆分层可见），好感/信任数值不变，ops 好感提议在微聊通道丢弃。
 */
import { Rng } from "./rng.ts";

export const CHAT_REPLY_MAX_CHARS = 200;
export const CHAT_REPLY_TIMEOUT_SEC = 45;
export const CHAT_PLAYER_TEXT_MAX = 500;

const FORBIDDEN_KEYS = ["effects", "money", "stats", "state", "affection", "trust", "familiarity"];

export interface ChatReplyValidation {
  ok: boolean;
  reply?: string;
  error?: string;
  /** Wave50：结果带 ops 提议（好感等）时丢弃该提议、只取 reply 文本 */
  droppedOps?: boolean;
}

/** 校验钩子返回的 chat_reply 结果：{ reply: "…" }，≤200 字，无状态字段/脚本标签 */
export function validateChatReplyResult(result: unknown): ChatReplyValidation {
  let data: unknown = result;
  if (typeof data === "string") {
    try {
      data = JSON.parse(data);
    } catch {
      return { ok: false, error: "微聊回复必须是 JSON 对象 {\"reply\":\"…\"}" };
    }
  }
  if (!data || typeof data !== "object" || Array.isArray(data)) {
    return { ok: false, error: "微聊回复必须是 JSON 对象 {\"reply\":\"…\"}" };
  }
  const obj = data as Record<string, unknown>;
  for (const key of FORBIDDEN_KEYS) {
    if (key in obj) return { ok: false, error: `微聊回复不得包含状态字段 ${key}` };
  }
  if (typeof obj.reply !== "string") return { ok: false, error: "微聊回复缺少 reply 文本" };
  const reply = obj.reply.trim();
  if (!reply) return { ok: false, error: "微聊回复不能为空" };
  if (reply.length > CHAT_REPLY_MAX_CHARS) {
    return { ok: false, error: `微聊回复超过 ${CHAT_REPLY_MAX_CHARS} 字` };
  }
  if (/<\s*\/?\s*(script|iframe|img|a)\b/i.test(reply)) {
    return { ok: false, error: "微聊回复不得包含脚本/链接标签" };
  }
  // Wave50：ops（好感/信任等提议）在微聊通道一律丢弃，不落账、不改数值；
  // 顶层状态字段（money/affection 等）仍按旧口径整条拒绝。
  return { ok: true, reply, ...("ops" in obj ? { droppedOps: true } : {}) };
}

/**
 * Wave50 微聊记忆文本：程序拼事实短句（玩家说了什么、对方回了什么），
 * 写入 npc_memories kind=chat，面对面/微聊简报的记忆分层都能读到。
 * 截断保短（记忆条目进简报，≤120 字），不编造、不带数值结论。
 */
export function chatMemoryText(playerText: string, replyText: string): string {
  const clip = (t: string, n: number) => {
    const s = t.trim().replace(/\s+/g, " ");
    return s.length > n ? `${s.slice(0, n)}…` : s;
  };
  return `微聊里聊过：对方说「${clip(playerText, 40)}」，我回「${clip(replyText, 40)}」`;
}

export interface ChatTemplateInput {
  name: string;
  title: string;
  age: number;
  gender: "f" | "m";
  tags: string[];
  affection: number;
  /** 玩家刚发的原文（只用于挑话题类别，不回显敏感内容） */
  playerText: string;
  /** 确定性种子：同一条消息重试生成同一句 */
  seedKey: string;
}

type Topic = "greeting" | "question" | "meet" | "thanks" | "bye" | "default";

function topicOf(text: string): Topic {
  const t = text.trim();
  if (/(再见|拜拜|晚安|先忙|回聊|下次聊)/.test(t)) return "bye";
  if (/(谢谢|感谢|麻烦你|辛苦)/.test(t)) return "thanks";
  if (/(出来|见面|见一面|一起|吃饭|喝奶茶|逛逛|有空吗|约)/.test(t)) return "meet";
  if (/[?？]|(吗|呢|什么|怎么|为什么|哪|谁|几|多少)$/.test(t) || /[?？]/.test(t)) return "question";
  if (/^(你好|嗨|hi|hello|在吗|在么|早|晚上好|下午好|中午好)/i.test(t)) return "greeting";
  return "default";
}

const LINES: Record<Topic, string[]> = {
  greeting: [
    "在的，刚忙完手头的事。你呢？",
    "嗨，我在。怎么啦？",
    "在呢，正想着要不要给你发消息。",
  ],
  question: [
    "这个我得想想，回头跟你细说。",
    "嗯……我也不太确定，别听我瞎说。",
    "你问的这个，我知道的不多，知道的都告诉你了。",
  ],
  meet: [
    "可以啊，看我这几天排班，定下来告诉你。",
    "好呀，不过得等我忙完这一阵。",
    "行，你先说个大概时间，我看看能不能对上。",
  ],
  thanks: [
    "不客气，小事。",
    "没事的，你也帮过我。",
    "客气啥，应该的。",
  ],
  bye: [
    "好，那你先忙，回头聊。",
    "嗯，晚安，早点休息。",
    "拜拜，有事再发我。",
  ],
  default: [
    "嗯嗯，我听着呢。",
    "哈哈，是吗，后来呢？",
    "我这边刚忙完，你继续说。",
    "知道了，我记着了。",
  ],
};

/** 身份口吻补充：按 title 关键词给一句带职业气息的兜底（只在 default 话题混入候选） */
function titleLine(title: string): string | null {
  if (/店员|便利店|收银/.test(title)) return "店里刚来客人，我先招呼一下，马上回你。";
  if (/学生|大学生|研究生/.test(title)) return "刚下课，路上人多，我慢慢回你。";
  if (/老师|教师|辅导员/.test(title)) return "我先处理一下手头的事，稍后回复你。";
  if (/骑手|外卖|快递/.test(title)) return "在路上送单呢，停下来就回你。";
  if (/保安|门卫/.test(title)) return "值班中，消息我都看到了。";
  if (/退休|老人/.test(title)) return "看到了，年轻人就是消息发得快。";
  return null;
}

/**
 * 模板回复（AI 超时/不可用时落库，status=template）。
 * 未成年只给普通日常句；好感高时语气更亲近，但不涉及恋爱/调情。
 */
export function templateChatReply(input: ChatTemplateInput): string {
  const topic = topicOf(input.playerText);
  const pool = [...LINES[topic]];
  if (topic === "default") {
    const extra = titleLine(input.title);
    if (extra) pool.push(extra);
  }
  if (input.age < 18 && topic === "meet") {
    return "我得先跟家里说一声，不能随便出去。学校见吧。";
  }
  const rng = new Rng(`chat-template:${input.seedKey}`);
  let line = pool[rng.int(0, pool.length - 1)] ?? LINES.default[0]!;
  if (input.affection >= 30 && topic === "greeting") {
    line = "在呢，等你消息好一会儿了。";
  }
  return line.slice(0, CHAT_REPLY_MAX_CHARS);
}

/** 给钩子的 instructions（chat_reply 契约：只返回 {"reply":"…"}） */
export function buildChatInstructions(input: {
  name: string;
  title: string;
  age: number;
  gender: "f" | "m";
  tags: string[];
  affection: number;
  trust: number;
  familiarity: number;
  memorySummary: string;
  history: Array<{ role: "player" | "npc"; text: string }>;
  playerText: string;
  playerName: string;
  timeText: string;
}): string {
  const minor = input.age < 18;
  const historyText =
    input.history.length > 0
      ? input.history.map((h) => `${h.role === "player" ? input.playerName : input.name}：${h.text}`).join("\n")
      : "（还没有聊过）";
  return [
    `你是临江市居民${input.name}（${input.gender === "f" ? "女" : "男"}，${input.age}岁，${input.title}），正在用手机微聊和${input.playerName}聊天。现在是${input.timeText}。`,
    `性格标签：${input.tags.join("、") || "普通"}。与对方关系：好感 ${input.affection}、信任 ${input.trust}、熟悉度 ${input.familiarity}（已交换联系方式）。`,
    input.memorySummary ? `你记得的事：${input.memorySummary}` : "你对对方的了解还不多。",
    `最近聊天记录：\n${historyText}`,
    `对方刚发来：「${input.playerText}」`,
    `请以${input.name}的口吻回一条微信式的短消息：口语、自然、符合身份与关系远近；不透露你不知道的信息（不知道就直说不知道）；不编造没发生过的事；不改任何数值/状态。`,
    minor
      ? "你未成年：只聊普通日常（学习/生活/朋友），绝不涉及恋爱、调情、邀约见面、要联系方式或任何成人话题；对方若往这方面带，礼貌岔开或拒绝。"
      : "关系没到那一步就不要过分亲昵；不要主动提出线下见面之外的承诺。",
    `只输出 JSON：{"reply":"…"}，reply 不超过 ${CHAT_REPLY_MAX_CHARS} 字，不要输出任何其他字段或解释。`,
  ].join("\n");
}
