/**
 * 本地意图解析器（不依赖 AI）：
 * 把玩家自由输入归一到「动词 + 对象 + 工具 + 目标锚点」。
 * 解析不出来时返回 ok:false，由界面给建议行动，或再由 AI 解析（AI 结果同样经确认卡/规则引擎）。
 */
import type { ParseResult, StoryAnchor, StoryIntent, StoryState, VerbId, WorldObject } from "./types.ts";

interface VerbRule {
  verb: VerbId;
  keywords: string[];
}

/** 按关键词匹配；同一位置命中时靠前的规则优先 */
const VERB_RULES: VerbRule[] = [
  { verb: "leave", keywords: ["退出剧情", "退出", "不玩了", "结束剧情", "走了", "离开"] },
  { verb: "hide", keywords: ["藏起来", "塞进", "塞到", "丢进", "丢到", "扔进", "扔到", "藏到", "藏进", "塞入"] },
  { verb: "follow", keywords: ["跟踪", "尾随", "跟去", "跟着", "跟上", "跟她走", "跟他走"] },
  { verb: "threaten", keywords: ["威胁", "恐吓", "吓唬", "亮出刀", "掏出刀", "拔出刀", "拿出刀", "拿刀", "逼她", "逼他"] },
  { verb: "strike", keywords: ["打晕", "打倒", "揍", "砸", "踹", "扇", "推倒", "挥拳", "打她", "打他", "掐"] },
  { verb: "restrain", keywords: ["绑住", "绑起来", "捆住", "捆起来", "按住", "捂住", "勒住", "制服", "绑了", "捆了"] },
  { verb: "search", keywords: ["搜身", "搜她", "搜他", "翻找", "翻抽屉", "翻一翻", "搜", "翻"] },
  { verb: "take", keywords: ["抢钱", "抢走", "抢她", "抢他", "抢", "夺", "拿走", "摸走", "偷走", "偷", "把钱拿出来", "钱包拿出来", "掏钱包"] },
  { verb: "move", keywords: ["搬走", "搬到", "拖到", "拖走", "拖进", "拖去", "扛走", "扛到", "抬到", "带走", "抱到"] },
  { verb: "give", keywords: ["递给", "送给", "交给", "塞给", "递给", "给"] },
  { verb: "wait", keywords: ["等一会", "等一下", "等着", "等等", "原地等", "守着", "观察一会", "等"] },
  { verb: "persuade", keywords: ["劝", "说服", "求她", "求他", "拜托"] },
  { verb: "deceive", keywords: ["骗", "谎称", "假装", "冒充"] },
  { verb: "help", keywords: ["帮忙", "帮她", "帮他", "扶", "搭把手"] },
  { verb: "talk", keywords: ["聊", "说话", "问", "告诉", "打招呼", "安慰", "说点"] },
];

const NPC_REQUIRED: VerbId[] = [
  "threaten",
  "take",
  "strike",
  "restrain",
  "search",
  "follow",
  "hide",
  "move",
  "give",
  "talk",
  "persuade",
  "deceive",
  "help",
];

function presentNpcs(state: StoryState) {
  return Object.values(state.npcs).filter((n) => n.loc === state.player.loc && !n.condition.hidden);
}

function matchVerb(text: string): { verb: VerbId; index: number } | null {
  let best: { verb: VerbId; index: number; len: number } | null = null;
  for (const rule of VERB_RULES) {
    for (const kw of rule.keywords) {
      const idx = text.indexOf(kw);
      if (idx < 0) continue;
      if (!best || idx < best.index || (idx === best.index && kw.length > best.len)) {
        best = { verb: rule.verb, index: idx, len: kw.length };
      }
    }
  }
  return best ? { verb: best.verb, index: best.index } : null;
}

function matchNpc(text: string, state: StoryState): { npcId?: string; error?: string; candidates?: string[] } {
  const npcs = presentNpcs(state);
  if (npcs.length === 0) return { error: "这里没有其他人。" };
  // 先按姓名匹配（长名优先）
  const byName = npcs.filter((n) => text.includes(n.name)).sort((a, b) => b.name.length - a.name.length)[0];
  if (byName) return { npcId: byName.id };
  const byTitle = npcs.filter((n) => n.title && text.includes(n.title));
  if (byTitle.length === 1) return { npcId: byTitle[0]!.id };
  // 代词/泛称
  if (/[她他]|对方|这个女人|那个女的|男人|女孩|女生|男生|这人|那个人/.test(text)) {
    if (npcs.length === 1) return { npcId: npcs[0]!.id };
    return { error: "这里不止一个人，你要对谁动手？", candidates: npcs.map((n) => n.id) };
  }
  if (npcs.length === 1) return { npcId: npcs[0]!.id };
  return { error: "没听清你说的是谁。", candidates: npcs.map((n) => n.id) };
}

function objectKeywords(obj: WorldObject): string[] {
  const tokens = new Set<string>();
  tokens.add(obj.name);
  for (const a of obj.aliases ?? []) tokens.add(a);
  for (const t of obj.tags) if (t.length >= 2) tokens.add(t);
  return [...tokens].filter((t) => t.length >= 1);
}

function matchInventoryObject(text: string, state: StoryState): WorldObject | undefined {
  const ids = state.player.inventory;
  const objs = ids.map((id) => state.objects[id]).filter((o): o is WorldObject => Boolean(o));
  // 关键词越长越优先，避免「刀」误配其他
  let best: { obj: WorldObject; len: number } | null = null;
  for (const o of objs) {
    for (const kw of objectKeywords(o)) {
      if (kw.length < 1 || !text.includes(kw)) continue;
      if (!best || kw.length > best.len) best = { obj: o, len: kw.length };
    }
  }
  return best?.obj;
}

function matchContainerAtAnchor(text: string, state: StoryState): WorldObject | undefined {
  const here = state.player.loc;
  const objs = Object.values(state.objects).filter((o) => o.atAnchorId === here && !o.carriedBy);
  let best: { obj: WorldObject; len: number } | null = null;
  for (const o of objs) {
    for (const kw of objectKeywords(o)) {
      if (!text.includes(kw)) continue;
      if (!best || kw.length > best.len) best = { obj: o, len: kw.length };
    }
  }
  return best?.obj;
}

function anchorTokens(anchor: StoryAnchor): string[] {
  const tokens = new Set<string>();
  tokens.add(anchor.name);
  for (const a of anchor.aliases ?? []) tokens.add(a);
  for (const a of anchor.name.split(/[（）()·\s]/)) if (a.length >= 2) tokens.add(a);
  for (const t of anchor.tags) if (t.length >= 2) tokens.add(t);
  return [...tokens];
}

function areaOf(anchor: StoryAnchor): string {
  return anchor.areaId ?? anchor.sceneId;
}

function matchDestAnchor(text: string, state: StoryState, current: StoryAnchor): StoryAnchor | undefined {
  let best: { anchor: StoryAnchor; len: number } | null = null;
  for (const a of Object.values(state.anchors)) {
    if (areaOf(a) !== areaOf(current)) continue;
    for (const kw of anchorTokens(a)) {
      if (!text.includes(kw)) continue;
      if (!best || kw.length > best.len) best = { anchor: a, len: kw.length };
    }
  }
  return best?.anchor;
}

/** 把玩家一句话拆成可能的多段动作（如「跟去她家，抢钱打晕丢垃圾桶」） */
export function splitActionClauses(text: string): string[] {
  return text
    .split(/[，,。；;]|然后|接着|随后|之后/u)
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
}

export function parseIntent(text: string, state: StoryState): ParseResult {
  const t = text.trim();
  if (!t) return { ok: false, reason: "你想做什么？" };
  const verbHit = matchVerb(t);
  if (!verbHit) {
    return {
      ok: false,
      reason: "没听明白这个动作。可以换个说法，或者点下面的建议行动。",
    };
  }
  const verb = verbHit.verb;
  const currentAnchor = state.anchors[state.player.loc];
  if (!currentAnchor) return { ok: false, reason: "你不知道自己现在在哪。" };

  const intent: StoryIntent = { verb, raw: t };

  // 工具（随身携带的武器等）
  const tool = matchInventoryObject(t, state);
  if (tool) intent.toolObjectId = tool.id;

  if (verb === "wait" || verb === "leave") return { ok: true, intent };

  if (verb === "search") {
    // 「搜身/口袋」→ 搜人；否则若命中容器 → 翻容器
    const mentionsPerson = /搜身|搜她|搜他|搜一搜她|搜一搜他|搜口袋|口袋|身上/.test(t);
    const container = matchContainerAtAnchor(t, state);
    if (!mentionsPerson && container) {
      intent.targetObjectId = container.id;
      return { ok: true, intent };
    }
    const npcPick = matchNpc(t, state);
    if (!npcPick.npcId) return { ok: false, reason: npcPick.error, candidates: npcPick.candidates };
    intent.targetNpcId = npcPick.npcId;
    return { ok: true, intent };
  }

  if (verb === "give") {
    const obj = matchInventoryObject(t, state);
    if (obj) intent.targetObjectId = obj.id;
    const npcPick = matchNpc(t, state);
    if (!npcPick.npcId) return { ok: false, reason: npcPick.error, candidates: npcPick.candidates };
    intent.targetNpcId = npcPick.npcId;
    if (!intent.targetObjectId) return { ok: false, reason: "你要给她什么？你身上没找到对应的东西。" };
    return { ok: true, intent };
  }

  const needsNpc = NPC_REQUIRED.includes(verb);
  if (needsNpc) {
    const npcPick = matchNpc(t, state);
    if (!npcPick.npcId) return { ok: false, reason: npcPick.error, candidates: npcPick.candidates };
    intent.targetNpcId = npcPick.npcId;
  }

  if (verb === "hide" || verb === "move") {
    const dest = matchDestAnchor(t, state, currentAnchor);
    if (dest) intent.destAnchorId = dest.id;
  }

  return { ok: true, intent };
}
