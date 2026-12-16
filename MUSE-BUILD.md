# MUSE-BUILD · 给 Muse 的同步与构建说明

> 仓库：`https://github.com/qxxxxqxxx/muse-zhenshishijie`（分支 `main`）
> 这是一个 Muse 空间（web artifact）源码根目录：`space.json` 里 `runtime: "typescript"`、`slug: "muse-zhenshishijie"`、`entry: "client/dist/index.html"`。
> 本仓库只含源码；不含 `node_modules`、`dist`、`app.db`、`blobs`、任何 API key。

## 1. 同步源码到 Muse 空间目录

Muse 的空间目录约定为 `~/workspace/ts-spaces/<slug>`，本空间 slug 是 `muse-zhenshishijie`。

```bash
# 若空间目录还不存在：
git clone https://github.com/qxxxxqxxx/muse-zhenshishijie.git ~/workspace/ts-spaces/muse-zhenshishijie
cd ~/workspace/ts-spaces/muse-zhenshishijie

# 若空间目录已存在（注意先保留线上 app.db / blobs，不要覆盖或删除）：
cd ~/workspace/ts-spaces/muse-zhenshishijie
git init -b main 2>/dev/null || true
git remote add origin https://github.com/qxxxxqxxx/muse-zhenshishijie.git 2>/dev/null || true
git fetch origin main
git checkout -f -B main origin/main        # 只覆盖源码；.gitignore 已排除 app.db / dist / node_modules / blobs
```

> 如果 `git checkout` 提示会覆盖未跟踪文件（例如线上生成的 `app.db`），先按要求备份该文件再继续；**不要删除 `app.db`、`blobs/`、`.xmds-icon`**。

## 2. 安装依赖

```bash
bun install
```

- `@hatch/space-sdk` 在 `package.json` 里是 `file:/opt/hatch/skills/spaces/ts-runtime/dist/space-sdk.tgz`，该文件只在 Muse 环境存在，**不要改这一行**。
- 除 `@hatch/space-sdk` 外，依赖只有：`react`、`react-dom`、`@tanstack/react-query`、`drizzle-orm`、`zod`（及 devDeps：`tailwindcss`、`tailwindcss-safe-area`、`typescript`、`@types/bun`、`@types/react`、`@types/react-dom`）。

## 3. 类型检查

```bash
bun run typecheck
# = bun x tsc --noEmit -p client/tsconfig.json && bun x tsc --noEmit -p server/tsconfig.json
```

期望：0 错误。若只报 `@space/privileged` / `.generated/privileged.contract` 找不到，这是 Muse 构建时生成的契约文件（业务代码未直接 import 它），交由 Muse builder 流程生成/处理即可。

## 4. 数据库迁移

`drizzle/0001_init.sql` + `drizzle/meta/_journal.json`（已配好单条 `0001_init`），共 19 张表：

`saves / players / npc_states / scene_states / assets / messages / inventory / player_schedule / vehicles / loans / bills / event_log / notifications / ai_requests / ai_effect_ledger / story_sessions / story_turns / npc_memories / police_cases`

- 若 Muse 空间启动时自动应用迁移，确认这 19 张表已建好即可。
- 若需要手工应用（空间数据库在 `app.db`）：

```bash
sqlite3 app.db < drizzle/0001_init.sql
```

## 5. 构建与发布

```bash
bun run build
# = bun run build:server && bun run build:client
#   build:server → cd server && bun build ./src/actions.ts --target=bun --outfile=./dist/actions.js
#   build:client → bun ./client/build.mjs（SDK buildClient）
```

- `bun run build` 只做本地构建自检，**不会发布**。按本仓库 `AGENTS.md`，发布/上线请由 Muse 的 web-artifact 工具（builder）完成：构建 `client/dist/index.html` + `server/dist/actions.js` 并打开预览，确认后再发布到空间。
- `space.json` 的 `slug`（`muse-zhenshishijie`）、`entry`（`client/dist/index.html`）、`platformVersion`（`33`）、`runtime`（`typescript`）不要改。

## 6. AI 钩子（Muse 侧）

页面与服务端只通过 actions 通信；AI 走数据库队列 `ai_requests` + 每 5 秒轮询：

- 轮询 action：`getPendingAiRequests`（入参 `{ limit, leaseSec }`，租约 300 秒，过期可回收）；
- 会收到 `kind: "narration"`（三种 `payload.purpose`）与 `kind: "image"`（场景图），都请**严格按 `payload.instructions`** 生成：
  - **`story_turn`**：硬动作结算后写正文（1–5 页、每页 ≤220 字、总计 ≤1000 字）＋可选 ≤60 字 `memorySentence`。
  - **`free_turn`**：玩家自由输入。按 `payload.instructions` 写成 **Galgame 分段剧本**：6–12 段（最多 `payload.limits.maxPages`=12），每段 ≤160 字、全文 ≤1200 字；段首用 `【她】`（男角色 `【他】`，可带情绪 `【她·生气】`）表示 NPC 说话/动作，`【你】` 表示玩家，旁白不加前缀；`pages[0]` 最前面可带 `[[ops]]{...}[[/ops]]` 操作标记（`{"social":{...}}` 或 `{"hard":{"verb":"take",...}}`），服务端会剥离后展示。**必须原样保留 `pages` 字符串（含 `【…】` 前缀与 `[[ops]]…[[/ops]]` 标记）**，不要改写/截断标记。
  - **`chat_reply`（微聊回复）**：payload 带 NPC 档案/关系/记忆摘要/最近 8 条消息与玩家原话；返回 JSON：`{ "reply": "…" }`（≤200 字，贴合人设、不泄露未知信息、不改数值）；45 秒未写回页面落模板句。
  - 返回 JSON：`{ "pages": ["…"], "memorySentence": "…" }`（不要包含 `effects / money / stats / state` 等字段）。
- `kind: "image"`、`payload.purpose: "scene_bg"`：按 `payload.prompt` 生成 1440×1440 写实场景图（无正脸/文字/UI/水印），压缩为 JPEG/WebP（解码后 ≤1.2MB）后 base64 放进 JSON 返回：`{ "previewBase64": "…", "thumbBase64": "…", "mime": "image/jpeg", "width": 1440, "height": 1440 }`（不能返回文件路径/URL）；校验失败标 failed，页面继续用模板底图。
- 写回 action：`submitAiResult({ requestId, idempotencyKey, result })`，重复提交会被拒；`pages` 为空（除非 `hard` 操作标记）、超长、含脚本标签都会被判 failed。
- 120 秒未写回：页面自动切 Galgame 离线分段兜底，不影响继续玩。
- 同步后的冒烟：新游戏 → 附近的人 → 进入剧情 → 输入「可以加个微信吗」→ 舞台应以【她】/旁白分段逐字出现、点击推进；刷新页面应留在当前剧情而不是跳回存档页；设置齿轮里可填自有 API（本机直连，失败回退 Muse 队列）。

## 7. 构建后冒烟检查

1. 打开预览 → 新游戏 → 进入「站前商业街」（第 1 天 08:00 周一）；界面应为**淡色半透明玻璃风**，全屏场景底图（站前商业街氛围插画或照片）透过玻璃露出；
2. 场景页显示「此刻在这里的人 · N 人 · 容量 X」：3 列排布的 **9:16 竖版人物卡**；商业街 N ≤ 120、同一分钟刷新结果一致；便利店任意时刻至少 1 名店员且总人数 ≤ 15；
2b. **头像彩光**：18–30 岁女性依容貌显示淡彩光环绕（70–79 绿 / 80–89 蓝 / 90+ 金），31 岁起与男性无彩光、不显示星标；头像右上角小数字为容貌评分；
2c. **去哪儿（步行）**：资源条下方的胶囊行列出其他场景（同片区优先 + 分钟数），点「大学城·便利店」应扣 14–24 分钟并切到便利店场景（底图变便利店照片、附近的人 ≤15 人），出现 toast 提示；
3. 点任意人 → **Galgame 剧情舞台**：立绘位 + 对话窗；输入框随便写一句（如「可以加个微信吗」/「上去搭讪，伸手拿东西。瞪她让她闭嘴，然后告诉她我要你的微信」）→ 等待回应（AI 队列或自有 API）→ 逐字出现；点画面补全当前段/推进下一段（【她】/【你】/旁白分样式）；输入硬动作（如「抢她的钱」）会弹行动确认卡，确认后由规则引擎掷骰结算；
4. **刷新页面**：应自动回到刚才的存档与剧情（不跳回存档页）；若刷新时 AI 还没回，会继续轮询并接着播放；
5. 右上角齿轮 → 「AI 接口」：可填 Base URL / API Key / 模型并「测试连接」，启用后由浏览器直连自有 OpenAI 兼容 API（失败自动交回 Muse 队列）；
6. 在服务器/数据库把主角 `current_scene_id` 改为 `scene_xingfuli_b3_502`、`game_minute` 改为 `1260`（21:00）→ 附近的人只显示林晓雨（住户）；改为 `scene_univ_dorm_3`、`game_minute` 改为 `1355`（22:35）→ 宿管 + 8 名住宿生（含苏晚晴）。
7. **生活/手机（Wave 1）**：底部 Dock「手机」→ 九宫格；状态 App 在商业街吃牛肉面（现金 −¥15、饱食上升、时间 +10 分钟）；等待 60 分钟需求衰减；回站前·合租小屋睡觉到次日 07:00；钱包看账单/流水；名册/相册/日程可打开。
8. **交通/车辆（Wave 2）**：点「去哪儿」目的地弹五方式面板（步行/公交 ¥2/网约车/电动车/汽车，未购置灰带原因、无等待字段）；选公交到达扣 ¥2；手机车辆 App 车店价格/首付/12·24·36 期月供，现金不足购买禁用。
9. **地图（Wave 3/6）**：Dock「地图」→ 城市图 7 片区全部开放、当前片区「你在这里」；拖动/双指缩放/＋－定位；点大学城进片区图热点，点便利店出地点卡→「前往」→交通面板→到达回场景页；场景页点地点名直达当前片区图。
10. **场景图（Wave 4）**：场景页点「✨ 场景图」→ 生成中 → 图淡入为底图；退出重进秒开（本机缓存）；重复点击不重复下单；设置页可看缓存条数/占用并清理。无资产时头像为字母卡+彩光、地图为 SVG 兜底，属预期。
11. **微聊/通知（Wave 5）**：剧情里对成年 NPC 加微信后，手机微聊发消息→「对方正在输入…」→回复到达未读红点；账单/破案等通知在场景页 chip 与通知面板可见，可跳转钱包/微聊。
12. **世界扩容（Wave 6）**：城市图七片区场景数合计 440；进市中心/柳溪村片区图热点可筛选（生活/商业/公共/全部）；任意两场景交通五方式可查；宿舍 22:30 后有住宿生、教室上课时段才满、便利店 ≤15 人。
13. **设置/存档（Wave 7）**：手机设置与存档→成人模式开关二次确认（关闭后剧情快捷入口无加微信/奶茶）；导出存档 JSON 可下载/复制；选档页与设置页删档均二次确认、删当前档回选档页；新档位自动递增、满 20 档提示；新档起始现金 ¥2,000；餐馆/便利店/超市等过百场景可买吃的。
14. 如果 Muse 钩子内部把 `pages` 数量写死为 ≤5 或会改写 `pages` 字符串，请改为按 `payload.limits` 与 `payload.instructions` 原样传递，否则 `free_turn` 的 `【她】`/`[[ops]]` 标记会失效（标记失效时仍可玩，但加微信等状态不会落账）。

## 8. 当前版本的边界（预期内）

- 页面流程：选档/新档（删档/导出/成人模式）→ 场景页（附近的人 + 去哪儿交通面板 + 场景图生成）→ 城市/片区地图（440 场景、7 片区）→ 手机 9 App（状态/背包/名册/相册/微聊/日程/钱包/车辆/设置与存档）→ 点人进入 Galgame 剧情舞台（AI 主笔自由扮演 + 硬动作确认卡）；生活数值/账单/贷款/通知/跨天治安与犯罪后续链均已接入。162 张头像模板与地图底图资产待开发机侧推送（当前字母头像卡 + 彩光 + SVG 地图兜底）。
- 场景底图：6 张中转站模板裁图（便利店/奶茶店/小面馆/教室/图书馆/宿舍）+ 8 张手写氛围插画已内联进前端包（约 +500 KB），按时段叠加滤镜；后续可替换为更多 AI 生成图。
- 奇遇（角色卡/隐藏奇遇/熟悉度）、发型、天气、直播/相机/招聘 App、每周还款条：方案明确不做。打工/上课收入、警察上门逮捕交互为后续阶段。
- 内容边界：未成年人角色只开放普通互动，程序对 `free_turn` 的 social 提议强制拦截恋爱/调情/邀约/要联系方式，不参与 18+ 内容。
