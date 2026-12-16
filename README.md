# 临江日常（muse-zhenshishijie）

模拟真实世界竖版文字互动游戏 · Muse 空间（TypeScript web artifact）。
GitHub 仓库：`https://github.com/qxxxxqxxx/muse-zhenshishijie`（分支 `main`）。**给 Muse 的同步/构建/发布步骤见 [`MUSE-BUILD.md`](./MUSE-BUILD.md)**。

当前状态：**阶段 1 纵切 + AI 主笔自由扮演（Galgame 对话舞台）已接通**：
开档 → 场景「附近的人」（真实在场/容量/日程）→ 点人进入剧情舞台 → 玩家随便输入一段文字 → **AI 整体理解并扩写续写成剧本，切成多段（`pages`）** → 舞台像 Galgame 一样：逐字浮现、点击推进下一段、旁白/【她】对白/【你】分开显示、旁白侧立绘（头像位）高亮/变暗；
软互动由 AI 演出并提议轻量数值（服务端钳制落账）；硬动作（抢/打/翻找/跟随/藏匿/递物/用物等）照旧由规则引擎确认卡 + 掷骰结算，AI 只写结果剧情。
页面刷新会自动恢复当前存档与剧情；设置里可接入自有 OpenAI 兼容 API（密钥只存本机，失败自动交回 Muse 队列）。AI 离线/失败时用 Galgame 离线分段兜底，不再出现“没听明白”。
界面为**淡色半透明玻璃风**（浅色卡片叠在全屏场景底图上，露出后面的场景，并按时段叠加清晨/白天/黄昏/夜晚/深夜色调）；人物头像改为 **9:16 竖版长方形卡**，原“星标”改为头像**淡彩光环绕**（18–30 岁女性：容貌 70–79 绿光、80–89 蓝光、90+ 金光；超过 30 岁不再标记）；场景页「去哪儿」快捷列表显示最近 36 个目的地（全量 439 个经片区地图热点进入）；七片区 440 场景全部开放、居民配额合计 50,000。

## 跑起来

> 本机（开发机）没有 bun；以下测试用 Node 22 的类型剥离直接跑。构建/联调在 Muse 环境用 bun，步骤见上级目录 `MUSE-接入与构建说明.md`。

```bash
# 单元测试（79 项：12 项引擎/治安 + 7 项世界构建器/居民档案/AI 演出校验 + 8 项在场/容量/日程/彩光 + 7 项自由扮演规则 + 2 项步行移动 + 9 项生活底盘/账单 + 7 项交通/车辆/贷款 + 3 项地图配置 + 6 项资产/生图校验 + 6 项微聊/后续链 + 7 项世界扩容 + 5 项设置/删档/导出/平衡）
node --experimental-strip-types --test server/test/story.test.ts server/test/world.test.ts server/test/presence.test.ts server/test/freeform.test.ts server/test/travel.test.ts server/test/life.test.ts server/test/transport.test.ts server/test/map.test.ts server/test/assets.test.ts server/test/chat.test.ts server/test/world-expand.test.ts server/test/settings.test.ts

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
  - `world.ts` — 世界配置：440 个场景（老城 40 / 大学城 20 / 市中心 100 / 滨江新区 90 / 安平县城 70 / 临江镇 65 / 柳溪村 55；含玩家出租屋「站前·合租小屋」`scene_oldtown_rental`，fixedOnly 0 人）、645 个剧情锚点、街道可达关系、场景物件。原 14 场景 id/坐标/行为不变；426 个生成场景来自 `world-expand.generated.ts`（`server/scripts/generate-world-expand.ts` 确定性生成，可复现）。
  - `items.ts` — 背包物品目录（折叠刀/伞/奶茶/手机/笔记本…），进剧情时映射为带标签的 `WorldObject`。
  - `presence.ts` — 场景容量表（§6.1：便利店 ≤15、食堂 ≤120、商业街 ≤120、校门 ≤50、小区门口 ≤12、教室/住宅 fixedOnly，及医院/商场/学校/工厂/乡村等生成类型）；固定人员与名单（店员/医生/教师/保安/宿管/住户/住宿生/班级名单）；片区配额（市中心 10,000 / 老城 9,000 / 大学城 7,500 / 滨江 8,500 / 安平 6,000 / 临江镇 5,000 / 柳溪村 4,000，合计 50,000）；抽象场所 → 场景映射与居民候选池（住处/工作/常去地）。
  - `schedules.ts` — 18 类作息模板（原 15 类 + 办公职员/白班职工/在校学生），时间块加权抽签；新片区居民按身份分配具体工作/学校/住处场景。
- `server/src/engine/npc/profile.ts` — 居民轻档案确定性生成（单 `Rng(mix32(seed, npcId))` 顺序取数；女 55%、成年女性容貌分布；大学城学生约八成，市中心/滨江偏年轻职场、安平政教医与小生意、临江镇工厂物流、柳溪村农户偏年长；手写人物与固定岗位/班级/寝室角色 id 优先命中，生成岗位/学生按 id code 定身份与年龄；`AGE_BAND_IDS`/`ageBandIndex` 供头像模板用）。
- `server/src/engine/npc/presence.ts` — 真实在场系统：片区轻档案索引（LRU 上限 4 片区；七片区配额合计 50,000 + 特殊居民，索引专用轻档案生成）、场景候选倒排、`getScenePresence(seed, sceneId, absMinute)` = 固定名单必在场 + 容量访客按 `mix32(seed,"pick",sceneId,day,30分钟块,npcId)` 排序取前 N、溢出不显示、按（seed, 场景, 分钟）缓存；`computeSceneCapacity` / `capacityRuleOf` / `scheduledSceneOf`。
- `server/src/engine/story/`：
  - `types.ts` — 锚点/物件/NPC/玩家/意图/效果/记忆/犯罪草稿/会话待确认意图。
  - `cards.ts` — 16 个通用动词的规则卡（五档结果、标签化判定）。
  - `parser.ts` — 本地自由文本解析（动词/目标/工具/锚点）。
  - `engine.ts` — `previewAction`（合法性+成功率+修正项）、`resolveAction`（掷骰+结算+结算条+模板页）、`exitStory`（落回最近真实地图场景）。
  - `world.ts` — 由真实锚点/物件/居民档案构建 `StoryState`（含同街区可达锚点、背包映射、目标去向）。
  - `aiTurn.ts` — 两套 payload：`buildStoryTurnPayload`（硬动作结算后，`purpose=story_turn`）与 `buildFreeTurnPayload`（自由输入，`purpose=free_turn`：带 NPC 人设、关系、记忆、最近对话、玩家原话、Galgame 分段 + ops 协议提示词）；`validateStoryTurnResult` / 通用 narration 校验。
  - `freeform.ts` — 自由扮演规则层：解析 AI 返回第一页的 `[[ops]]{...}[[/ops]]` 操作标记（先剥离再展示）；`social` 轻量提议钳制（好感 ±3、信任 ±1、熟悉度 0–2、时间 1–5；未成年强制只能普通互动、禁止要联系方式/调情/邀约；微信 `contact_added` 只由成年 + `ask_contact` 产生）；`hard` 动作意图白名单（10 个硬动词）；`validateFreeTurnResult` 校验分段剧本（≤12 段、每段 ≤160 字、全文 ≤1200 字、禁状态字段/脚本）；`buildOfflineFreePages` Galgame 离线兜底。
  - `memory.ts` — 记忆胶囊校验（数字/知情边界/事实矛盾 → 回退模板句）。
  - `police.ts` — 临江市治安规则（7 片区警力、严重度四档、报案/受案/侦办/悬案、抽样自检）。
  - `demo.ts` — 单元测试用的固定现场。
- `glowOf`（`engine/npc/presence.ts`）— 头像彩光档位：仅 18–30 岁女性；≥90 金光、≥80 蓝光、≥70 绿光；31 岁起与男性一律无标记；`PresencePerson` 同时返回 `focus`（= glow 非空）与 `glow`。
- `server/src/engine/movement.ts` — 场景间步行：`walkMinutes`（原 14 场景同片区 4–10 / 跨片区 14–24 分钟不变；生成场景同片区按热点坐标约 4–24 分钟、其他跨片区按片区中心距离约 20–95 分钟，对称且固定）、`travelOptionsFrom`（同片区优先、耗时升序，可截断快捷列表）、七片区中文名。
- `server/src/actions.ts` — Drizzle + zod 的完整接口面（见下）。
- `client/src/` — **淡色玻璃风格前端（不沿用参考样本样式，多画面少 UI）**：
  - `App.tsx` — 落地页（封面底图 + 玻璃卡）/ 场景页（全屏底图 + 顶部玻璃胶囊 + 「去哪儿」步行胶囊行 + 3 列 9:16 人物卡）/ **Galgame 剧情舞台**（9:16 立绘位 + 玻璃对话窗 + 逐字打字机 + 点击推进 + 旁白/她/你三种窗样式 + 行动确认卡 + 快捷短语 + 自由输入栏 + 剧情记录 + AI 接口设置）；
  - `backdrops.ts` + `photoData.ts` + `backdropArt.ts` — 场景底图：6 张中转站通用场景模板裁图（便利店/奶茶店/小面馆/教室/图书馆/宿舍，540×911 JPEG 内联）+ 8 张手写 9:16 氛围插画（站前商业街/后巷/小区门口/3栋楼下/客厅/垃圾投放点/大学校门/林荫小道）+ 按分钟计算的时段色调（`tod-dawn/day/dusk/night/deepnight`）；
  - `segments.ts` — 解析 `【她】/【她·情绪】/【你】/【旁白】` 分段；`storage.ts` — 本机存档/剧情恢复（刷新不再跳回存档页）+ API 配置存储；`directAi.ts` — 自有 OpenAI 兼容 API 直连（流式关闭、超时 120s、容错解析）；
  - `theme.css` — 淡色半透明玻璃主题（`backdrop-filter` 玻璃卡、9:16 头像卡、`glowBreathe` 彩光呼吸、时段滤镜蒙版、弹层与动效）。
- `server/src/schema.ts` + `drizzle/0001_init.sql` + `drizzle/meta/_journal.json`：19 张表（`story_sessions` / `story_turns` / `npc_memories` / `police_cases` / `ai_requests` 等）。
- **Wave 7 打磨交付**：设置与存档 App 完整（`updateSettings` 写 `saves.adult_mode`、关闭时客户端隐藏加微信/请喝奶茶等亲近向快捷入口、服务端未成年硬限制不变；`deleteSave` 二次确认后清理 16 张带 `save_id` 的关联表 + `story_turns` 经会话关联，`assets` 全局资产不删；`exportSave` 导出 JSON 摘要可下载/复制；选档页与设置页均可删档、新档位自动递增、满 20 档提示先删档；图片缓存显示条数+占用 MB 可清理）；平衡调整：新档起始现金 ¥1,200→¥2,000（首月吃饭约 ¥720+首期账单约 ¥989，原起始金必逾期/饿肚子；仍买不起 ¥2,600 电动车）、食物售卖点按场景类型扩展（便利店/超市/食堂/餐馆/咖啡/奶茶/商业街/商场，440 场景中过百处可买吃的，原 3 处手写菜单不变）；名册/相册响应上限 50 条（`total` 为真实总数）；`getGameState`/`listSaves` 增 `adultMode`/`settings` 字段（只增不改）。
- **Wave 6 世界扩容**：老城 40 / 大学城 20 / 市中心 100 / 滨江新区 90 / 安平县城 70 / 临江镇 65 / 柳溪村 55，共 440 场景、645 锚点、居民配额合计 50,000；426 个生成场景为确定性静态配置（`server/scripts/generate-world-expand.ts` 可复现生成 `world-expand.generated.ts`，场景名唯一、每场景至少一个 anchor/defaultAnchor）；生成场景按类型配固定岗位/住户/班级名单与容量，新片区居民确定性分配住处/工作/常去地/日程落点；七片区地图全部开放，片区图默认显示主要热点并可按生活/商业/公共/全部筛选（全部时非主要热点圆点显示）；底图按 sceneType 默认映射、缺图 SVG/色块兜底；任意两场景五种交通可查，`listTravelOptions` 快捷列表返回最近 36 个 + `totalOptions`，`getDistrictMap` 热点增 `major` 字段。
- **Wave 5 微聊/通知/跨天后续链**：微聊复用 `messages`（`channel='chat'`，游戏分钟记 `effects_json.minute`）+ AI 队列 `purpose=chat_reply`（须已加微信 `flags.contact_added`；payload 带档案/关系/记忆摘要/最近 8 条，`{"reply":"…"}` ≤200 字、45 秒超时模板句落库 `status=template`，前端 1.5 秒轮询「对方正在输入…」）；通知统一 `notify()`（账单生成/逾期/自动缴纳、贷款月供、破案/悬案、受害者醒来/被发现/报案）+ `getNotifications`/`markNotificationsRead`，场景页通知 chip、Dock 手机红点、通知面板可跳钱包/微聊/治安（状态）；犯罪后续链 `engine/story/followups.ts`（事项存 `npc_states.flags.followUps`，不加新表：打晕排醒来、藏匿排醒后 20–60 分钟被发现，`runDueFollowUps` 接入时间推进入口，按 `assessCrime` 现有概率报案建卷、每日推进，破案写 `players.flags.wanted`、状态 App 显示「被通缉」，不做警察上门）。
- **Wave 4 生图与资产接入**：统一资产读取 `getAssetUrl`（`assets` 表 ready → `ctx.blobs.getUrl`；`content/seedAssets.ts` 种子命中落 blobs 登记 `source=relay`；都没有 `missing` 保持占位；blobs 不可用降级 data URI 存 `preview_key`）；场景专属图手点 `[✨]` → `requestSceneImage` 入队 `ai_requests`（`kind=image`/`purpose=scene_bg`/1440×1440/幂等键 `scene:<sceneId>:v1` 不重复下单）→ 钩子返回 base64 → `submitAiResult` image 分支校验（base64/解码 ≤1.2MB/mime 白名单/尺寸）落 `scene_bg:<sceneId>`（`source=muse`、version+1）→ `getSceneImage` 轮询状态；`startStory`/`getActiveStory` NPC 增 `avatarId`（`avatarIdOf` 与在场公式一致，162 模板键 `av_<f|m>_<band>_<01..09>`）；客户端 `imageCache.ts`（IndexedDB `lzj-images` cache-first + in-flight 去重 + missing 静默，设置页显示条数可清理），人物卡/立绘/名册头像照片淡入（首屏只拉可见 12 人）、地图资产（`map_overview`/`map_tile_1..9`/`district_map:<id>`）命中覆盖 SVG 兜底、场景图缓存 `scene_bg:<sceneId>@v<version>`；`backdrops.ts` 按 `sceneType` 默认映射（`getGameState.player.currentSceneType`/`getScenePeople.sceneType`）。资产文件由开发机侧后续推送，无资产时界面与之前一致。
- **Wave 3 地图**：`content/map.ts`（7 片区九宫格坐标/2 地标、原 14 场景热点坐标、资产键 `map_tile_1..9`/`map_overview`/`district_map:<id>` 约定）+ `getCityMap`/`getDistrictMap`；前端 `client/src/map/`（CityMap/DistrictMap/usePanZoom/mapFallback 程序化 SVG 兜底：城市 3×3 色块+临江曲线、片区 2.5D 色块道路），单指拖/双指捏合/双击/滚轮/＋－定位，HTML 徽标与热点胶囊不随缩放，当前片区呼吸「你在这里」，时段 `tod-*` 滤镜套底图；Dock「地图」进城市图、场景页地点名进当前片区图、热点场景卡「前往」复用交通面板、到达回场景页；视角按存档存 localStorage `mapView:<saveId>`。
- **Wave 2 交通与车辆**：`content/transport.ts` + `content/vehicles.ts`（小羚电动车 ¥2,600 全款 / 二手朗逸 ¥38,000 / 临江牌家轿 ¥98,000，首付 30%、12/24/36 期、年利率 6%、车险 ¥120/月）+ `engine/transport.ts` 纯函数（5 种方式公式/可用性中文 reason/等车时间隐藏无 wait 字段/月供公式）；点「去哪儿」弹交通面板选方式，`travelWith` 扣钱/电量油量并走衰减+跨天；贷款月供与车险接入跨天账单生成（`kind=loan/insurance`，自动扣/逾期同 Wave 1 口径，剩余随生成递减）；手机车辆 App 完整实现（已购电量/油量条、贷款概览、车店期数选择购买），未购行点击直达车辆 App。`travelTo` 保留步行兼容。
- **Wave 1 生活底盘 + 手机壳**：`content/balance.ts`（衰减/阈值/睡眠/账期常量）+ `content/food.ts`（7 种食物、3 处售卖点）+ `engine/life.ts`（纯函数：`applyTimeDecay`/`sleepPlan`/`billScheduleForDay`/`settleOverdueFlags`）；需求衰减接入步行/等待/吃饭/剧情推进；跨天统一入口 `rolloverIfNeeded`（逾期声誉罚 → 账期账单生成+自动扣 → 治安推进 → 清每日对话计数）接入 `waitMinutes`/`sleep`/`travelTo`/剧情推进；前端底部 Dock（地图/场景/手机）+ 手机 3×3 九 App（状态/背包/名册/相册/钱包/日程/设置与存档完整，微聊/车辆占位）。

## actions 清单（server/src/actions.ts）

| 分类 | action | 说明 |
|---|---|---|
| 存档 | `createSave` | 新建存档+主角（第 1 天 08:00，起点老城·站前商业街） |
| 存档 | `listSaves` | 存档列表与概况 |
| 存档 | `getGameState` | 主角数值/位置/时间/伤势 + 治安案件计数 + `hungry`/`exhausted` + `home`（住处）+ `billsSummary`（未缴数/下一账期） |
| 场景 | `getScenePeople` | 「附近的人」：按真实在场/容量/日程模型返回此刻该场景可见的人（固定名单 + 容量访客）；同一分钟可复现、逐日逐时段浮动；带 `capacity / candidateCount / fixedCount / overflow / role / pinned / avatarId / met / affection / familiarity / appearanceScore / focus / glow` |
| 移动 | `listTravelOptions` | 「去哪儿」快捷列表：最近 36 个可步行前往场景（同片区优先、耗时升序）+ `totalOptions` 总数与是否到访过；全量目的地经片区地图进入 |
| 移动 | `travelTo` | 步行前往另一场景：校验 → 按步行耗时推进分钟（含需求衰减/跨天结算）→ 更新玩家位置、到访记录与 `event_log` 流水；返回附 `money/satiety/energy/hungry/exhausted/notifications` |
| 移动 | `listTransportPlans` | 去某场景的 5 种交通方案（步行/公交/网约车/电动车/汽车）：总耗时+花费（等车隐藏、无 wait 字段）、不可用中文 `reason`、已购标记与电量/油量消耗 |
| 移动 | `travelWith` | 用指定方式出行：校验可用/现金/车辆 → 扣钱或电量油量 → 推进时间（衰减+跨天）→ 位置/到访/流水；返回附 `label/hungry/exhausted/notifications/vehicle?` |
| 车辆 | `getVehicleShop` | 车型价格/首付/可贷款期数/各期月供/是否已购 |
| 车辆 | `buyVehicle` | 买车：电动车全款，汽车全款或贷款（首付 30%、12/24/36 期、年利率 6%）；汽车自动带车险账单周期 |
| 车辆 | `getVehicles` | 已购车辆（电量/油量/车况/贷款剩余）+ 贷款概览（剩余/月供/下一还款日） |
| 地图 | `getCityMap` | 城市大地图：7 片区徽标（坐标/颜色/九宫格 tile/是否开放/场景数/玩家所在）+ 2 地标 + `tileCount:9` |
| 地图 | `getDistrictMap` | 片区全部场景热点（坐标/场景类型/`major` 主要热点标记/是否到访/是否当前所在）；七片区全部开放 |
| 资产 | `getAssetUrl` | 统一资产读取：ready 返回 URL / 种子资产落 blobs 后返回 / missing 保持占位 |
| 资产 | `requestSceneImage` | 手点生成场景专属图：ready 直返、生成中不重复下单、否则入队 `kind=image` |
| 资产 | `getSceneImage` | 场景图状态 ready（URL+version）/ generating / failed / missing |
| 剧情 | `startStory` | 由真实锚点/物件/档案构造现场并创建或复用会话（同存档同 NPC 只保留一段进行中剧情） |
| 剧情 | `getActiveStory` | 刷新/重进时恢复最近一段 open 会话：session + `latestTurnId` + 待确认行动（如有） |
| 剧情 | `inputStoryTurn` | **自由扮演主入口**：随便一句话。本地识别的硬动作秒出确认卡（不建回合）；其余一律建回合并入队 AI 自由演出（`purpose=free_turn`） |
| 剧情 | `cancelPendingAction` | 取消待确认行动（不消耗时间不落账） |
| 剧情 | `proposeStoryAction` | 旧版：本地解析 → 合法性与成功率预览（确认卡），保留兼容 / 测试 |
| 剧情 | `confirmStoryAction` | 执行待确认行动：掷骰 → 规则结算 → 写回合/记忆事实/治安卷宗/玩家与 NPC 状态 → 入队 AI 演出请求（`purpose=story_turn`） |
| 剧情 | `getStoryTurn` | 轮询：`pending` / `ai` / `template`（120 秒超时或失败）；新增返回 `freeTurn`、`pendingAction`（AI hard 提议的确认卡）、`notice` |
| 剧情 | `exitStory` | 退出并落回当前锚点最近真实场景；幂等 |
| 剧情 | `getStoryLog` | 回看一段剧情的全部回合 |
| 记忆 | `getNpcMemories` | 读取 NPC 记忆胶囊（程序事实 + 经校验短句） |
| AI 队列 | `getPendingAiRequests` | 供 Muse 钩子每 5 秒轮询认领（pending 或租约过期 claimed），返回完整 payload 与说明 |
| AI 队列 | `submitAiResult` | 供 Muse 或自有 API 写回：校验幂等键、重复提交拒绝；`free_turn` 分支解析 ops、校验钳制后落账（关系/时间/记忆/微信/待确认硬动作）；`image` 分支校验 base64/mime/体积后落资产库；`chat_reply` 分支校验 reply ≤200 字后写 NPC 消息行；不通过标 failed 并保留离线分段/模板底图 |
| AI 队列 | `claimAiJob` / `releaseAiJob` | 页面启用自有 API 时：原子认领某回合的 AI 任务 / 失败放回 pending 交回 Muse 钩子 |
| 治安 | `settlePoliceDay` | 每日治安推进（片区名额、专案组、悬案、破案通知、通缉标记） |
| 微聊 | `getChatList` | 已加微信联系人：头像/最后一句/未读数 |
| 微聊 | `getChatMessages` | 对话记录（打开标记已读） |
| 微聊 | `sendChatMessage` | 发消息并入队 AI 回复（`chat_reply`，45 秒超时模板兜底） |
| 微聊 | `getChatReply` | 轮询回复 pending/ready/template |
| 通知 | `getNotifications` | 未读总数 + 最近 20 条 |
| 通知 | `markNotificationsRead` | 标记已读（ids 可选，不传全部） |
| 生活 | `getHomeMeals` | 当前场景售卖点食物 + 背包食物（`source: shop/bag`） |
| 生活 | `eatMeal` | 吃东西：扣钱或扣背包、耗时衰减后加饱食/心情、写 `event_log` |
| 生活 | `waitMinutes` | 等待 5/15/30/60/120 分钟（衰减 + 跨天结算） |
| 生活 | `sleep` | 在家/宿舍睡到下一个 07:00（精力回满、跨天账单/治安结算） |
| 生活 | `getWallet` | 现金 + 账单（30 天一期房租/水电/话费 + 贷款月供/车险，自动扣/逾期）+ 流水 + 贷款（含下一还款日） |
| 生活 | `payBill` | 补缴未付账单 |
| 生活 | `getInventory` | 背包物品（食物可直接吃） |
| 生活 | `getRoster` | 已认识的人：头像档/彩光/好感信任/是否已加微信/已知线索 |
| 生活 | `getSchedule` | 今日日程 + 账单到期提示 |
| 生活 | `getAlbum` | 到访过的场景（底图缩略图 + 首次到访时间；最多 50 条 + `total`） |
| 设置 | `updateSettings` | 写 `saves.adult_mode` 成人模式开关（客户端隐藏亲近向入口，服务端未成年硬限制不变） |
| 设置 | `deleteSave` | 删档并清理全部关联行（`assets` 全局资产不删），返回各表删除计数 |
| 设置 | `exportSave` | 导出存档 JSON 摘要（玩家/进度/钱包计数） |

## ai_requests 接口说明

- 表：`ai_requests`（`id`、`kind` dialogue/narration/image、`save_id`、`payload`、`status` pending/claimed/done/failed、`result`、`idempotency_key`、`error`、`created_at`、`claimed_at`、`done_at`）。
- 只用 `kind="narration"`，两种 `payload.purpose`：
  - **`story_turn`（硬动作结算后）**：payload 包含 NPC 摘要、现场/时间、玩家行动与判定（档位/成功率/掷骰）、**系统结算 deltas（事实，不可改）**、模板页、最近记忆摘要、硬约束与 `instructions`；AI 只写正文页。
  - **`free_turn`（玩家自由输入）**：payload 包含 NPC 人设（姓名/年龄/性别/身份/性格标签/是否未成年）、关系（好感/信任/熟悉度/是否已加微信）、NPC 状态、现场、可碰到的东西、记忆摘要、最近 3 回合、玩家原话全文、硬约束（`maxPages:12` / `maxCharsPerPage:160` / `maxTotalChars:1200` / `stateMutable:false` / `opsMode:"proposal-only"`）与完整 `instructions`（Galgame 分段剧本 + ops 协议 + 未成年边界）。
  - 期望返回 JSON：`{"pages":["…"],"memorySentence":"…"}`。`pages` 是 Galgame 分段：`【她】…`（可带情绪 `【她·生气】`）为 NPC 说话/动作，`【你】…` 为玩家，其余为旁白；`free_turn` 的 `pages[0]` 最前面可带 `[[ops]]{...}[[/ops]]`（`social` 轻量提议或 `hard` 动作意图），服务端解析后剥离、不展示。
  - `submitAiResult` 通过后：`story_turn` 更新 `ai_pages_json`；`free_turn` 另外按 ops 落账（钳制后的关系/时间/记忆/微信标记/待确认硬动作），并把程序生成的结算 deltas 写入回合。`memorySentence` 需经 `validateMemorySentence` 才替换模板句。
  - 出现 `effects/money/stats/state` 等状态字段、超页数/字数、非法 JSON 一律拒绝；超时（120 秒）或失败 → `getStoryTurn` 返回 `template`（Galgame 离线分段），不阻塞继续输入。
- 轮询节奏：页面每 1.5 秒查 `getStoryTurn`；Muse 钩子每 5 秒查 `getPendingAiRequests`（租约 300 秒，过期可回收）。

## 尚未完成（下一步）

- 地图底图资产（`map_tile_1..9`/`district_map:*`，当前程序化 SVG 兜底）、162 张头像资产包（接入逻辑已就绪，待开发机侧推送）。
- 警察上门/逮捕交互（通缉标记已做，后续再加）。
- Muse 空间环境内 `bun install` + 构建/发布联调（见 `../MUSE-接入与构建说明.md`）。
- 隐藏奇遇与角色卡、发型、天气、直播/相机/招聘 App、每周还款条：方案明确不做。
- 打工/上课收入系统：后续阶段（当前日常开支靠起始现金与剧情收入）。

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
