/**
 * Wave48 剧情注册表：正式重点剧情内容后置——本轮一条不写，等用户逐个构思。
 * 正式 525 名重点 NPC 的 plotId 保持 null（npc-roster 物化口径不变）；
 * PLOT_DEFS 为空表，未来挂载剧情时在此登记并把对应 NPC 的 plotId 指向它。
 *
 * 唯一例外是 TEST_PLOT_DEF：非成人向测试剧情，绑核心重点 NPC 林晓雨，
 * 仅当存档测试开关 player.flags.plotTestEnabled=true 时生效（默认关，
 * updateSettings 可开关），用于验证框架全链路；开关关时与正式口径完全一致。
 */
import type { NpcDef } from "./npc-roster.ts";
import type { PlotDef } from "../engine/plot.ts";

/** 正式剧情注册表（内容后置，恒空直至用户构思落地） */
export const PLOT_DEFS: PlotDef[] = [];

export const TEST_PLOT_ID = "plot_test_wave48";
export const TEST_PLOT_NPC_ID = "npc_lin";

/**
 * 测试剧情（非成人向）：初识 → 常来常往（好感+见面次数，晚间轨迹覆写到
 * 城南步行街）→ 一个约定（信任达标后确认卡抉择，奖励 flag）。
 */
export const TEST_PLOT_DEF: PlotDef = {
  id: TEST_PLOT_ID,
  npcId: TEST_PLOT_NPC_ID,
  stages: [
    {
      id: "test_meet",
      title: "初识",
      clue: "刚认识不久，慢慢聊聊看。",
      brief: {
        situation: "你和林晓雨刚认识不久，彼此还在互相了解的阶段。",
        canHappen: "日常闲聊、聊聊近况和各自的生活，气氛轻松自然。",
        cannotHappen: "不要写成已经很熟络或有任何约定，不要提前安排晚间固定见面的桥段。",
        hint: "她偶尔会提起傍晚爱去城南步行街逛逛。",
      },
      conditions: [],
      trigger: { on: ["meet"] },
    },
    {
      id: "test_familiar",
      title: "常来常往",
      clue: "傍晚的城南步行街，好像常能碰见她。",
      brief: {
        situation: "你们已经比较熟了，她傍晚常去城南步行街逛逛，碰见了会停下来聊几句。",
        canHappen: "在步行街偶遇、一起逛逛小店、聊聊最近的烦心事和开心的事。",
        cannotHappen: "不要替玩家许下任何约定，不要写成已经约好固定见面。",
        hint: "她好像有件事想拜托你，又有点不好意思开口。",
      },
      conditions: [
        { kind: "affection", min: 10 },
        { kind: "metCount", min: 2 },
      ],
      trigger: { on: ["talk", "gift"] },
      scheduleOverride: [
        {
          dayMask: 0b1111111,
          from: 19 * 60,
          to: 21 * 60,
          sceneId: "scene_oldtown_chengnan_street",
          activity: "在步行街逛逛",
          private: false,
        },
      ],
    },
    {
      id: "test_promise",
      title: "一个约定",
      clue: "她想拜托你的事，到了该给个答复的时候。",
      brief: {
        situation: "她把想拜托你的事说了出来，你已经给了答复，两人之间多了一份默契。",
        canHappen: "聊聊约定的细节、互相道谢、约下次见面的大概时间。",
        cannotHappen: "不要把约定扩大成超出日常帮忙范围的承诺。",
      },
      conditions: [{ kind: "trust", min: 5 }],
      trigger: { on: ["meet", "talk"] },
      choice: {
        prompt: "她鼓起勇气说想请你帮个忙，你怎么答复？",
        options: [
          { id: "help", label: "答应帮忙", flag: "test_plot_helped" },
          { id: "later", label: "先记下，改天细聊", flag: "test_plot_deferred" },
        ],
      },
      rewards: { flag: "test_plot_done" },
    },
  ],
};

/**
 * 某 NPC 当前挂载的剧情定义：正式注册表按 plotId 查；测试剧情仅开关开启时
 * 对测试 NPC 生效。未成年/普通人恒 null（无剧情接口）。
 */
export function plotDefFor(def: NpcDef | null, plotTestEnabled: boolean): PlotDef | null {
  if (!def || def.age < 18) return null;
  if (def.tier !== "core" && def.tier !== "key") return null;
  if (def.plotId) return PLOT_DEFS.find((p) => p.id === def.plotId && p.npcId === def.id) ?? null;
  if (plotTestEnabled && def.id === TEST_PLOT_NPC_ID) return TEST_PLOT_DEF;
  return null;
}
