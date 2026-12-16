/**
 * 设置与存档管理纯函数（Wave 7）：删档关联表清单、档位递增、导出摘要形状。
 * 数值/状态仍由 actions 代码结算落库；这里只定口径，便于单测。
 */

/**
 * 带 save_id 列、删档时必须清理的表（删除顺序：子表在前、saves 最后）。
 * 与 schema.ts 逐表核对（19 表）：
 * - assets 无 save_id（全局场景图/头像资产）→ 不删；
 * - story_turns 无 save_id → 经 story_sessions.id 关联单独清理；
 * - 其余 16 张均有 save_id，saves 本身按 id 删。
 */
export const SAVE_SCOPED_TABLES = [
  "ai_effect_ledger",
  "npc_memories",
  "police_cases",
  "notifications",
  "event_log",
  "bills",
  "loans",
  "vehicles",
  "player_schedule",
  "inventory",
  "messages",
  "scene_states",
  "npc_states",
  "ai_requests",
  "story_sessions",
  "players",
] as const;

/** 无 save_id 列、不随删档清理的表及原因 */
export const SAVE_EXEMPT_TABLES: Record<string, string> = {
  assets: "全局资产（场景图/头像/地图），跨存档共享，不删",
  story_turns: "无 save_id，经 story_sessions 关联清理",
};

/** 档位上限（createSave slot 1–20） */
export const MAX_SAVE_SLOT = 20;

/** 新档位 = 已有最大档位 + 1；已满 20 返回 null（客户端提示先删档） */
export function nextSaveSlot(existingSlots: number[]): number | null {
  const max = existingSlots.reduce((m, s) => Math.max(m, s), 0);
  return max >= MAX_SAVE_SLOT ? null : max + 1;
}

export interface ExportSummaryInput {
  saveId: number;
  slot: number;
  saveName: string;
  seed: string;
  adultMode: boolean;
  createdAt: number;
  updatedAt: number;
  playerName: string;
  gender: string;
  age: number;
  money: number;
  energy: number;
  satiety: number;
  mood: number;
  health: number;
  reputation: number;
  gameMinute: number;
  timeText: string;
  currentSceneId: string;
  currentSceneName: string;
  homeSceneName: string;
  metNpcCount: number;
  contactCount: number;
  visitedSceneCount: number;
  vehicleCount: number;
  unpaidBillCount: number;
  unpaidBillAmount: number;
  activeLoanCount: number;
  loanRemaining: number;
  inventoryKinds: number;
  wanted: boolean;
}

/** 导出存档 JSON 摘要（不导出全量 NPC/回合原文；seed 保留供复现世界） */
export function buildExportSummary(input: ExportSummaryInput, exportedAt: number) {
  return {
    format: "linjiang-save-summary",
    version: 1,
    exportedAt,
    save: {
      saveId: input.saveId,
      slot: input.slot,
      name: input.saveName,
      seed: input.seed,
      adultMode: input.adultMode,
      createdAt: input.createdAt,
      updatedAt: input.updatedAt,
    },
    player: {
      name: input.playerName,
      gender: input.gender,
      age: input.age,
      money: input.money,
      energy: input.energy,
      satiety: input.satiety,
      mood: input.mood,
      health: input.health,
      reputation: input.reputation,
      wanted: input.wanted,
    },
    progress: {
      gameMinute: input.gameMinute,
      timeText: input.timeText,
      currentSceneId: input.currentSceneId,
      currentSceneName: input.currentSceneName,
      homeSceneName: input.homeSceneName,
      metNpcCount: input.metNpcCount,
      contactCount: input.contactCount,
      visitedSceneCount: input.visitedSceneCount,
    },
    wallet: {
      money: input.money,
      unpaidBillCount: input.unpaidBillCount,
      unpaidBillAmount: input.unpaidBillAmount,
      activeLoanCount: input.activeLoanCount,
      loanRemaining: input.loanRemaining,
      vehicleCount: input.vehicleCount,
      inventoryKinds: input.inventoryKinds,
    },
  };
}

export type ExportSummary = ReturnType<typeof buildExportSummary>;
