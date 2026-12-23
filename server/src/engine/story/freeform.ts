/**
 * 自由扮演（AI 主笔）回合的规则层：
 *  - AI 返回的第一页可携带 [[ops]]{...}[[/ops]] 操作标记（服务端解析后剔除，不展示给玩家）；
 *  - social：软互动的轻量提议（好感/信任/熟悉度/耗时/是否加上微信），由 sanitizeSocial 钳制、未成年边界拦截后落账；
 *  - Wave46：hard 硬动作协议已删除，冲突只走对话文字，无规则结算；
 *  - Wave47：酒馆式长剧情——正文目标 600–900 字，校验硬顶留余量（单页 ≤450、≤16 页、总 ≤1400）不误杀略超；
 *    AI 只能提议 social 数值，地点/物品/剧情阶段提议一律丢弃不落账；suggestions 只作输入提示；
 *  - 纯函数、不依赖 zod，可被 Node 直接单测。
 */
import type { MemoryRecord } from "./types.ts";

export const FREE_TURN_MAX_PAGES = 16;
export const FREE_TURN_MAX_PAGE_CHARS = 450;
export const FREE_TURN_MAX_TOTAL_CHARS = 1400;
export const FREE_TURN_MAX_MEMORY_CHARS = 60;
export const FREE_TURN_MAX_SUGGESTIONS = 3;
export const FREE_TURN_MAX_SUGGESTION_CHARS = 30;

export type SoftKind =
  | "chat"
  | "comfort"
  | "joke"
  | "flirt"
  | "invite"
  | "ask_contact"
  | "gift"
  | "help"
  | "apologize"
  | "tease"
  | "threaten_soft"
  | "other";

export const SOFT_KINDS: SoftKind[] = [
  "chat",
  "comfort",
  "joke",
  "flirt",
  "invite",
  "ask_contact",
  "gift",
  "help",
  "apologize",
  "tease",
  "threaten_soft",
  "other",
];

export interface SocialProposal {
  kind: SoftKind;
  affection?: number;
  trust?: number;
  familiarity?: number;
  minutes?: number;
  contactAdded?: boolean;
}

export interface FreeOps {
  social?: SocialProposal;
}

export interface FreeTurnValidated {
  ok: boolean;
  pages?: string[];
  memorySentence?: string;
  memoryRejected?: string;
  ops?: FreeOps;
  /** 下一步建议（清洗后 ≤3 条，只填输入框不自动发送） */
  suggestions?: string[];
  error?: string;
}

const FORBIDDEN_TOP_KEYS = [
  "effects", "money", "stats", "state", "deltas", "inventory", "items", "hp", "health",
  // Wave47：地点/物品/剧情阶段不归 AI 改，顶层携带即拒收
  "location", "sceneId", "anchorId", "plotStage", "stage", "plotId", "vehicle", "housing",
];

const OPS_PREFIX = "[[ops]]";
const OPS_SUFFIX = "[[/ops]]";

function toInt(value: unknown): number | undefined {
  if (typeof value === "number" && Number.isFinite(value)) return Math.round(value);
  if (typeof value === "string" && /^-?\d+(\.\d+)?$/.test(value.trim())) return Math.round(Number(value));
  return undefined;
}

function normalizeOps(raw: unknown): FreeOps | undefined {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return undefined;
  const o = raw as Record<string, unknown>;
  const out: FreeOps = {};
  // 只认 social 提议；location/items/plotStage 等改地点/物品/阶段的提议直接丢弃，永不落账

  const socialRaw = o.social;
  if (socialRaw && typeof socialRaw === "object" && !Array.isArray(socialRaw)) {
    const s = socialRaw as Record<string, unknown>;
    const kind =
      typeof s.kind === "string" && (SOFT_KINDS as string[]).includes(s.kind) ? (s.kind as SoftKind) : "other";
    const social: SocialProposal = { kind };
    const aff = toInt(s.affection);
    const trust = toInt(s.trust);
    const fam = toInt(s.familiarity);
    const minutes = toInt(s.minutes);
    if (aff !== undefined) social.affection = aff;
    if (trust !== undefined) social.trust = trust;
    if (fam !== undefined) social.familiarity = fam;
    if (minutes !== undefined) social.minutes = minutes;
    if (typeof s.contactAdded === "boolean") social.contactAdded = s.contactAdded;
    out.social = social;
  }

  if (!out.social) return undefined;
  return out;
}

/** 从一页文本开头抽取操作标记；没有标记则原样返回 */
export function extractOpsBlock(page: string): { rest: string; ops?: FreeOps; error?: string } {
  const start = page.indexOf(OPS_PREFIX);
  if (start < 0) return { rest: page.trim() };
  const end = page.indexOf(OPS_SUFFIX, start + OPS_PREFIX.length);
  if (end < 0) {
    // 只有开头标记没有闭合：把残留标记剥掉，当作没有操作
    return { rest: page.replace(/\[\[\/?ops\]\]/g, "").trim(), error: "ops 标记未闭合" };
  }
  const jsonText = page.slice(start + OPS_PREFIX.length, end).trim();
  const rest = (page.slice(0, start) + page.slice(end + OPS_SUFFIX.length)).trim();
  try {
    const parsed = JSON.parse(jsonText) as unknown;
    const ops = normalizeOps(parsed);
    if (!ops) return { rest, error: "ops 内容没有可识别的 social" };
    return { rest, ops };
  } catch {
    return { rest, error: "ops 不是合法 JSON" };
  }
}

function splitTextPages(text: string): string[] {
  return text
    .split(/\n{2,}|\n/)
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
}

const SUGGESTION_ROMANCE_RE = /(微信|约会|亲|抱|吻|喜欢你|表白|开房|酒店|暧昧)/;

/** 清洗 AI 的下一步建议：≤3 条、每条 ≤30 字、去重去标签；未成年滤掉恋爱向 */
export function sanitizeSuggestions(raw: unknown, npcAge: number): string[] {
  if (!Array.isArray(raw)) return [];
  const out: string[] = [];
  for (const item of raw) {
    if (typeof item !== "string") continue;
    const s = item.trim().replace(/\s+/g, " ").replace(/<[^>]*>/g, "");
    if (!s || s.length > FREE_TURN_MAX_SUGGESTION_CHARS) continue;
    if (npcAge < 18 && SUGGESTION_ROMANCE_RE.test(s)) continue;
    if (!out.includes(s)) out.push(s);
    if (out.length >= FREE_TURN_MAX_SUGGESTIONS) break;
  }
  return out;
}

/** 校验并解析 AI 自由回合结果（pages + memorySentence + suggestions + 内嵌 ops） */
export function validateFreeTurnResult(raw: unknown, npcAge = 99): FreeTurnValidated {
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
    if (obj.pages.length > FREE_TURN_MAX_PAGES + 1) {
      return { ok: false, error: `pages 超过 ${FREE_TURN_MAX_PAGES} 页` };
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

  // 顶层直接给了 social 也接受（方便自定义 API / 调试）
  let ops: FreeOps | undefined = normalizeOps({ social: obj.social });
  let opsError: string | undefined;

  const pages: string[] = [];
  let total = 0;
  for (let i = 0; i < rawPages.length; i += 1) {
    let page = rawPages[i]!.trim();
    if (!page) continue;
    if (page.includes(OPS_PREFIX)) {
      const ex = extractOpsBlock(page);
      page = ex.rest;
      if (ex.ops && !ops) ops = ex.ops;
      if (ex.error && !ops && !opsError) opsError = ex.error;
    }
    if (!page) continue; // 只有操作标记的页不展示
    if (page.length > FREE_TURN_MAX_PAGE_CHARS) {
      return { ok: false, error: `第 ${pages.length + 1} 页过长（>${FREE_TURN_MAX_PAGE_CHARS} 字）` };
    }
    if (/<script|<iframe|javascript:/i.test(page)) {
      return { ok: false, error: "正文包含不允许的标签" };
    }
    pages.push(page);
    total += page.length;
  }

  if (pages.length > FREE_TURN_MAX_PAGES) return { ok: false, error: `pages 超过 ${FREE_TURN_MAX_PAGES} 页` };
  if (total > FREE_TURN_MAX_TOTAL_CHARS) return { ok: false, error: `正文总字数超过 ${FREE_TURN_MAX_TOTAL_CHARS}` };
  if (pages.length < 1) {
    return { ok: false, error: opsError ?? "没有有效正文页" };
  }

  const out: FreeTurnValidated = { ok: true, pages };
  if (ops) out.ops = ops;
  const suggestions = sanitizeSuggestions(obj.suggestions, npcAge);
  if (suggestions.length > 0) out.suggestions = suggestions;
  if (typeof obj.memorySentence === "string") {
    const s = obj.memorySentence.trim().replace(/\s+/g, " ");
    if (s.length === 0) {
      // 没给，保持模板句
    } else if (s.length > FREE_TURN_MAX_MEMORY_CHARS) {
      out.memoryRejected = "记忆短句过长，已保留模板句";
    } else {
      out.memorySentence = s;
    }
  }
  return out;
}

// ---------------------------------------------------------------------------
// 软互动数值：服务端钳制与未成年边界
// ---------------------------------------------------------------------------

export interface SocialBefore {
  affection: number;
  trust: number;
  familiarity: number;
}

export interface SocialContext {
  npcAge: number;
  before: SocialBefore;
  /** 之前是否已经加过微信/留过联系方式 */
  alreadyContact?: boolean;
}

export interface SocialChange {
  field: "affection" | "trust" | "familiarity";
  before: number;
  proposed: number;
  applied: number;
  next: number;
}

export interface SocialApplied {
  kind: SoftKind;
  effectiveKind: SoftKind;
  minutes: number;
  /** 本次是否新加上了微信 */
  contactAdded: boolean;
  changes: SocialChange[];
  deltas: string[];
  blockedReason?: string;
}

const FIELD_LABEL: Record<SocialChange["field"], string> = {
  affection: "好感",
  trust: "信任",
  familiarity: "熟悉度",
};

const ROMANCE_KINDS: SoftKind[] = ["flirt", "invite", "ask_contact"];

function clampInt(value: number, min: number, max: number): number {
  const n = Math.round(Number.isFinite(value) ? value : 0);
  return Math.max(min, Math.min(max, n));
}

/** 把 AI 的 social 提议变成可落账的数值（钳制上限、拦截未成年恋爱/联系方式类） */
export function sanitizeSocial(raw: SocialProposal, ctx: SocialContext): SocialApplied {
  const minor = ctx.npcAge < 18;
  const kind = raw.kind;
  let effectiveKind: SoftKind = kind;
  let blockedReason: string | undefined;

  let minutes = clampInt(raw.minutes ?? 2, 1, 5);
  let aff = clampInt(raw.affection ?? 0, -3, 3);
  let trust = clampInt(raw.trust ?? 0, -1, 1);
  let fam = clampInt(raw.familiarity ?? (kind === "other" ? 0 : 1), 0, 2);
  let wantContact = raw.contactAdded === true && kind === "ask_contact";

  if (minor) {
    if (ROMANCE_KINDS.includes(kind)) {
      blockedReason = "对方未成年，只接受普通互动";
      effectiveKind = "chat";
    }
    aff = clampInt(aff, 0, 1);
    trust = 0;
    fam = clampInt(fam, 0, 1);
    wantContact = false;
  }
  if (kind === "threaten_soft" && !minor) aff = clampInt(aff, -3, 0);
  if (!minor && effectiveKind !== kind) effectiveKind = kind;
  minutes = clampInt(minutes, 1, 5);

  const changes: SocialChange[] = [];
  const deltas: string[] = [`时间 +${minutes} 分钟`];

  const apply = (field: SocialChange["field"], proposed: number): void => {
    const before = clampInt(ctx.before[field], 0, 100);
    const next = clampInt(before + proposed, 0, 100);
    const applied = next - before;
    changes.push({ field, before, proposed, applied, next });
    if (applied !== 0) {
      deltas.push(`${FIELD_LABEL[field]} ${applied > 0 ? "+" : ""}${applied}（${before} → ${next}）`);
    }
  };
  apply("affection", aff);
  apply("trust", trust);
  apply("familiarity", fam);

  const contactNew = wantContact && !ctx.alreadyContact;
  if (contactNew) deltas.push("已加上微信");

  const out: SocialApplied = {
    kind,
    effectiveKind,
    minutes,
    contactAdded: contactNew,
    changes,
    deltas,
  };
  if (blockedReason) out.blockedReason = blockedReason;
  return out;
}

export const SOFT_KIND_LABEL: Record<SoftKind, string> = {
  chat: "聊了几句",
  comfort: "安慰了对方几句",
  joke: "开了个玩笑",
  flirt: "暧昧地聊了几句",
  invite: "收到了一个邀约",
  ask_contact: "交换了联系方式",
  gift: "收到了玩家的一份心意",
  help: "得到了玩家的帮忙",
  apologize: "接受了玩家的道歉",
  tease: "被玩家打趣了几句",
  threaten_soft: "被玩家说了句狠话",
  other: "和玩家说了几句话",
};

/** 软互动写入记忆胶囊时的 kind（对齐 MemoryRecord） */
export function memoryKindOfSocial(kind: SoftKind): MemoryRecord["kind"] {
  if (kind === "ask_contact") return "contact";
  if (kind === "help" || kind === "gift") return "help";
  if (kind === "threaten_soft") return "threat";
  return "chat";
}

/** AI 离线/超时/失败时的兜底短页（Galgame 分段格式：旁白 + 【她】对白；不再出现“没听明白”） */
export function buildOfflineFreePages(npc: { name: string; gender: "f" | "m" }): string[] {
  const tag = npc.gender === "f" ? "她" : "他";
  return [
    `${npc.name}听完你的话，没有立刻接话，只是抬眼看着你，像是在等你把话说得更明白一些。`,
    `【${tag}】……嗯，然后呢？`,
    `${tag}把耳边的碎发拢到耳后，目光还停在你身上。`,
  ];
}
