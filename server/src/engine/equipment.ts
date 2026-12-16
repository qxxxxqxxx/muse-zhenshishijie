/**
 * 装备引擎（Wave 12）：纯函数——穿戴汇总/套装、商店挂靠、拾取点、入室偷窃 loot、维修价。
 * 落库与治安链编排在 actions.ts。
 */
import {
  EQUIPMENT_LIST,
  EQUIP_SETS,
  equipmentOf,
  type EquipmentDef,
  type EquipSlot,
  type ShopKind,
} from "../content/equipment.ts";
import { STAT_KEYS, type FiveStats } from "./stats.ts";
import { mix32 } from "./rng.ts";

export interface EquippedInstance {
  slot: EquipSlot;
  itemId: string;
  durability: number;
}

export interface EquipSummary {
  bonus: FiveStats;
  attack: number;
  defense: number;
  activeSets: Array<{ setId: string; name: string; count: number }>;
}

/** 穿戴汇总：耐久为 0 的装备不生效；同套装 ≥3 件触发套装加成。 */
export function summarizeEquipment(equipped: EquippedInstance[]): EquipSummary {
  const bonus: FiveStats = { strength: 0, agility: 0, constitution: 0, charm: 0, intelligence: 0 };
  let attack = 0;
  let defense = 0;
  const setCounts = new Map<string, number>();
  for (const inst of equipped) {
    const def = equipmentOf(inst.itemId);
    if (!def || inst.durability <= 0) continue;
    for (const key of STAT_KEYS) bonus[key] += def.bonus[key] ?? 0;
    attack += def.attack;
    defense += def.defense;
    if (def.setId) setCounts.set(def.setId, (setCounts.get(def.setId) ?? 0) + 1);
  }
  const activeSets: EquipSummary["activeSets"] = [];
  for (const [setId, count] of setCounts) {
    const set = EQUIP_SETS[setId];
    if (!set || count < 3) continue;
    for (const key of STAT_KEYS) bonus[key] += set.bonus[key] ?? 0;
    activeSets.push({ setId, name: set.name, count });
  }
  return { bonus, attack, defense, activeSets };
}

export function effectiveStats(base: FiveStats, summary: EquipSummary): FiveStats {
  const out = {} as FiveStats;
  for (const key of STAT_KEYS) out[key] = Math.max(1, base[key] + summary.bonus[key]);
  return out;
}

/** 场景类型 → 商店种类（服装店/鞋店/五金/安保用品挂靠现有场景类型） */
const SCENE_SHOP_KINDS: Record<string, ShopKind[]> = {
  mall: ["clothing", "shoes", "security"],
  mall_floor: ["clothing", "shoes"],
  commercial_street: ["clothing", "shoes", "hardware"],
  compound_shop: ["clothing", "hardware"],
  supermarket: ["clothing", "shoes", "hardware"],
  convenience_store: ["clothing"],
  stadium: ["shoes"],
  factory: ["hardware"],
  logistics: ["hardware"],
  property_center: ["security"],
  gov: ["security"],
};

/** 片区可售最高档位：市中心/滨江奢侈品，乡镇只有普通货 */
const DISTRICT_TIER_CAP: Record<string, number> = {
  downtown: 4,
  binjiang: 4,
  oldtown: 3,
  university: 3,
  anping: 2,
  linjiangtown: 2,
  liuxi: 1,
};

export function shopKindsAtScene(sceneType: string): ShopKind[] {
  return SCENE_SHOP_KINDS[sceneType] ?? [];
}

/** 当前场景可买装备：按商店种类+片区档位过滤；违禁品仅安保用品店售。 */
export function equipmentStockAt(sceneType: string, districtId: string): EquipmentDef[] {
  const kinds = shopKindsAtScene(sceneType);
  if (kinds.length === 0) return [];
  const cap = DISTRICT_TIER_CAP[districtId] ?? 2;
  return EQUIPMENT_LIST.filter(
    (d) =>
      d.tier <= cap &&
      d.shopKinds.some((k) => kinds.includes(k)) &&
      (!d.contraband || kinds.includes("security") || d.shopKinds.includes("hardware")),
  ).sort((a, b) => a.slot.localeCompare(b.slot) || a.price - b.price);
}

export function canRepairAt(sceneType: string): boolean {
  return ["mall", "mall_floor", "commercial_street", "compound_shop", "supermarket", "factory", "logistics"].includes(sceneType);
}

/** 维修价：缺耐久比例 × 价格 × 30%，最低 10 元；满耐久 0。 */
export function repairCost(def: EquipmentDef, durability: number): number {
  const missing = Math.max(0, def.durabilityMax - durability);
  if (missing === 0) return 0;
  return Math.max(10, Math.ceil((missing / def.durabilityMax) * def.price * 0.3));
}

// ---- 拾取点：公园长椅/垃圾桶/遗失物，确定性刷新 ----
export const PICKUP_SCENE_TYPES = new Set([
  "park", "plaza", "alley", "residential_corner", "bus_stop", "campus_path", "stadium",
]);
export const PICKUP_CYCLE_DAYS = 3;

const PICKUP_POOL = EQUIPMENT_LIST.filter((d) => d.tier === 1 && d.slot !== "weapon" && !d.contraband);

/** 拾取点本周期 loot：同场景同周期恒定，周期 = floor(day/3)。无 loot 返回 null（约三成空）。 */
export function pickupLootAt(seed: string, sceneId: string, day: number): { cycle: number; item: EquipmentDef } | null {
  const cycle = Math.floor(day / PICKUP_CYCLE_DAYS);
  const roll = mix32(seed, "pickup", sceneId, cycle);
  if (roll % 10 < 3) return null;
  return { cycle, item: PICKUP_POOL[roll % PICKUP_POOL.length]! };
}

// ---- 入室偷窃：他人家衣物装备 loot ----
const STEAL_POOL = EQUIPMENT_LIST.filter(
  (d) => d.tier >= 1 && d.tier <= 3 && (d.slot === "head" || d.slot === "torso" || d.slot === "legs" || d.slot === "accessory") && !d.contraband,
);

/** 偷窃 loot：同场景同日恒定 1 件（衣物/配饰为主），耐久 40–90%。 */
export function stealLootAt(seed: string, sceneId: string, day: number): { item: EquipmentDef; durability: number } {
  const roll = mix32(seed, "steal", sceneId, day);
  const item = STEAL_POOL[roll % STEAL_POOL.length]!;
  const durability = Math.round(item.durabilityMax * (0.4 + (roll % 51) / 100));
  return { item, durability };
}

/** 目击者数：白天（7–22 点）0–2 人，夜里多半没人。确定性种子。 */
export function stealWitnessCount(seed: string, sceneId: string, gameMinute: number): number {
  const hour = Math.floor((gameMinute % 1440) / 60);
  const roll = mix32(seed, "steal-witness", sceneId, gameMinute) % 100;
  if (hour >= 7 && hour < 22) return roll < 45 ? 0 : roll < 80 ? 1 : 2;
  return roll < 85 ? 0 : 1;
}

/** 锻炼场景：体育场/公园/广场，或名字带健身/体育/运动。 */
export function exerciseAt(sceneType: string, sceneName: string): { ok: boolean; gym: boolean } {
  const gym = /健身|体育馆|运动馆/.test(sceneName);
  const ok = gym || ["stadium", "park", "plaza"].includes(sceneType);
  return { ok, gym };
}
