/**
 * 剧情模式（Story Mode）的数据类型。
 * 核心原则：
 *  - AI 只写文本：不修改任何数值、位置或状态；
 *  - 规则引擎（纯代码 + 配置表）校验、掷骰、结算、落账；
 *  - 世界状态落到有限的维度上（位置/时间/金钱/物品/身体/NPC 状态/环境/社会后果）。
 */

export type StatKey = "physique" | "agility" | "charm" | "intellect" | "nerve" | "health";
export type NpcStatKey = "physique" | "agility" | "nerve" | "alertness";

/** Wave46：只保留对话类动词；冲突/抢劫/绑架等硬动作已删除，只走对话文字 */
export type VerbId =
  | "talk"
  | "persuade"
  | "deceive"
  | "give"
  | "use"
  | "help"
  | "wait"
  | "leave";

/** 判定档位：大成功 / 成功 / 部分成功 / 失败 / 大失败 */
export type Tier = "bigSuccess" | "success" | "partial" | "fail" | "bigFail";

export type Lighting = "bright" | "dim" | "dark";

export interface Modifier {
  label: string;
  /** 对成功率（百分点）的加减，例如 +15 表示成功率 +15% */
  delta: number;
}

export interface StoryAnchor {
  id: string;
  name: string;
  /** 文本解析用的别名，如 3栋502客厅：["502","她家","客厅"] */
  aliases?: string[];
  /** 退出剧情时玩家落到的真实地图场景 id */
  sceneId: string;
  /** 同一片可步行到达的区域（小区/街区），用于隐藏、搬运的“别太远”校验 */
  areaId?: string;
  /** 同一栋/同一小区内的父锚点 */
  parentId?: string;
  tags: string[];
  indoor: boolean;
  private: boolean;
  lighting: Lighting;
}

export interface WorldObject {
  id: string;
  name: string;
  /** 解析自由文本时的别名（如 折叠刀：["刀","刀子"]） */
  aliases?: string[];
  type: string;
  tags: string[];
  state: Record<string, string | number | boolean | null>;
  /** 谁随身带着：'player' 或 npcId；没有则看 atAnchorId */
  carriedBy?: string;
  /** 放在哪个锚点（默认落在场景里） */
  atAnchorId?: string;
  ownerNpcId?: string;
}

export interface NpcCondition {
  conscious: boolean;
}

export interface NpcRuntime {
  id: string;
  name: string;
  age: number;
  gender: "f" | "m";
  title: string;
  tags: string[];
  stats: Record<NpcStatKey, number>;
  /** 身上现金（元，档案字段） */
  cash: number;
  loc: string;
  condition: NpcCondition;
  /** 她此刻准备去往的锚点 */
  routeTo: string | null;
  /** 容貌评分（成年女性有效；头像彩光/容貌档位用） */
  appearanceScore?: number;
}

export interface PlayerRuntime {
  name: string;
  money: number;
  loc: string;
  stats: Record<StatKey, number>;
  inventory: string[];
  /** 受伤标记：如 "手臂抓伤" */
  injuries: string[];
}

export interface MemoryRecord {
  npcId: string;
  kind: "contact" | "chat" | "promise" | "help" | "threat" | "other";
  /** 程序模板句或经校验的 AI 短句 */
  text: string;
  /** 程序写入的硬事实 */
  facts: Record<string, unknown>;
  /** 她当时知情程度：full 全程清醒 / partial 醒来发现 / none 全程不知 */
  awareness: "full" | "partial" | "none";
  /** 1–5 重要度 */
  importance: number;
  minute: number;
}

export interface StoryState {
  version: 1;
  seed: string;
  districtId: string;
  /** 绝对分钟（第 1 天 00:00 = 0） */
  minute: number;
  anchors: Record<string, StoryAnchor>;
  objects: Record<string, WorldObject>;
  npcs: Record<string, NpcRuntime>;
  player: PlayerRuntime;
  flags: Record<string, string | number | boolean>;
  /** 本段剧情内已写入的记忆（结束时并入 npc_memories） */
  memories: MemoryRecord[];
}

export interface StoryIntent {
  verb: VerbId;
  targetNpcId?: string;
  targetObjectId?: string;
  toolObjectId?: string;
  destAnchorId?: string;
  /** 玩家原话 */
  raw: string;
}

export interface ParseResult {
  ok: boolean;
  intent?: StoryIntent;
  reason?: string;
  /** 存在多个同名/多个人物可选时给出候选 */
  candidates?: string[];
}

export type Effect =
  | { kind: "stat"; target: "player" | string; stat: StatKey | NpcStatKey; delta: number }
  | { kind: "money"; target: "player" | string; delta: number }
  | { kind: "move_object"; objectId: string; to: "player" | string }
  | { kind: "set_flag"; key: string; value: string | number | boolean }
  | { kind: "time"; minutes: number }
  | { kind: "memory"; memory: MemoryRecord }
  | { kind: "log"; text: string };

/** 剧情会话里待确认的意图（confirmStoryAction 时执行并清空） */
export interface PendingIntent {
  text: string;
  intent: StoryIntent;
  proposedAtMinute: number;
  sourceTurnId?: number;
}

/** story_sessions.state_json 的完整形态：世界状态 + 待确认意图 */
export interface SessionState extends StoryState {
  pending?: PendingIntent;
}

export interface ActionPreview {
  legal: boolean;
  reason?: string;
  chance?: number;
  chanceLabel?: string;
  modifiers?: Modifier[];
  summary?: string;
}

export interface TurnResolution {
  legal: boolean;
  reason?: string;
  intent: StoryIntent;
  chance?: number;
  roll?: number;
  tier?: Tier;
  modifiers?: Modifier[];
  effects: Effect[];
  /** 给 UI 的结算条，例如 "健康 -12" "时间 +6 分钟" */
  deltas: string[];
  /** 离线/兜底用的 1–2 页模板叙述 */
  templatePages: string[];
  /** 引擎结算后的新状态（事务意义上的新状态；原 state 不被修改） */
  state: StoryState;
}

export function chanceLabel(chance: number): string {
  if (chance >= 80) return "十拿九稳";
  if (chance >= 60) return "有戏";
  if (chance >= 40) return "看运气";
  if (chance >= 20) return "有点悬";
  return "基本没戏";
}
