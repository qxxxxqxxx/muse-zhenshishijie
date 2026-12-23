/**
 * 装备库（Wave 12，Wave46 瘦身）：五槽位 head/torso/legs/feet/accessory，
 * 只保留服饰配饰等生活物品；武器槽、违禁商品、攻防属性已删除。
 * 口径：普通服饰魅力+1–5、名牌+6–10、奢侈+11–15；鞋敏捷+1–8；配饰魅力/智力。
 * shopKinds 决定挂靠场景类型（clothing 服装店/shoes 鞋店/hardware 五金）。
 */
import type { StatKey } from "../engine/stats.ts";

export const EQUIP_SLOTS = ["head", "torso", "legs", "feet", "accessory"] as const;
export type EquipSlot = (typeof EQUIP_SLOTS)[number];

export const SLOT_LABELS: Record<EquipSlot, string> = {
  head: "头部",
  torso: "上身",
  legs: "下身",
  feet: "脚部",
  accessory: "配饰",
};

export type ShopKind = "clothing" | "shoes" | "hardware";

export interface EquipmentDef {
  id: string;
  name: string;
  slot: EquipSlot;
  /** 1 普通 / 2 名牌 / 3 高端 / 4 奢侈·专业 */
  tier: 1 | 2 | 3 | 4;
  price: number;
  durabilityMax: number;
  /** 五维加成（魅力/敏捷/智力/力量/体质） */
  bonus: Partial<Record<StatKey, number>>;
  shopKinds: ShopKind[];
  setId?: string;
  desc: string;
}

type Row = [
  id: string, name: string, slot: EquipSlot, tier: 1 | 2 | 3 | 4, price: number,
  bonus: Partial<Record<StatKey, number>>,
  shopKinds: ShopKind[], setId: string, desc: string,
];

const ROWS: Row[] = [
  // ---- head（13）----
  ["eq_cap_plain", "纯色鸭舌帽", "head", 1, 39, { charm: 1 }, ["clothing"], "street", "街边小店的鸭舌帽，遮阳又百搭。"],
  ["eq_cap_sport", "运动速干帽", "head", 1, 59, { charm: 2, agility: 1 }, ["clothing", "shoes"], "sport", "跑步骑行都合适。"],
  ["eq_beanie", "针织毛线帽", "head", 1, 49, { charm: 2 }, ["clothing"], "", "冬天保暖，显得人乖。"],
  ["eq_bucket_hat", "渔夫帽", "head", 2, 129, { charm: 4 }, ["clothing"], "street", "潮牌渔夫帽，拍照出片。"],
  ["eq_beret", "羊毛贝雷帽", "head", 2, 159, { charm: 5 }, ["clothing"], "", "文艺气质拉满。"],
  ["eq_sunglasses", "飞行员墨镜", "head", 2, 199, { charm: 5 }, ["clothing"], "", "戴上就不像好惹的。"],
  ["eq_helmet_bike", "骑行头盔", "head", 1, 89, { constitution: 1 }, ["hardware"], "", "电动车头盔，保命用的。"],
  ["eq_helmet_work", "工地安全帽", "head", 1, 35, { constitution: 1 }, ["hardware"], "", "黄色安全帽，工地标配。"],
  ["eq_cap_brand", "联名款棒球帽", "head", 3, 499, { charm: 8 }, ["clothing"], "street", "限量联名，懂的人一眼认出。"],
  ["eq_hat_fedora", "手工礼帽", "head", 3, 899, { charm: 9 }, ["clothing"], "business", "老裁缝手工做的礼帽。"],
  ["eq_hat_luxury", "奢侈品牌渔夫帽", "head", 4, 3900, { charm: 12 }, ["clothing"], "luxury", "Logo 不大，价格不小。"],
  ["eq_crown_hairpin", "水晶发冠", "head", 4, 6800, { charm: 15 }, ["clothing"], "luxury", "宴会场合的焦点。"],
  // ---- torso（16）----
  ["eq_tee_plain", "纯棉T恤", "torso", 1, 59, { charm: 1 }, ["clothing"], "street", "最基础的纯色T恤。"],
  ["eq_shirt_check", "格子衬衫", "torso", 1, 99, { charm: 2 }, ["clothing"], "", "程序员同款，胜在干净。"],
  ["eq_hoodie", "连帽卫衣", "torso", 1, 129, { charm: 3 }, ["clothing"], "street", "年轻人人手一件。"],
  ["eq_workwear", "工装夹克", "torso", 1, 149, { charm: 2, constitution: 1 }, ["clothing", "hardware"], "", "耐磨多兜，干活穿。"],
  ["eq_sport_jacket", "运动外套", "torso", 2, 299, { charm: 4, agility: 2 }, ["clothing", "shoes"], "sport", "健身房和晨跑都穿它。"],
  ["eq_knit_sweater", "羊毛针织衫", "torso", 2, 359, { charm: 5 }, ["clothing"], "", "柔软显气质。"],
  ["eq_denim_jacket", "牛仔夹克", "torso", 2, 329, { charm: 5 }, ["clothing"], "street", "硬朗耐看。"],
  ["eq_blazer", "修身西装外套", "torso", 3, 899, { charm: 8 }, ["clothing"], "business", "面试谈事都撑得住场。"],
  ["eq_trench", "长款风衣", "torso", 3, 1199, { charm: 9 }, ["clothing"], "business", "走路带风。"],
  ["eq_down_jacket", "高端羽绒服", "torso", 3, 1599, { charm: 7, constitution: 2 }, ["clothing"], "", "又轻又暖。"],
  ["eq_suit_luxury", "定制西装", "torso", 4, 8800, { charm: 13 }, ["clothing"], "luxury", "量体裁衣，肩线合身。"],
  ["eq_dress_evening", "晚礼服", "torso", 4, 12800, { charm: 15 }, ["clothing"], "luxury", "宴会全场焦点。"],
  ["eq_leather_jacket", "真皮夹克", "torso", 3, 1899, { charm: 8 }, ["clothing"], "", "越穿越有味道。"],
  // ---- legs（13）----
  ["eq_jeans_plain", "直筒牛仔裤", "legs", 1, 119, { charm: 2 }, ["clothing"], "street", "百搭不出错。"],
  ["eq_sweatpants", "运动束脚裤", "legs", 1, 89, { charm: 1, agility: 1 }, ["clothing"], "sport", "舒服到不想脱。"],
  ["eq_shorts", "休闲短裤", "legs", 1, 69, { charm: 1, agility: 1 }, ["clothing"], "", "夏天标配。"],
  ["eq_cargo_pants", "工装裤", "legs", 1, 139, { charm: 2 }, ["clothing", "hardware"], "", "兜多耐磨。"],
  ["eq_skirt_pleated", "百褶裙", "legs", 2, 199, { charm: 5 }, ["clothing"], "", "青春洋溢。"],
  ["eq_trousers_slim", "修身西裤", "legs", 2, 279, { charm: 5 }, ["clothing"], "business", "配西装外套正好。"],
  ["eq_jeans_brand", "品牌牛仔裤", "legs", 3, 699, { charm: 8 }, ["clothing"], "street", "版型确实不一样。"],
  ["eq_yoga_pants", "高端瑜伽裤", "legs", 3, 599, { charm: 6, agility: 3 }, ["clothing", "shoes"], "sport", "健身房里最常见。"],
  ["eq_trousers_tailor", "定制西裤", "legs", 3, 799, { charm: 8 }, ["clothing"], "business", "垂感一流。"],
  ["eq_knee_pads_pants", "防摔骑行裤", "legs", 2, 399, { constitution: 1 }, ["hardware"], "", "膝盖带护具。"],
  ["eq_skirt_luxury", "设计师长裙", "legs", 4, 4200, { charm: 12 }, ["clothing"], "luxury", "走动时裙摆很好看。"],
  ["eq_jeans_luxury", "奢侈品牌牛仔裤", "legs", 4, 3600, { charm: 11 }, ["clothing"], "luxury", "水洗工艺讲究。"],
  // ---- feet（13）----
  ["eq_slippers", "人字拖", "feet", 1, 25, { agility: 1 }, ["clothing"], "", "下楼买东西够用。"],
  ["eq_canvas_shoes", "帆布鞋", "feet", 1, 99, { charm: 2, agility: 2 }, ["shoes", "clothing"], "street", "青春的味道。"],
  ["eq_sneakers_plain", "休闲运动鞋", "feet", 1, 169, { charm: 2, agility: 3 }, ["shoes"], "sport", "走一天不累脚。"],
  ["eq_work_boots", "劳保鞋", "feet", 1, 129, { constitution: 1 }, ["hardware"], "", "防砸防刺穿。"],
  ["eq_running_shoes", "专业跑鞋", "feet", 2, 499, { agility: 5 }, ["shoes"], "sport", "碳板回弹，跑起来带劲。"],
  ["eq_basketball_shoes", "篮球鞋", "feet", 2, 599, { charm: 4, agility: 4 }, ["shoes"], "street", "球场和街头都行。"],
  ["eq_leather_shoes", "商务皮鞋", "feet", 2, 459, { charm: 5 }, ["shoes", "clothing"], "business", "擦亮了很精神。"],
  ["eq_high_heels", "细高跟鞋", "feet", 2, 399, { charm: 6, agility: -1 }, ["shoes", "clothing"], "", "气场强，走路要小心。"],
  ["eq_hiking_boots", "登山靴", "feet", 2, 549, { agility: 2, constitution: 1 }, ["shoes", "hardware"], "", "防滑耐磨。"],
  ["eq_running_pro", "竞速碳板跑鞋", "feet", 3, 1299, { agility: 8 }, ["shoes"], "sport", "马拉松选手同款。"],
  ["eq_sneakers_limited", "限量联名球鞋", "feet", 3, 1899, { charm: 9, agility: 4 }, ["shoes"], "street", "鞋圈硬通货。"],
  ["eq_oxford_luxury", "手工牛津鞋", "feet", 4, 4600, { charm: 12 }, ["shoes"], "luxury", "固特异工艺。"],
  ["eq_heels_luxury", "奢侈品牌高跟鞋", "feet", 4, 5900, { charm: 13, agility: -1 }, ["shoes"], "luxury", "红底，懂的都懂。"],
  // ---- accessory（14）----
  ["eq_bracelet_beads", "木珠手串", "accessory", 1, 49, { charm: 1 }, ["clothing"], "", "盘着玩。"],
  ["eq_watch_electronic", "电子表", "accessory", 1, 79, { intelligence: 1 }, ["clothing", "hardware"], "", "看时间够用。"],
  ["eq_glasses_plain", "黑框眼镜", "accessory", 1, 129, { intelligence: 2, charm: 1 }, ["clothing"], "", "显得斯文。"],
  ["eq_necklace_silver", "银项链", "accessory", 2, 299, { charm: 4 }, ["clothing"], "", "简约百搭。"],
  ["eq_watch_sport", "运动手表", "accessory", 2, 699, { agility: 2, constitution: 1 }, ["shoes", "clothing"], "sport", "测心率记步数。"],
  ["eq_ring_plain", "素圈戒指", "accessory", 2, 399, { charm: 4 }, ["clothing"], "", "低调有品。"],
  ["eq_earbuds", "降噪耳机", "accessory", 2, 899, { intelligence: 2, charm: 2 }, ["clothing", "hardware"], "", "世界清净了。"],
  ["eq_watch_mechanical", "机械表", "accessory", 3, 2999, { charm: 8 }, ["clothing"], "business", "男人的门面。"],
  ["eq_glasses_brand", "品牌光学眼镜", "accessory", 3, 1299, { intelligence: 4, charm: 4 }, ["clothing"], "business", "镜框质感好。"],
  ["eq_bracelet_gold", "金手镯", "accessory", 3, 6800, { charm: 9 }, ["clothing"], "", "保值又显贵气。"],
  ["eq_necklace_pearl", "珍珠项链", "accessory", 3, 2400, { charm: 9 }, ["clothing"], "", "温润优雅。"],
  ["eq_watch_luxury", "奢侈品牌腕表", "accessory", 4, 58000, { charm: 15 }, ["clothing"], "luxury", "一辆车戴在手上。"],
  ["eq_ring_diamond", "钻戒", "accessory", 4, 32000, { charm: 14 }, ["clothing"], "luxury", "克拉数不小。"],
  ["eq_smart_ring", "智能戒指", "accessory", 3, 1999, { intelligence: 3, constitution: 1 }, ["hardware", "clothing"], "", "监测睡眠心率。"],
];

export const EQUIPMENT: Record<string, EquipmentDef> = Object.fromEntries(
  ROWS.map(([id, name, slot, tier, price, bonus, shopKinds, setId, desc]) => [
    id,
    {
      id, name, slot, tier, price,
      durabilityMax: 60 + tier * 20,
      bonus, shopKinds,
      ...(setId ? { setId } : {}),
      desc,
    } satisfies EquipmentDef,
  ]),
);

export const EQUIPMENT_LIST: EquipmentDef[] = Object.values(EQUIPMENT);

export function equipmentOf(itemId: string): EquipmentDef | null {
  return EQUIPMENT[itemId] ?? null;
}

/** 套装：同系列穿满 3 件触发小加成 */
export const EQUIP_SETS: Record<string, { name: string; bonus: Partial<Record<StatKey, number>> }> = {
  street: { name: "街头潮流", bonus: { charm: 2 } },
  business: { name: "商务精英", bonus: { charm: 2, intelligence: 1 } },
  sport: { name: "运动达人", bonus: { agility: 2, constitution: 1 } },
  luxury: { name: "奢华名流", bonus: { charm: 3 } },
};
