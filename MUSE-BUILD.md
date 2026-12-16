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
- 本阶段只会收到 `kind: "narration"`、`payload.purpose: "story_turn"`：
  - 从 `payload.instructions` 取输出要求，写 1–5 页 Galgame 分页文字（每页 ≤220 字，总计 ≤1000 字），另可附 ≤60 字记忆短句；
  - 返回 JSON：`{ "pages": ["…", "…"], "memorySentence": "…" }`（只允许 `pages` / `memorySentence` / `text`；不要包含 `effects / money / stats / state` 等字段）；
- 写回 action：`submitAiResult({ requestId, idempotencyKey, result })`，重复提交会被拒；`pages` 或 `text` 为空、超长、含脚本标签都会被判 failed；
- 120 秒未写回：页面自动固定为模板页，不影响继续玩。

## 7. 构建后冒烟检查

1. 打开预览 → 新游戏 → 进入「站前商业街」（第 1 天 08:00 周一）；
2. 场景页显示「附近的人 · 共 N 人 · 此刻容量 X」：商业街 N ≤ 120、同一分钟刷新结果一致；便利店任意时刻至少 1 名店员且总人数 ≤ 15；
3. 点任意人 → 剧情模式：输入行动 → 确认卡 → 执行（先出结算条 + 模板页；AI 回来自动替换）→ 退出落回场景；
4. 在服务器/数据库把主角 `current_scene_id` 改为 `scene_xingfuli_b3_502`、`game_minute` 改为 `1260`（21:00）→ 附近的人只显示林晓雨（住户）；改为 `scene_univ_dorm_3`、`game_minute` 改为 `1355`（22:35）→ 宿管 + 8 名住宿生（含苏晚晴）。

## 8. 当前版本的边界（预期内）

- 首版页面流程：选档/新档 → 场景页（附近的人）→ 点人进入剧情模式；**大地图/片区地图、移动与交通、手机 9 个 App、模板与头像图片资源、时间推进按钮尚未接入界面**（阶段 1 后续）。
- 奇遇（角色卡/隐藏奇遇）暂缓，不在本版本内。
- 内容边界：未成年人角色只开放普通互动，不参与恋爱/亲密/18+ 内容。
