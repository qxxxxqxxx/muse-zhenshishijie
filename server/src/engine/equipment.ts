/**
 * 装备引擎（Wave 12，Wave46 瘦身）：纯函数——服饰配饰穿戴汇总/套装、商店挂靠、维修价。
 * 武器/攻防/拾取/偷窃已删除。落库编排在 actions.ts。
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

export interface EquippedInstance {
  slot: EquipSlot;
  itemId: string;
  durability: number;
}

export interface EquipSummary {
  bonus: FiveStats;
  activeSets: Array<{ setId: string; name: string; count: number }>;
}

/** 穿戴汇总：耐久为 0 的装备不生效；同套装 ≥3 件触发套装加成。 */
export function summarizeEquipment(equipped: EquippedInstance[]): EquipSummary {
  const bonus: FiveStats = { strength: 0, agility: 0, constitution: 0, charm: 0, intelligence: 0 };
  const setCounts = new Map<string, number>();
  for (const inst of equipped) {
    const def = equipmentOf(inst.itemId);
    if (!def || inst.durability <= 0) continue;
    for (const key of STAT_KEYS) bonus[key] += def.bonus[key] ?? 0;
    if (def.setId) setCounts.set(def.setId, (setCounts.get(def.setId) ?? 0) + 1);
  }
  const activeSets: EquipSummary["activeSets"] = [];
  for (const [setId, count] of setCounts) {
    const set = EQUIP_SETS[setId];
    if (!set || count < 3) continue;
    for (const key of STAT_KEYS) bonus[key] += set.bonus[key] ?? 0;
    activeSets.push({ setId, name: set.name, count });
  }
  return { bonus, activeSets };
}

export function effectiveStats(base: FiveStats, summary: EquipSummary): FiveStats {
  const out = {} as FiveStats;
  for (const key of STAT_KEYS) out[key] = Math.max(1, base[key] + summary.bonus[key]);
  return out;
}

/** 场景类型 → 商店种类（服装店/鞋店/五金挂靠现有场景类型） */
const SCENE_SHOP_KINDS: Record<string, ShopKind[]> = {
  mall: ["clothing", "shoes"],
  commercial_street: ["clothing", "shoes", "hardware"],
  compound_shop: ["clothing", "hardware"],
  supermarket: ["clothing", "shoes", "hardware"],
  convenience_store: ["clothing"],
  stadium: ["shoes"],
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

/** 当前场景可买服饰配饰：按商店种类+片区档位过滤。 */
export function equipmentStockAt(sceneType: string, districtId: string): EquipmentDef[] {
  const kinds = shopKindsAtScene(sceneType);
  if (kinds.length === 0) return [];
  const cap = DISTRICT_TIER_CAP[districtId] ?? 2;
  return EQUIPMENT_LIST.filter(
    (d) => d.tier <= cap && d.shopKinds.some((k) => kinds.includes(k)),
  ).sort((a, b) => a.slot.localeCompare(b.slot) || a.price - b.price);
}

export function canRepairAt(sceneType: string): boolean {
  return ["mall", "commercial_street", "compound_shop", "supermarket", "factory", "factory_zone", "logistics", "logistics_zone"].includes(sceneType);
}

/** 维修价：缺耐久比例 × 价格 × 30%，最低 10 元；满耐久 0。 */
export function repairCost(def: EquipmentDef, durability: number): number {
  const missing = Math.max(0, def.durabilityMax - durability);
  if (missing === 0) return 0;
  return Math.max(10, Math.ceil((missing / def.durabilityMax) * def.price * 0.3));
}

/** 锻炼场景：体育场/公园/广场，或名字带健身/体育/运动。 */
export function exerciseAt(sceneType: string, sceneName: string): { ok: boolean; gym: boolean } {
  const gym = /健身|体育馆|运动馆/.test(sceneName);
  const ok = gym || ["stadium", "park", "plaza"].includes(sceneType);
  return { ok, gym };
}
