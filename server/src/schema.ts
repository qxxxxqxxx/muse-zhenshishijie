/**
 * 临江日常 · 数据表（Drizzle / SQLite，与 drizzle/0001_init.sql 一一对应）
 * 只存「与玩家有关的状态与记录」；5 万居民档案按种子实时生成，不落库。
 */
import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

const nowMs = () => Date.now();

export const saves = sqliteTable("saves", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  slot: integer("slot").notNull(),
  name: text("name").notNull(),
  seed: text("seed").notNull(),
  auto: integer("auto").notNull().default(0),
  adultMode: integer("adult_mode").notNull().default(1),
  createdAt: integer("created_at").notNull().$defaultFn(nowMs),
  updatedAt: integer("updated_at").notNull().$defaultFn(nowMs),
  playMinutes: integer("play_minutes").notNull().default(0),
});

export const players = sqliteTable("players", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  saveId: integer("save_id").notNull(),
  name: text("name").notNull(),
  gender: text("gender").notNull(),
  age: integer("age").notNull().default(22),
  background: text("background").notNull().default(""),
  money: integer("money").notNull().default(1200),
  energy: integer("energy").notNull().default(80),
  satiety: integer("satiety").notNull().default(70),
  mood: integer("mood").notNull().default(60),
  health: integer("health").notNull().default(100),
  knowledge: integer("knowledge").notNull().default(30),
  charm: integer("charm").notNull().default(40),
  physique: integer("physique").notNull().default(50),
  agility: integer("agility").notNull().default(50),
  nerve: integer("nerve").notNull().default(50),
  reputation: integer("reputation").notNull().default(0),
  housingId: text("housing_id"),
  homeSceneId: text("home_scene_id"),
  currentSceneId: text("current_scene_id").notNull().default("scene_oldtown_street"),
  gameMinute: integer("game_minute").notNull().default(0),
  flags: text("flags").notNull().default("{}"),
});

export const npcStates = sqliteTable("npc_states", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  saveId: integer("save_id").notNull(),
  npcId: text("npc_id").notNull(),
  met: integer("met").notNull().default(0),
  affection: integer("affection").notNull().default(0),
  trust: integer("trust").notNull().default(0),
  familiarity: integer("familiarity").notNull().default(0),
  flags: text("flags").notNull().default("{}"),
  knownInfo: text("known_info").notNull().default("[]"),
  lastTalkDay: integer("last_talk_day"),
  talkCountToday: integer("talk_count_today").notNull().default(0),
  updatedAt: integer("updated_at").notNull().$defaultFn(nowMs),
});

export const sceneStates = sqliteTable("scene_states", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  saveId: integer("save_id").notNull(),
  sceneId: text("scene_id").notNull(),
  visited: integer("visited").notNull().default(0),
  unlocked: integer("unlocked").notNull().default(1),
  lastEnteredAt: integer("last_entered_at"),
});

export const assets = sqliteTable("assets", {
  assetId: text("asset_id").primaryKey(),
  source: text("source").notNull().default("relay"),
  blobKey: text("blob_key"),
  previewKey: text("preview_key"),
  thumbKey: text("thumb_key"),
  width: integer("width"),
  height: integer("height"),
  status: text("status").notNull().default("ready"),
  prompt: text("prompt"),
  version: integer("version").notNull().default(1),
  requestId: text("request_id"),
  updatedAt: integer("updated_at").notNull().$defaultFn(nowMs),
});

export const messages = sqliteTable("messages", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  saveId: integer("save_id").notNull(),
  npcId: text("npc_id").notNull(),
  channel: text("channel").notNull().default("face"),
  role: text("role").notNull(),
  text: text("text").notNull(),
  round: integer("round").notNull().default(1),
  effectsJson: text("effects_json").notNull().default("{}"),
  createdAt: integer("created_at").notNull().$defaultFn(nowMs),
});

export const inventory = sqliteTable("inventory", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  saveId: integer("save_id").notNull(),
  itemId: text("item_id").notNull(),
  qty: integer("qty").notNull().default(1),
  metaJson: text("meta_json").notNull().default("{}"),
});

export const playerSchedule = sqliteTable("player_schedule", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  saveId: integer("save_id").notNull(),
  day: integer("day").notNull(),
  startMin: integer("start_min").notNull(),
  endMin: integer("end_min").notNull(),
  kind: text("kind").notNull(),
  title: text("title").notNull(),
  npcId: text("npc_id"),
  sceneId: text("scene_id"),
  status: text("status").notNull().default("planned"),
});

export const vehicles = sqliteTable("vehicles", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  saveId: integer("save_id").notNull(),
  kind: text("kind").notNull(),
  name: text("name").notNull(),
  purchasePrice: integer("purchase_price").notNull().default(0),
  condition: integer("condition").notNull().default(100),
  batteryOrFuel: integer("battery_or_fuel").notNull().default(100),
  loanId: integer("loan_id"),
  insuredUntil: integer("insured_until"),
  createdAt: integer("created_at").notNull().$defaultFn(nowMs),
});

export const loans = sqliteTable("loans", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  saveId: integer("save_id").notNull(),
  kind: text("kind").notNull(),
  principal: integer("principal").notNull(),
  remaining: integer("remaining").notNull(),
  annualRate: integer("annual_rate").notNull().default(6),
  months: integer("months").notNull(),
  monthlyPayment: integer("monthly_payment").notNull(),
  dueDay: integer("due_day").notNull().default(10),
  status: text("status").notNull().default("active"),
});

export const bills = sqliteTable("bills", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  saveId: integer("save_id").notNull(),
  kind: text("kind").notNull(),
  amount: integer("amount").notNull(),
  dueGameDay: integer("due_game_day").notNull(),
  status: text("status").notNull().default("pending"),
  autoPay: integer("auto_pay").notNull().default(1),
  paidAt: integer("paid_at"),
});

export const eventLog = sqliteTable("event_log", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  saveId: integer("save_id").notNull(),
  gameMinute: integer("game_minute").notNull(),
  type: text("type").notNull(),
  text: text("text").notNull(),
  dataJson: text("data_json").notNull().default("{}"),
});

export const notifications = sqliteTable("notifications", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  saveId: integer("save_id").notNull(),
  kind: text("kind").notNull(),
  target: text("target"),
  text: text("text").notNull(),
  read: integer("read").notNull().default(0),
  createdAt: integer("created_at").notNull().$defaultFn(nowMs),
});

export const aiRequests = sqliteTable("ai_requests", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  kind: text("kind").notNull(),
  saveId: integer("save_id"),
  payload: text("payload").notNull(),
  status: text("status").notNull().default("pending"),
  result: text("result"),
  idempotencyKey: text("idempotency_key"),
  error: text("error"),
  createdAt: integer("created_at").notNull().$defaultFn(nowMs),
  claimedAt: integer("claimed_at"),
  doneAt: integer("done_at"),
});

export const aiEffectLedger = sqliteTable("ai_effect_ledger", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  saveId: integer("save_id").notNull(),
  requestId: integer("request_id").notNull(),
  npcId: text("npc_id"),
  field: text("field").notNull(),
  before: integer("before").notNull(),
  proposed: integer("proposed").notNull(),
  applied: integer("applied").notNull(),
  reason: text("reason"),
  createdAt: integer("created_at").notNull().$defaultFn(nowMs),
});

/** 剧情模式会话：进行中的现场（锚点、参与者、现场状态） */
export const storySessions = sqliteTable("story_sessions", {
  id: text("id").primaryKey(),
  saveId: integer("save_id").notNull(),
  npcId: text("npc_id").notNull(),
  districtId: text("district_id").notNull(),
  sceneId: text("scene_id").notNull(),
  anchorId: text("anchor_id").notNull(),
  status: text("status").notNull().default("open"),
  stateJson: text("state_json").notNull(),
  summary: text("summary").notNull().default(""),
  startedMinute: integer("started_minute").notNull(),
  endedMinute: integer("ended_minute"),
  createdAt: integer("created_at").notNull().$defaultFn(nowMs),
  updatedAt: integer("updated_at").notNull().$defaultFn(nowMs),
});

/** 剧情回合一回合一行：玩家原文、解析结果、掷骰、引擎结算、AI 演出页（审计/回放） */
export const storyTurns = sqliteTable("story_turns", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  sessionId: text("session_id").notNull(),
  turnNo: integer("turn_no").notNull(),
  playerText: text("player_text").notNull(),
  parsedJson: text("parsed_json").notNull().default("{}"),
  chance: integer("chance"),
  roll: integer("roll"),
  tier: text("tier"),
  effectsJson: text("effects_json").notNull().default("[]"),
  deltasJson: text("deltas_json").notNull().default("[]"),
  templatePagesJson: text("template_pages_json").notNull().default("[]"),
  aiPagesJson: text("ai_pages_json"),
  pagesSource: text("pages_source").notNull().default("template"),
  minuteBefore: integer("minute_before").notNull(),
  minuteAfter: integer("minute_after").notNull(),
  createdAt: integer("created_at").notNull().$defaultFn(nowMs),
});

/** 记忆胶囊：事实（引擎写）+ 短句（AI 写并经校验，或模板句） */
export const npcMemories = sqliteTable("npc_memories", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  saveId: integer("save_id").notNull(),
  npcId: text("npc_id").notNull(),
  kind: text("kind").notNull(),
  text: text("text").notNull(),
  factsJson: text("facts_json").notNull().default("{}"),
  awareness: text("awareness").notNull().default("full"),
  importance: integer("importance").notNull().default(2),
  day: integer("day").notNull(),
  minute: integer("minute").notNull(),
  sceneId: text("scene_id").notNull(),
  sourceTurnId: integer("source_turn_id"),
  createdAt: integer("created_at").notNull().$defaultFn(nowMs),
});

/** 治安案件卷宗（弱警力世界规则）：没人报警不建卷；小案只登记；仅大案占用侦办名额 */
export const policeCases = sqliteTable("police_cases", {
  id: text("id").primaryKey(),
  saveId: integer("save_id").notNull(),
  districtId: text("district_id").notNull(),
  kind: text("kind").notNull(),
  label: text("label").notNull(),
  severity: integer("severity").notNull(),
  tier: text("tier").notNull(),
  status: text("status").notNull(),
  reported: integer("reported").notNull().default(0),
  reportedBy: text("reported_by"),
  accepted: integer("accepted").notNull().default(0),
  evidence: integer("evidence").notNull().default(0),
  progress: integer("progress").notNull().default(0),
  assignedToday: integer("assigned_today").notNull().default(0),
  crimeJson: text("crime_json").notNull(),
  createdAtMinute: integer("created_at_minute").notNull(),
  lastUpdatedMinute: integer("last_updated_minute").notNull(),
  solvedAtMinute: integer("solved_at_minute"),
  note: text("note").notNull().default(""),
});
