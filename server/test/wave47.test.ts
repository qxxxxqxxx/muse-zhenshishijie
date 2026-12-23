import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  buildChatBrief,
  buildTavernBrief,
  characterCardOf,
  characterCardText,
  plotStageBriefOf,
  TAVERN_WORD_COUNT_LINE,
  trajectoryContextOf,
  type TavernBriefInput,
} from "../src/engine/story/brief.ts";
import { npcDefOf, NPC_ROSTER } from "../src/content/npc-roster.ts";
import {
  sanitizeSocial,
  sanitizeSuggestions,
  validateFreeTurnResult,
} from "../src/engine/story/freeform.ts";
import { buildFreeTurnPayload } from "../src/engine/story/aiTurn.ts";
import type { NpcRuntime } from "../src/engine/story/types.ts";

const actionsSrc = readFileSync(new URL("../src/actions.ts", import.meta.url), "utf8");
const appSrc = readFileSync(new URL("../../client/src/App.tsx", import.meta.url), "utf8");
const phoneSrc = readFileSync(new URL("../../client/src/phone/PhoneShell.tsx", import.meta.url), "utf8");
const directAiSrc = readFileSync(new URL("../../client/src/directAi.ts", import.meta.url), "utf8");

const coreDef = NPC_ROSTER.find((n) => n.tier === "core" && n.relations.some((r) => r.kind === "spouse"))!;
const spouse = coreDef.relations.find((r) => r.kind === "spouse")!;

function briefInput(patch: Partial<TavernBriefInput> = {}): TavernBriefInput {
  const relationDefs = coreDef.relations
    .map((r) => npcDefOf(r.npcId))
    .filter((d): d is NonNullable<typeof d> => d !== null);
  return {
    card: characterCardOf(coreDef),
    plotBrief: plotStageBriefOf(coreDef),
    relation: {
      affection: 35,
      trust: 20,
      familiarity: 40,
      contactAdded: true,
      giftedToday: true,
      lastTalkDay: 0,
    },
    absMinute: 600, // 2026/06/01 周一 10:00
    sceneName: "青年中心写字楼",
    anchorName: "5层",
    trajectory: trajectoryContextOf(coreDef, 600, relationDefs),
    nearbyPeople: [],
    nearbyThings: ["办公桌"],
    playerName: "玩家",
    playerSummary: ["住在幸福里一带", "职业：店员"],
    recentTurns: [
      { playerText: "上次聊到一半", bodyText: "【她】上次的正文全文。" },
      { playerText: "昨天见过", bodyText: "【她】昨天的正文全文。" },
    ],
    earlierSummary: ["玩家意图「初次见面」→ 她抬起头"],
    longMemories: ["在青年中心写字楼，聊了几句"],
    stageSummary: null,
    playerText: "问她周末有没有空一起去江边",
    ...patch,
  };
}

test("Wave47 简报快照：角色卡含关系网真实姓名/住处工作精确地址/轨迹语境/意图标注/末尾字数", () => {
  const brief = buildTavernBrief(briefInput());
  // 角色卡
  assert.match(brief, /【角色卡】/);
  assert.ok(brief.includes(coreDef.name), "姓名");
  assert.ok(brief.includes(coreDef.personality), "性格");
  assert.ok(brief.includes(coreDef.background), "背景");
  assert.ok(brief.includes(coreDef.homeAddress), "住处精确地址（栋/层/间）");
  assert.ok(brief.includes(coreDef.workLabel), "工作地点精确到公司楼层");
  assert.ok(brief.includes(`${spouse.name}（配偶）`), "关系网家人真实 NPC");
  assert.match(brief, /不要凭空编人/);
  // 关系 + 时空语境
  assert.match(brief, /好感 35\/100、信任 20\/100/);
  assert.match(brief, /2026\/06\/01 10:00（周一）/);
  assert.match(brief, /轨迹：09:00–12:00 正在/);
  assert.match(brief, /在上班/);
  // 记忆分层
  assert.match(brief, /最近回合原文/);
  assert.ok(brief.includes("昨天的正文全文"), "最近回合原文全文");
  assert.match(brief, /此前回合摘要/);
  assert.match(brief, /记得的往事/);
  assert.match(brief, /状态账本/);
  // 玩家意图 + 末尾只加字数要求
  assert.match(brief, /【玩家意图（待演绎，不是已发生的事实/);
  assert.ok(brief.includes("「问她周末有没有空一起去江边」"));
  assert.ok(brief.trimEnd().endsWith(TAVERN_WORD_COUNT_LINE), "末尾只有字数要求");
  assert.equal(TAVERN_WORD_COUNT_LINE, "正文字数 600–900 字。");
  // 边界规则
  assert.match(brief, /不能改变任何人的地点、物品归属，不能推进剧情阶段/);
  assert.match(brief, /冲突、暧昧、抉择、关系变化全部只在对话文字里演出/);
  assert.match(brief, /suggestions/);
});

test("Wave47 剧情阶段接口：内容后置恒 null 省略剧情段；注入 brief 时出现处境/可发生/不可发生", () => {
  assert.equal(plotStageBriefOf(coreDef), null, "plotId 未挂载内容，本轮恒 null");
  const without = buildTavernBrief(briefInput());
  assert.ok(!without.includes("【剧情阶段"), "未挂载省略剧情段");
  const withPlot = buildTavernBrief(
    briefInput({
      plotBrief: {
        plotId: "plot_test",
        stageTitle: "初识阶段",
        situation: "她刚搬来不久",
        canHappen: "日常闲聊、帮忙搬东西",
        cannotHappen: "表白成功、搬进她家",
        hint: "她提过楼下快递柜不好用",
        stageSummary: "两人已是点头之交",
      },
      stageSummary: "两人已是点头之交",
    }),
  );
  assert.match(withPlot, /【剧情阶段：初识阶段】/);
  assert.match(withPlot, /本阶段可以发生：日常闲聊/);
  assert.match(withPlot, /本阶段不可以发生：表白成功/);
  assert.match(withPlot, /阶段小结：两人已是点头之交/);
});

test("Wave47 角色卡分层：重点全文关系网，普通人短版截断；未成年简报带年龄限制", () => {
  const common = NPC_ROSTER.find((n) => n.tier === "common" && n.relations.length > 8);
  if (common) assert.ok(characterCardOf(common).relations.length <= 8, "普通关系网截断");
  assert.ok(characterCardOf(coreDef).relations.length >= 5, "重点关系网全文");
  const minor = NPC_ROSTER.find((n) => n.age < 18)!;
  const minorBrief = buildTavernBrief(
    briefInput({ card: characterCardOf(minor), trajectory: trajectoryContextOf(minor, 600) }),
  );
  assert.match(minorBrief, /未满 18 岁——只能写日常\/普通互动/);
  assert.match(characterCardText(characterCardOf(coreDef)), /关系网（都是真实存在的人/);
});

test("Wave47 校验器长文形态：600–900 字多段通过，超硬顶/禁字段拒收", () => {
  const page = "她把文件合上，抬眼看你。".repeat(20); // ~240 字
  const ok = validateFreeTurnResult({ pages: [page, page, page], memorySentence: "聊了周末安排" }, coreDef.age);
  assert.equal(ok.ok, true, "长文三段通过");
  assert.equal(validateFreeTurnResult({ pages: ["字".repeat(451)] }).ok, false, "单页超 450 拒");
  assert.equal(
    validateFreeTurnResult({ pages: Array.from({ length: 17 }, () => "段") }).ok,
    false,
    "超 16 页拒",
  );
  assert.equal(validateFreeTurnResult({ pages: ["字".repeat(450), "字".repeat(450), "字".repeat(450), "字".repeat(200)] }).ok, false, "总超 1400 拒");
  for (const key of ["money", "location", "sceneId", "plotStage", "items", "state"]) {
    assert.equal(validateFreeTurnResult({ pages: ["正文"], [key]: 1 }).ok, false, `禁字段 ${key}`);
  }
});

test("Wave47 ops 边界：只认 social 提议，地点/物品/阶段提议丢弃；钳制落账", () => {
  const withOps = validateFreeTurnResult(
    {
      pages: [
        '[[ops]]{"social":{"kind":"chat","affection":99,"trust":9,"familiarity":9,"minutes":99},"location":"scene_x","items":["key"],"plotStage":5}[[/ops]]【她】好呀。',
      ],
    },
    coreDef.age,
  );
  assert.equal(withOps.ok, true);
  assert.equal(withOps.ops?.social?.affection, 99, "提议原样保留待钳制");
  assert.deepEqual(Object.keys(withOps.ops ?? {}), ["social"], "地点/物品/阶段提议被丢弃");
  const applied = sanitizeSocial(withOps.ops!.social!, {
    npcAge: coreDef.age,
    before: { affection: 98, trust: 50, familiarity: 50 },
  });
  const aff = applied.changes.find((c) => c.field === "affection")!;
  assert.equal(aff.applied, 2, "好感钳制：单回合上限且总值封顶 100");
  assert.equal(aff.next, 100);
  assert.ok(applied.minutes <= 5, "耗时钳制");
  // 未成年恋爱类拦截
  const minorApplied = sanitizeSocial(
    { kind: "flirt", affection: 3, trust: 1, familiarity: 2, contactAdded: true },
    { npcAge: 16, before: { affection: 10, trust: 10, familiarity: 10 } },
  );
  assert.equal(minorApplied.effectiveKind, "chat");
  assert.equal(minorApplied.contactAdded, false);
});

test("Wave47 suggestions 清洗：≤3 条/≤30 字/去重，未成年滤恋爱向", () => {
  assert.deepEqual(sanitizeSuggestions(["问她周末安排", "问她周末安排", "x".repeat(31), 42, "请她喝奶茶"], 25), [
    "问她周末安排",
    "请她喝奶茶",
  ]);
  assert.deepEqual(sanitizeSuggestions(["可以加个微信吗", "问作业写完没"], 16), ["问作业写完没"]);
  const validated = validateFreeTurnResult(
    { pages: ["正文"], suggestions: ["继续聊", "换个话题", "道别", "第四条"] },
    25,
  );
  assert.deepEqual(validated.suggestions, ["继续聊", "换个话题", "道别"]);
});

test("Wave47 payload：简报为 instructions 全文，结构化角色卡/轨迹进 payload，formatVersion 3", () => {
  const npc: NpcRuntime = {
    id: coreDef.id,
    name: coreDef.name,
    age: coreDef.age,
    gender: coreDef.gender,
    title: coreDef.title,
    tags: [],
    stats: { physique: 50, agility: 50, nerve: 50, alertness: 50 },
    cash: 100,
    loc: "anchor_x",
    condition: { conscious: true },
    routeTo: null,
  };
  const input = briefInput();
  const brief = buildTavernBrief(input);
  const payload = buildFreeTurnPayload({
    saveId: 1,
    sessionId: "s1",
    turnId: 1,
    turnNo: 1,
    playerName: "玩家",
    npc,
    relationship: { affection: 35, trust: 20, familiarity: 40, contactAdded: true },
    sceneName: input.sceneName,
    anchorName: input.anchorName,
    timeText: "2026/06/01 10:00",
    nearby: [],
    memories: input.longMemories,
    recentTurns: [],
    playerText: input.playerText,
    brief,
    card: input.card,
    plotBrief: null,
    trajectory: input.trajectory,
  });
  assert.equal(payload.formatVersion, 3);
  assert.equal(payload.instructions, brief);
  assert.equal(payload.card?.homeAddress, coreDef.homeAddress);
  assert.match(payload.trajectory?.current ?? "", /正在/);
  assert.equal(payload.limits.bodyMinChars, 600);
  assert.equal(payload.limits.bodyMaxChars, 900);
  assert.equal(payload.limits.stateMutable, false);
});

test("Wave47 微聊短版简报：角色卡+轨迹语境+记忆，reply 上限与不落账口径", () => {
  const brief = buildChatBrief({
    card: characterCardOf(coreDef),
    relation: { affection: 35, trust: 20, familiarity: 40, contactAdded: true, giftedToday: false, lastTalkDay: 0 },
    absMinute: 600,
    trajectory: trajectoryContextOf(coreDef, 600),
    longMemories: ["聊过周末安排"],
    history: [{ role: "player", text: "在吗" }],
    playerName: "玩家",
    playerText: "周末去江边吗",
    maxReplyChars: 200,
  });
  assert.match(brief, /【角色卡】/);
  assert.ok(brief.includes(spouse.name), "微聊也知道关系网真实姓名");
  assert.match(brief, /【你的轨迹】09:00–12:00 正在/);
  assert.match(brief, /reply 不超过 200 字/);
  assert.match(brief, /不改任何数值\/状态/);
});

test("Wave47 通道源码断言：直连优先/微聊认领/失败重排一次/key 不上服务端/空正文诊断/建议只填框", () => {
  // 服务端：claimAiJob 泛化 requestId 且只认 chat_reply；简报发送时组装；校验失败重排一次
  assert.match(actionsSrc, /requestId: z\.number\(\)\.int\(\)\.positive\(\)\.optional\(\)/);
  assert.match(actionsSrc, /reqPayload\.purpose !== "chat_reply"/);
  assert.match(actionsSrc, /buildTavernBrief\(\{/);
  assert.match(actionsSrc, /buildChatBrief\(\{/);
  assert.match(actionsSrc, /attempts < 1/);
  assert.match(actionsSrc, /已交回 Muse 队列重试/);
  assert.match(actionsSrc, /suggestions: validated\.suggestions \?\? \[\]/);
  // key 只存浏览器：服务端 actions 不出现 apiKey
  assert.ok(!actionsSrc.includes("apiKey"), "服务端不接收/不落 key");
  // 客户端：微聊直连认领 + 失败交回；空正文诊断换模型不连点；maxTokens 2600
  assert.match(phoneSrc, /claimAiJob\(\{ requestId: sent\.requestId \}\)/);
  assert.match(phoneSrc, /releaseAiJob/);
  assert.match(directAiSrc, /EMPTY_BODY_HINT/);
  assert.match(directAiSrc, /不要连点重试——换个模型再试/);
  assert.match(directAiSrc, /maxTokens: 2600/);
  assert.match(directAiSrc, /finish_reason/);
  // 建议只填输入框不自动发送
  assert.match(appSrc, /onClick=\{\(\) => setInput\(s\)\}/);
  assert.ok(!/suggestion-chip[\s\S]{0,200}sendInput/.test(appSrc), "建议 chip 不触发发送");
  // 输入上限 1000
  assert.match(appSrc, /slice\(0, 1000\)/);
});
