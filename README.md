# 临江日常（muse-zhenshishijie）

模拟真实世界竖版文字互动游戏 · Muse 空间（TypeScript web artifact）。
GitHub 仓库：`https://github.com/qxxxxqxxx/muse-zhenshishijie`（分支 `main`）。**给 Muse 的同步/构建/发布步骤见 [`MUSE-BUILD.md`](./MUSE-BUILD.md)**。

当前状态：**阶段 1 纵切已打通**（开档 → 场景「附近的人」按真实在场/容量/日程模型显示 → 开始剧情 → 行动确认 → 规则结算 → AI 演出队列/超时兜底 → 退出落回真实地图场景）；
规则引擎与在场系统只依赖纯代码，AI 离线/失败时全程用模板页可玩。

## 跑起来

> 本机（开发机）没有 bun；以下测试用 Node 22 的类型剥离直接跑。构建/联调在 Muse 环境用 bun，步骤见上级目录 `MUSE-接入与构建说明.md`。

```bash
# 单元测试（26 项：12 项引擎/治安 + 7 项世界构建器/居民档案/AI 演出校验 + 7 项在场/容量/日程）
node --experimental-strip-types --test server/test/story.test.ts server/test/world.test.ts server/test/presence.test.ts

# 仅引擎+内容配置的严格类型检查（需要 tsc 5.6+）
tsc -p tsconfig.engine.json

# Muse 环境（有 bun 时）
bun install
bun run typecheck
bun run build
```

## 已完成

- `server/src/engine/rng.ts`、`time.ts`：确定性随机（FNV-1a + Mulberry32）、分钟级时间工具。
- `server/src/content/`：
  - `world.ts` — 最小世界配置：13 个场景、20 个剧情锚点（老城·站前/幸福里小区/大学城）、街道可达关系、场景物件（抽屉/垃圾桶/冷柜/门等）。
  - `items.ts` — 背包物品目录（折叠刀/伞/奶茶/手机/笔记本…），进剧情时映射为带标签的 `WorldObject`。
  - `presence.ts` — 场景容量表（§6.1：便利店 ≤15、食堂 ≤120、商业街 ≤120、校门 ≤50、小区门口 ≤12、教室/住宅 fixedOnly 等）；固定人员与名单（店员/保安/宿管/保洁/老师/住户/住宿生；42 人班级 + 任课教师）；片区配额（老城 9,000 / 大学城 7,500）；抽象场所 → 场景映射。
  - `schedules.ts` — 15 类作息模板（大学生/校园服务/教师/安保/骑手/通勤/中小学生/走读大学生/店员店主/厂工/退休/主妇/自由职业/通用/林晓雨），时间块加权抽签。
- `server/src/engine/npc/profile.ts` — 居民轻档案确定性生成（单 `Rng(mix32(seed, npcId))` 顺序取数；18–29 岁占 45%、女 55%、成年女性容貌分布；大学城学生约八成；手写人物林晓雨/苏晚晴与固定岗位/班级/寝室角色 id 优先命中；`AGE_BAND_IDS`/`ageBandIndex` 供头像模板用）。
- `server/src/engine/npc/presence.ts` — 真实在场系统：片区轻档案索引（LRU；老城 9,001 / 大学城 7,546 条，首次约 50–66ms）、场景候选倒排、`getScenePresence(seed, sceneId, absMinute)` = 固定名单必在场 + 容量访客按 `mix32(seed,"pick",sceneId,day,30分钟块,npcId)` 排序取前 N、溢出不显示、按（seed, 场景, 分钟）缓存；`computeSceneCapacity` / `capacityRuleOf` / `scheduledSceneOf`。
- `server/src/engine/story/`：
  - `types.ts` — 锚点/物件/NPC/玩家/意图/效果/记忆/犯罪草稿/会话待确认意图。
  - `cards.ts` — 16 个通用动词的规则卡（五档结果、标签化判定）。
  - `parser.ts` — 本地自由文本解析（动词/目标/工具/锚点）。
  - `engine.ts` — `previewAction`（合法性+成功率+修正项）、`resolveAction`（掷骰+结算+结算条+模板页）、`exitStory`（落回最近真实地图场景）。
  - `world.ts` — 由真实锚点/物件/居民档案构建 `StoryState`（含同街区可达锚点、背包映射、目标去向）。
  - `aiTurn.ts` — AI 演出 payload 组装、输出说明、结果校验（页数/字数/禁止状态字段/标签）+ 通用 narration 校验。
  - `memory.ts` — 记忆胶囊校验（数字/知情边界/事实矛盾 → 回退模板句）。
  - `police.ts` — 临江市治安规则（7 片区警力、严重度四档、报案/受案/侦办/悬案、抽样自检）。
  - `demo.ts` — 单元测试用的固定现场。
- `server/src/actions.ts` — Drizzle + zod 的完整接口面（见下）。
- `client/src/api.ts` / `client/src/App.tsx` — 手机竖屏前端接上 actions：选档/开档 → 场景「附近的人」→ 剧情模式（提议 → 行动确认卡 → 演出分页 → 结算条 → 轮询 AI → 退出落点）。
- `server/src/schema.ts` + `drizzle/0001_init.sql` + `drizzle/meta/_journal.json`：19 张表（`story_sessions` / `story_turns` / `npc_memories` / `police_cases` / `ai_requests` 等）。

## actions 清单（server/src/actions.ts）

| 分类 | action | 说明 |
|---|---|---|
| 存档 | `createSave` | 新建存档+主角（第 1 天 08:00，起点老城·站前商业街） |
| 存档 | `listSaves` | 存档列表与概况 |
| 存档 | `getGameState` | 主角数值/位置/时间/伤势 + 治安案件计数 |
| 场景 | `getScenePeople` | 「附近的人」：按真实在场/容量/日程模型返回此刻该场景可见的人（固定名单 + 容量访客）；同一分钟可复现、逐日逐时段浮动；带 `capacity / candidateCount / fixedCount / overflow / role / pinned / avatarId / met / affection / familiarity` |
| 剧情 | `startStory` | 由真实锚点/物件/档案构造现场并创建或复用会话（同存档同 NPC 只保留一段进行中剧情） |
| 剧情 | `proposeStoryAction` | 本地解析 → 合法性 + 成功率预览（行动确认卡），不消耗时间不落账 |
| 剧情 | `confirmStoryAction` | 掷骰 → 规则结算 → 写回合/记忆事实/治安卷宗/玩家与 NPC 状态 → 入队 AI 演出请求 |
| 剧情 | `getStoryTurn` | 轮询：`pending`（先看模板页）/ `ai`（AI 版已替换）/ `template`（离线、失败或 120 秒超时） |
| 剧情 | `exitStory` | 退出并落回当前锚点最近真实场景；幂等 |
| 剧情 | `getStoryLog` | 回看一段剧情的全部回合 |
| 记忆 | `getNpcMemories` | 读取 NPC 记忆胶囊（程序事实 + 经校验短句） |
| AI 队列 | `getPendingAiRequests` | 供 Muse 钩子每 5 秒轮询认领（pending 或租约过期 claimed），返回完整 payload 与说明 |
| AI 队列 | `submitAiResult` | 供 Muse 写回：校验幂等键、重复提交拒绝、结构/事实校验；不通过标 failed 并保留模板页 |
| 治安 | `settlePoliceDay` | 每日治安推进（片区名额、专案组、悬案、破案通知） |

## ai_requests 接口说明

- 表：`ai_requests`（`id`、`kind` dialogue/narration/image、`save_id`、`payload`、`status` pending/claimed/done/failed、`result`、`idempotency_key`、`error`、`created_at`、`claimed_at`、`done_at`）。
- 本阶段只用 `kind="narration"` + `payload.purpose="story_turn"`：
  - payload 包含：NPC 摘要、现场/时间、玩家行动与判定（档位/成功率/掷骰）、**系统结算 deltas（事实，不可改）**、模板页、最近记忆摘要、硬约束（页数/字数/记忆句字数/`stateMutable:false`）与 `instructions`。
  - 期望返回 JSON：`{"pages":["…"],"memorySentence":"…"}`；出现 `effects/money/stats/state` 等状态字段、超页数/字数、非法 JSON 一律拒绝。
  - `submitAiResult` 通过后：更新 `story_turns.ai_pages_json` + `pages_source="ai"`；`memorySentence` 再经 `validateMemorySentence`（数字/知情边界/矛盾）通过才替换记忆表里的模板句。
  - 超时（120 秒）或失败：`getStoryTurn` 返回 `template`（页面始终有模板页可看），不阻塞继续行动。
- 轮询节奏：页面每 1.5 秒查 `getStoryTurn`；Muse 钩子每 5 秒查 `getPendingAiRequests`（租约 300 秒，过期可回收）。

## 尚未完成（下一步）

- 场景切换/移动与交通（步行/公交/网约车/电动车/汽车；隐藏等车，只显示总耗时与花费；按分钟结算）。
- 大地图/片区地图控件、手机 9 个 App 框架、模板与 162 张头像接入 `assets` + IndexedDB 缓存。
- 月租/水电/话费/车贷账单简版；每日治安 tick 接跨天流程（受害者醒来/被发现/报案/通缉事件链）。
- Muse 空间环境内 `bun install` + 构建/发布联调（见 `../MUSE-接入与构建说明.md`）。
- 隐藏奇遇与角色卡：仍在后续计划外（先前要求暂缓）。

## 目录

```
muse-zhenshishijie/
├─ client/            # React 19 + Tailwind 4（Muse SDK 构建）：api.ts + App.tsx
├─ server/src/        # actions.ts / schema.ts / content/（世界/物品/在场配置/作息）/ engine/（story 剧情、npc 档案与在场）
├─ server/test/       # 引擎、世界构建器与在场系统测试（node:test）
├─ drizzle/           # SQL 迁移与 journal
├─ tsconfig.engine.json
├─ package.json · space.json · bunfig.toml · tsconfig.base.json
└─ AGENTS.md
```

参考设计：`../剧情引擎设计.md`、`../开发大纲.md`（v1.3）、`../任务台账.md`。
