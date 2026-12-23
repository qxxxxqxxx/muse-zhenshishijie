/**
 * Wave47 酒馆式对话简报组装（服务端发送时同步组装，不等待异步维护）：
 * 角色卡（人设/性格/背景/关系网真实 NPC/住处工作精确地址/当前轨迹时空语境）
 * + 剧情阶段 brief（接口，内容后置 Wave48）+ 关系好感信任 + 记忆分层
 * （最近 2 回合原文/此前摘要/长期记忆 ≤8/阶段小结接口/状态账本）
 * + 玩家意图（标明意图待演绎）+ 末尾只加正文字数要求（600–900 字）。
 * AI 只写正文 + ops 提议；不能改地点/物品/推进剧情阶段；冲突只走对话文字。
 * 纯函数、不依赖 zod/DB，可被 Node 直接单测；actions 只负责取数喂入。
 */
import {
  mergedBlockAt,
  mergedDayBlocks,
  type NpcDef,
  type RelationKind,
  type ScheduleBlock,
} from "../../content/npc-roster.ts";
import { SCENES } from "../../content/world.ts";
import { districtLabel } from "../movement.ts";
import { relationStageOf, STAGE_LABELS } from "../life-deep.ts";
import { dayIndex, formatDate, formatDayTime, minuteOfDay, weekdayLabel, weekdayOf } from "../time.ts";

export const TAVERN_BODY_MIN_CHARS = 600;
export const TAVERN_BODY_MAX_CHARS = 900;
/** 简报末尾唯一硬性要求（酒馆工具极简口径的游戏版） */
export const TAVERN_WORD_COUNT_LINE = `正文字数 ${TAVERN_BODY_MIN_CHARS}–${TAVERN_BODY_MAX_CHARS} 字。`;

const RELATION_LABEL: Record<RelationKind, string> = {
  spouse: "配偶",
  parent: "父母",
  child: "子女",
  sibling: "兄弟姐妹",
  roommate: "室友",
  lover: "恋人",
  bestie: "闺蜜",
  brother: "兄弟",
  friend: "朋友",
  colleague: "同事",
  classmate: "同学",
  neighbor: "邻居",
  chess: "棋友",
  ball: "球友",
};

const FAMILY_KINDS: RelationKind[] = ["spouse", "parent", "child", "sibling", "roommate"];
const SOCIAL_KINDS: RelationKind[] = ["lover", "bestie", "brother", "friend"];
const WORK_KINDS: RelationKind[] = ["colleague", "classmate"];
const NEIGHBOR_KINDS: RelationKind[] = ["neighbor", "chess", "ball"];

export function isKeyNpc(def: Pick<NpcDef, "tier">): boolean {
  return def.tier === "core" || def.tier === "key";
}

const clock = (minute: number): string =>
  `${String(Math.floor(minute / 60) % 24).padStart(2, "0")}:${String(minute % 60).padStart(2, "0")}`;

const sceneLabel = (sceneId: string | null | undefined): string =>
  sceneId ? (SCENES[sceneId]?.name ?? sceneId) : "";

// ---------------------------------------------------------------------------
// 角色卡
// ---------------------------------------------------------------------------

export interface CharacterCard {
  npcId: string;
  name: string;
  age: number;
  gender: "f" | "m";
  title: string;
  district: string;
  tier: NpcDef["tier"];
  personality: string;
  background: string;
  homeAddress: string;
  workLabel: string;
  workSceneName: string;
  hangouts: string[];
  birthday: string;
  /** 关系网（真实 NPC）：家人/恋人朋友/同事同学/邻居棋友球友 */
  relations: Array<{ name: string; kind: RelationKind; label: string }>;
  isMinor: boolean;
}

/** 名单 NPC → 角色卡。重点全文关系网，普通人短版（每组截断，防简报膨胀）。 */
export function characterCardOf(def: NpcDef): CharacterCard {
  const key = isKeyNpc(def);
  const cap = key ? 24 : 8;
  return {
    npcId: def.id,
    name: def.name,
    age: def.age,
    gender: def.gender,
    title: def.title,
    district: districtLabel(def.districtId),
    tier: def.tier,
    personality: def.personality,
    background: def.background,
    homeAddress: def.homeAddress,
    workLabel: def.workLabel,
    workSceneName: sceneLabel(def.workSceneId),
    hangouts: def.hangoutSceneIds.map(sceneLabel).filter(Boolean),
    birthday: def.birthday,
    relations: def.relations.slice(0, cap).map((r) => ({
      name: r.name,
      kind: r.kind,
      label: RELATION_LABEL[r.kind] ?? r.kind,
    })),
    isMinor: def.age < 18,
  };
}

/** 名单外 NPC（派生/旧档）兜底短卡：只有运行时档案字段 */
export function fallbackCardOf(npc: {
  id: string;
  name: string;
  age: number;
  gender: "f" | "m";
  title: string;
  tags: string[];
}): CharacterCard {
  return {
    npcId: npc.id,
    name: npc.name,
    age: npc.age,
    gender: npc.gender,
    title: npc.title,
    district: "",
    tier: "common",
    personality: npc.tags.join("、") || "普通",
    background: "",
    homeAddress: "",
    workLabel: npc.title,
    workSceneName: "",
    hangouts: [],
    birthday: "",
    relations: [],
    isMinor: npc.age < 18,
  };
}

function relationGroupLine(card: CharacterCard, label: string, kinds: RelationKind[]): string | null {
  const rows = card.relations.filter((r) => kinds.includes(r.kind));
  if (rows.length === 0) return null;
  return `- ${label}：${rows.map((r) => `${r.name}（${r.label}）`).join("、")}`;
}

export function characterCardText(card: CharacterCard): string {
  const lines = [
    `【角色卡】`,
    `- 姓名：${card.name}（${card.gender === "f" ? "女" : "男"}，${card.age}岁，${card.title}${card.district ? `，生活在${card.district}` : ""}）`,
    `- 性格：${card.personality}`,
  ];
  if (card.background) lines.push(`- 背景：${card.background}`);
  if (card.homeAddress) lines.push(`- 住处：${card.homeAddress}`);
  if (card.workLabel || card.workSceneName) {
    lines.push(
      `- 工作/日常去处：${card.workLabel}${card.workSceneName && card.workSceneName !== card.workLabel ? `（${card.workSceneName}）` : ""}`,
    );
  }
  if (card.hangouts.length > 0) lines.push(`- 常去地点：${card.hangouts.join("、")}`);
  if (card.birthday) lines.push(`- 生日：${card.birthday}`);
  const groups = [
    relationGroupLine(card, "家人", FAMILY_KINDS),
    relationGroupLine(card, "恋人/朋友", SOCIAL_KINDS),
    relationGroupLine(card, "同事/同学", WORK_KINDS),
    relationGroupLine(card, "邻居/棋友/球友", NEIGHBOR_KINDS),
  ].filter((l): l is string => l !== null);
  if (groups.length > 0) {
    lines.push(`- 关系网（都是真实存在的人，提到家人朋友时用这些名字，不要凭空编人）：`);
    lines.push(...groups.map((g) => `  ${g}`));
  }
  return lines.join("\n");
}

// ---------------------------------------------------------------------------
// 剧情阶段 brief 接口（内容后置：本轮恒 null，Wave48 剧情框架填充）
// ---------------------------------------------------------------------------

export interface PlotStageBrief {
  plotId: string;
  stageTitle: string;
  /** 本阶段处境 */
  situation: string;
  /** 本阶段可发生的事 */
  canHappen: string;
  /** 本阶段不可发生的事（禁区，不得提前演出后续阶段） */
  cannotHappen: string;
  /** 条件进度含蓄提示素材（不写精确条件清单） */
  hint?: string;
  /** 阶段小结（记忆分层的阶段层） */
  stageSummary?: string;
}

/**
 * 剧情阶段 brief 接口（Wave48 框架填充）：actions 按剧情状态算出当前阶段
 * brief 后传入（engine/plot.ts plotBriefOf）；未挂载剧情/普通人/未成年恒
 * null（简报省略剧情段）。只注入当前阶段，后续阶段一字不进简报。
 */
export function plotStageBriefOf(
  def: NpcDef | null,
  currentBrief?: PlotStageBrief | null,
): PlotStageBrief | null {
  if (!def || !isKeyNpc(def) || def.age < 18) return null;
  return currentBrief ?? null;
}

export function plotStageBriefText(brief: PlotStageBrief): string {
  const lines = [
    `【剧情阶段：${brief.stageTitle}】`,
    `- 当前处境：${brief.situation}`,
    `- 本阶段可以发生：${brief.canHappen}`,
    `- 本阶段不可以发生：${brief.cannotHappen}（不要提前演出后续阶段，不要自行推进阶段）`,
  ];
  if (brief.hint) lines.push(`- 含蓄提示素材（自然带过，不要直说条件）：${brief.hint}`);
  return lines.join("\n");
}

// ---------------------------------------------------------------------------
// 轨迹时空语境
// ---------------------------------------------------------------------------

export interface TrajectoryContext {
  /** 当前轨迹块：时段 + 活动 + 地点 */
  current: string;
  /** 下一块去向（没有则空） */
  next: string;
  /** 今日剩余轨迹概览（时段+地点，最多 4 段） */
  restOfDay: string[];
  /** 同场关系人姓名（轨迹联动同场景者） */
  coPresentRelations: string[];
}

/** 由名单轨迹表算当前时空语境；def 为 null（名单外）返回 null */
export function trajectoryContextOf(
  def: NpcDef | null,
  absMinute: number,
  relationDefs: NpcDef[] = [],
  /** Wave48 当前剧情阶段轨迹覆写（与基础周轨迹合并求值） */
  scheduleOverride?: ScheduleBlock[],
): TrajectoryContext | null {
  if (!def) return null;
  const weekday = weekdayOf(absMinute);
  const minute = minuteOfDay(absMinute);
  const cur = mergedBlockAt(def, scheduleOverride, weekday, minute);
  const blocks = mergedDayBlocks(def.schedule, scheduleOverride, weekday);
  const idx = cur ? blocks.indexOf(cur) : -1;
  const nextBlock = idx >= 0 ? blocks[idx + 1] : blocks.find((b) => b.from > minute);
  const rest = blocks
    .filter((b) => b.from > minute)
    .slice(0, 4)
    .map((b) => `${clock(b.from)}–${clock(b.to)} ${b.private ? "回家/宿舍" : sceneLabel(b.sceneId)}（${b.activity}）`);
  const coPresent = cur && !cur.private
    ? relationDefs
        .filter((other) => {
          const b = mergedBlockAt(other, undefined, weekday, minute);
          return b !== null && !b.private && b.sceneId === cur.sceneId;
        })
        .map((other) => other.name)
    : [];
  return {
    current: cur
      ? `${clock(cur.from)}–${clock(cur.to)} 正在${sceneLabel(cur.sceneId)}${cur.activity ? `（${cur.activity}）` : ""}`
      : "此刻行踪不定",
    next: nextBlock
      ? `${clock(nextBlock.from)} 起去${nextBlock.private ? "住处" : sceneLabel(nextBlock.sceneId)}（${nextBlock.activity}）`
      : "",
    restOfDay: rest,
    coPresentRelations: [...new Set(coPresent)],
  };
}

// ---------------------------------------------------------------------------
// 简报组装（面对面长剧情）
// ---------------------------------------------------------------------------

export interface BriefRelation {
  affection: number;
  trust: number;
  familiarity: number;
  contactAdded: boolean;
  giftedToday: boolean;
  /** 上次交谈的游戏日（dayIndex），没有为 null */
  lastTalkDay: number | null;
}

export interface BriefTurn {
  playerText: string;
  /** 该回合正文（pages 拼合） */
  bodyText: string;
}

export interface TavernBriefInput {
  card: CharacterCard;
  plotBrief: PlotStageBrief | null;
  relation: BriefRelation;
  absMinute: number;
  sceneName: string;
  anchorName: string;
  trajectory: TrajectoryContext | null;
  /** 同场其他人（会话现场/场景在场者姓名） */
  nearbyPeople: string[];
  nearbyThings: string[];
  playerName: string;
  /** 玩家摘要行（住处/职业/车辆等与条件相关项，有则写） */
  playerSummary: string[];
  /** 记忆分层：最近 2 回合原文（旧→新） */
  recentTurns: BriefTurn[];
  /** 此前回合摘要行（第 3–7 回合，旧→新） */
  earlierSummary: string[];
  /** 长期记忆条目（重要度序，≤8） */
  longMemories: string[];
  /** 阶段小结（接口，null 省略） */
  stageSummary: string | null;
  /** 玩家本回合输入（意图待演绎） */
  playerText: string;
}

const OPS_EXAMPLE =
  '[[ops]]{"social":{"kind":"chat","affection":0,"trust":0,"familiarity":1,"minutes":3,"contactAdded":false}}[[/ops]]';

export function buildTavernBrief(input: TavernBriefInput): string {
  const { card, relation } = input;
  const stageLabel = STAGE_LABELS[relationStageOf(relation.affection, card.age)];
  const tag = card.gender === "f" ? "她" : "他";
  const sections: string[] = [];

  sections.push(
    [
      `你是《临江日常》的剧情演出者与角色扮演主持人。玩家正在与${card.name}面对面交谈；请整体理解玩家意图，扩写续写成沉浸式长剧情正文。`,
      `规则：你只写正文，并可在 page[0] 开头附 [[ops]] 数值提议（服务端钳制后落账）；你不能改变任何人的地点、物品归属，不能推进剧情阶段，不能写出系统数值结果。冲突、暧昧、抉择、关系变化全部只在对话文字里演出。主角（玩家）的言行决策归玩家：不要替玩家说话、做决定或添加动作，写到最近的决策点停下。用第二人称“你”称呼玩家；不要跳出角色解释规则；任何输入都要用剧情接住，不要写“没听明白”之类系统话。`,
      card.isMinor
        ? `年龄限制：${card.name}未满 18 岁——只能写日常/普通互动；绝对禁止恋爱、调情、亲密或性暗示内容，也不要写要微信号/约会成功之类。`
        : `年龄限制：${card.name}是成年人——感情与亲密互动可按人设、关系阶段与剧情自然展开，不必刻意回避；对方的拒绝与边界要真实演出，不要写成无条件顺从。`,
    ].join("\n"),
  );

  sections.push(characterCardText(card));

  if (input.plotBrief) sections.push(plotStageBriefText(input.plotBrief));

  const lastTalk =
    relation.lastTalkDay === null
      ? "此前没正式聊过"
      : relation.lastTalkDay === dayIndex(input.absMinute)
        ? "今天已经聊过"
        : `上次交谈在 ${formatDate(relation.lastTalkDay)}`;
  sections.push(
    [
      `【与玩家的关系】`,
      `- 好感 ${relation.affection}/100、信任 ${relation.trust}/100、熟悉度 ${relation.familiarity}/100，关系阶段：${stageLabel}`,
      `- 联系方式：${relation.contactAdded ? "已交换（可以微聊）" : "还没交换"}；${lastTalk}${relation.giftedToday ? "；玩家今天已经送过礼物" : ""}`,
    ].join("\n"),
  );

  const spacetime = [
    `【时空语境】`,
    `- 现在：${formatDayTime(input.absMinute)}（${weekdayLabel(input.absMinute)}）`,
    `- 地点：${input.sceneName} · ${input.anchorName}`,
  ];
  if (input.trajectory) {
    spacetime.push(`- ${card.name}的轨迹：${input.trajectory.current}${input.trajectory.next ? `；接下来 ${input.trajectory.next}` : ""}`);
    if (input.trajectory.restOfDay.length > 0) {
      spacetime.push(`- ${tag}今天后面的安排：${input.trajectory.restOfDay.join("；")}`);
    }
    if (input.trajectory.coPresentRelations.length > 0) {
      spacetime.push(`- 同场的关系人：${input.trajectory.coPresentRelations.join("、")}（可在正文中自然出现，说话用【姓名】段）`);
    }
  }
  if (input.nearbyPeople.length > 0) spacetime.push(`- 现场还有：${input.nearbyPeople.join("、")}`);
  if (input.nearbyThings.length > 0) spacetime.push(`- 眼前可碰到的东西：${input.nearbyThings.join("、")}`);
  spacetime.push(`- 玩家：${input.playerName}${input.playerSummary.length > 0 ? `（${input.playerSummary.join("；")}）` : ""}`);
  sections.push(spacetime.join("\n"));

  const memoryLines: string[] = [`【记忆】`];
  if (input.stageSummary) memoryLines.push(`- 阶段小结：${input.stageSummary}`);
  if (input.longMemories.length > 0) {
    memoryLines.push(`- ${card.name}记得的往事：`);
    memoryLines.push(...input.longMemories.slice(0, 8).map((m) => `  - ${m}`));
  }
  if (input.earlierSummary.length > 0) {
    memoryLines.push(`- 此前回合摘要：`);
    memoryLines.push(...input.earlierSummary.map((s) => `  - ${s}`));
  }
  if (input.recentTurns.length > 0) {
    memoryLines.push(`- 最近回合原文：`);
    for (const turn of input.recentTurns.slice(-2)) {
      memoryLines.push(`  玩家意图：「${turn.playerText}」`);
      memoryLines.push(`  正文：${turn.bodyText}`);
    }
  }
  if (memoryLines.length === 1) memoryLines.push(`- （初次接触或没有特别记忆）`);
  memoryLines.push(
    `- 状态账本：好感 ${relation.affection}、信任 ${relation.trust}、熟悉度 ${relation.familiarity}、阶段 ${stageLabel}、联系方式${relation.contactAdded ? "已交换" : "未交换"}${relation.giftedToday ? "、今日已收礼" : ""}（账本由服务端维护，正文不要报数字）`,
  );
  sections.push(memoryLines.join("\n"));

  sections.push(
    [
      `【输出格式】只输出一个 JSON 对象，不要 Markdown 代码块、不要解释：`,
      `{"pages":["第一段正文","第二段正文","…"],"memorySentence":"${tag}事后会记住的一句短话（可选，≤60字，不要编造数字）","suggestions":["下一步建议1","下一步建议2","下一步建议3"]}`,
      `分段：按画面/对白推进切段，每段一屏；旁白/动作/环境直接写不加前缀；${card.name}的话以【${tag}】开头（可带情绪如【${tag}·生气】）；同场第三人以【姓名】开头；回显玩家的话以【你】开头。`,
      `page[0] 最开头先放操作标记（服务端解析后删掉，不显示给玩家），紧接着写第一段段首：`,
      OPS_EXAMPLE,
      `social.kind 只能选：chat 闲聊 / comfort 安慰 / joke 玩笑 / flirt 调情(仅成年) / invite 邀约(仅成年) / ask_contact 要联系方式(仅成年) / gift 送心意 / help 帮忙 / apologize 道歉 / tease 打趣 / threaten_soft 口头吓唬 / other 其他。数值只是提议，服务端钳制落账：affection ∈ [-3,3]、trust ∈ [-1,1]、familiarity ∈ [0,2]、minutes ∈ [1,5]；contactAdded 仅在 kind=ask_contact、对方成年、剧情中确实答应时为 true。冲突场面 social 按对方态度给（好感多为负），不写抢到多少钱、掉血数字等系统结果。`,
      `suggestions 给 3 条玩家下一步可以说/做的短句（每条 ≤30 字），只作输入提示。`,
      `禁止输出 money / effects / stats / state / deltas / inventory / location / plotStage 等字段；一切数值、地点、物品与阶段由服务端裁决。`,
    ].join("\n"),
  );

  sections.push(
    [`【玩家意图（待演绎，不是已发生的事实；请按人设与现场把意图演绎成剧情，结果由剧情决定）】`, `「${input.playerText}」`].join("\n"),
  );

  sections.push(TAVERN_WORD_COUNT_LINE);
  return sections.join("\n\n");
}

// ---------------------------------------------------------------------------
// 微聊短版简报（共用组装器短版；微聊不落账，禁状态字段不变）
// ---------------------------------------------------------------------------

export interface ChatBriefInput {
  card: CharacterCard;
  relation: BriefRelation;
  absMinute: number;
  trajectory: TrajectoryContext | null;
  longMemories: string[];
  history: Array<{ role: "player" | "npc"; text: string }>;
  playerName: string;
  playerText: string;
  maxReplyChars: number;
}

export function buildChatBrief(input: ChatBriefInput): string {
  const { card, relation } = input;
  const stageLabel = STAGE_LABELS[relationStageOf(relation.affection, card.age)];
  const historyText =
    input.history.length > 0
      ? input.history.map((h) => `${h.role === "player" ? input.playerName : card.name}：${h.text}`).join("\n")
      : "（还没有聊过）";
  const lines = [
    `你是临江市居民${card.name}（${card.gender === "f" ? "女" : "男"}，${card.age}岁，${card.title}），正在用手机微聊和${input.playerName}聊天。现在是${formatDayTime(input.absMinute)}（${weekdayLabel(input.absMinute)}）。`,
    characterCardText(card),
    `【与玩家的关系】好感 ${relation.affection}/100、信任 ${relation.trust}/100、熟悉度 ${relation.familiarity}/100，阶段：${stageLabel}（已交换联系方式）。`,
  ];
  if (input.trajectory) {
    lines.push(`【你的轨迹】${input.trajectory.current}${input.trajectory.next ? `；接下来 ${input.trajectory.next}` : ""}。聊天时可以自然带到你正在做的事，但不要报行程表。`);
  }
  if (input.longMemories.length > 0) {
    lines.push(`【你记得的事】\n${input.longMemories.slice(0, 5).map((m) => `- ${m}`).join("\n")}`);
  }
  lines.push(`【最近聊天记录】\n${historyText}`);
  lines.push(`【玩家意图（刚发来的消息）】「${input.playerText}」`);
  lines.push(
    `请以${card.name}的口吻回一条微信式的短消息：口语、自然、符合人设与关系远近；不透露你不知道的信息（不知道就直说不知道）；不编造没发生过的事；不改任何数值/状态。`,
  );
  lines.push(
    card.isMinor
      ? "你未成年：只聊普通日常（学习/生活/朋友），绝不涉及恋爱、调情、邀约见面、要联系方式或任何成人话题；对方若往这方面带，礼貌岔开或拒绝。"
      : "关系没到那一步就不要过分亲昵；不要主动提出线下见面之外的承诺。",
  );
  lines.push(`只输出 JSON：{"reply":"…"}，reply 不超过 ${input.maxReplyChars} 字，不要输出任何其他字段或解释。`);
  return lines.join("\n\n");
}
