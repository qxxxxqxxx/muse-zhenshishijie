/**
 * 装备库（Wave 12）：六槽位 head/torso/legs/feet/weapon/accessory。
 * 口径：普通服饰魅力+1–5、名牌+6–10、奢侈+11–15；鞋敏捷+1–8；
 * 武器攻击+2–20（违禁品标记 contraband）；铠甲/防弹衣防御+8–25；配饰魅力/智力。
 * shopKinds 决定挂靠场景类型（clothing 服装店/shoes 鞋店/hardware 五金/security 安保用品）。
 */
import type { StatKey } from "../engine/stats.ts";

export const EQUIP_SLOTS = ["head", "torso", "legs", "feet", "weapon", "accessory"] as const;
export type EquipSlot = (typeof EQUIP_SLOTS)[number];

export const SLOT_LABELS: Record<EquipSlot, string> = {
  head: "头部",
  torso: "上身",
  legs: "下身",
  feet: "脚部",
  weapon: "左手武器",
  accessory: "右手配饰",
};

export type ShopKind = "clothing" | "shoes" | "hardware" | "security";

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
  attack: number;
  defense: number;
  shopKinds: ShopKind[];
  setId?: string;
  /** 违禁品：正规商店不售（或仅安保用品店凭资质），携带被查有风险（Wave 16 接） */
  contraband?: boolean;
  desc: string;
}

type Row = [
  id: string, name: string, slot: EquipSlot, tier: 1 | 2 | 3 | 4, price: number,
  bonus: Partial<Record<StatKey, number>>, attack: number, defense: number,
  shopKinds: ShopKind[], setId: string, contraband: boolean, desc: string,
];

const ROWS: Row[] = [
  // ---- head（13）----
  ["eq_cap_plain", "纯色鸭舌帽", "head", 1, 39, { charm: 1 }, 0, 0, ["clothing"], "street", false, "街边小店的鸭舌帽，遮阳又百搭。"],
  ["eq_cap_sport", "运动速干帽", "head", 1, 59, { charm: 2, agility: 1 }, 0, 0, ["clothing", "shoes"], "sport", false, "跑步骑行都合适。"],
  ["eq_beanie", "针织毛线帽", "head", 1, 49, { charm: 2 }, 0, 0, ["clothing"], "", false, "冬天保暖，显得人乖。"],
  ["eq_bucket_hat", "渔夫帽", "head", 2, 129, { charm: 4 }, 0, 0, ["clothing"], "street", false, "潮牌渔夫帽，拍照出片。"],
  ["eq_beret", "羊毛贝雷帽", "head", 2, 159, { charm: 5 }, 0, 0, ["clothing"], "", false, "文艺气质拉满。"],
  ["eq_sunglasses", "飞行员墨镜", "head", 2, 199, { charm: 5 }, 0, 0, ["clothing"], "", false, "戴上就不像好惹的。"],
  ["eq_helmet_bike", "骑行头盔", "head", 1, 89, {}, 0, 2, ["hardware"], "", false, "电动车头盔，保命用的。"],
  ["eq_helmet_work", "工地安全帽", "head", 1, 35, {}, 0, 3, ["hardware"], "", false, "黄色安全帽，工地标配。"],
  ["eq_cap_brand", "联名款棒球帽", "head", 3, 499, { charm: 8 }, 0, 0, ["clothing"], "street", false, "限量联名，懂的人一眼认出。"],
  ["eq_hat_fedora", "手工礼帽", "head", 3, 899, { charm: 9 }, 0, 0, ["clothing"], "business", false, "老裁缝手工做的礼帽。"],
  ["eq_helmet_tactical", "战术头盔", "head", 3, 1299, {}, 0, 8, ["security"], "", false, "安保公司配发的防护头盔。"],
  ["eq_hat_luxury", "奢侈品牌渔夫帽", "head", 4, 3900, { charm: 12 }, 0, 0, ["clothing"], "luxury", false, "Logo 不大，价格不小。"],
  ["eq_crown_hairpin", "水晶发冠", "head", 4, 6800, { charm: 15 }, 0, 0, ["clothing"], "luxury", false, "宴会场合的焦点。"],
  // ---- torso（16）----
  ["eq_tee_plain", "纯棉T恤", "torso", 1, 59, { charm: 1 }, 0, 0, ["clothing"], "street", false, "最基础的纯色T恤。"],
  ["eq_shirt_check", "格子衬衫", "torso", 1, 99, { charm: 2 }, 0, 0, ["clothing"], "", false, "程序员同款，胜在干净。"],
  ["eq_hoodie", "连帽卫衣", "torso", 1, 129, { charm: 3 }, 0, 0, ["clothing"], "street", false, "年轻人人手一件。"],
  ["eq_workwear", "工装夹克", "torso", 1, 149, { charm: 2, constitution: 1 }, 0, 1, ["clothing", "hardware"], "", false, "耐磨多兜，干活穿。"],
  ["eq_sport_jacket", "运动外套", "torso", 2, 299, { charm: 4, agility: 2 }, 0, 0, ["clothing", "shoes"], "sport", false, "健身房和晨跑都穿它。"],
  ["eq_knit_sweater", "羊毛针织衫", "torso", 2, 359, { charm: 5 }, 0, 0, ["clothing"], "", false, "柔软显气质。"],
  ["eq_denim_jacket", "牛仔夹克", "torso", 2, 329, { charm: 5 }, 0, 1, ["clothing"], "street", false, "硬朗耐看。"],
  ["eq_blazer", "修身西装外套", "torso", 3, 899, { charm: 8 }, 0, 0, ["clothing"], "business", false, "面试谈事都撑得住场。"],
  ["eq_trench", "长款风衣", "torso", 3, 1199, { charm: 9 }, 0, 0, ["clothing"], "business", false, "走路带风。"],
  ["eq_down_jacket", "高端羽绒服", "torso", 3, 1599, { charm: 7, constitution: 2 }, 0, 1, ["clothing"], "", false, "又轻又暖。"],
  ["eq_protective_vest", "防刺背心", "torso", 2, 680, {}, 0, 10, ["security"], "", false, "安保巡逻配发，防刀刺。"],
  ["eq_bulletproof", "防弹衣", "torso", 4, 4800, { agility: -2 }, 0, 25, ["security"], "", true, "沉甸甸的，普通人买不到。"],
  ["eq_armor_plate", "战术防弹插板背心", "torso", 3, 2600, { agility: -1 }, 0, 18, ["security"], "", true, "插板式，防护拉满。"],
  ["eq_suit_luxury", "定制西装", "torso", 4, 8800, { charm: 13 }, 0, 0, ["clothing"], "luxury", false, "量体裁衣，肩线合身。"],
  ["eq_dress_evening", "晚礼服", "torso", 4, 12800, { charm: 15 }, 0, 0, ["clothing"], "luxury", false, "宴会全场焦点。"],
  ["eq_leather_jacket", "真皮夹克", "torso", 3, 1899, { charm: 8 }, 0, 2, ["clothing"], "", false, "越穿越有味道。"],
  // ---- legs（13）----
  ["eq_jeans_plain", "直筒牛仔裤", "legs", 1, 119, { charm: 2 }, 0, 0, ["clothing"], "street", false, "百搭不出错。"],
  ["eq_sweatpants", "运动束脚裤", "legs", 1, 89, { charm: 1, agility: 1 }, 0, 0, ["clothing"], "sport", false, "舒服到不想脱。"],
  ["eq_shorts", "休闲短裤", "legs", 1, 69, { charm: 1, agility: 1 }, 0, 0, ["clothing"], "", false, "夏天标配。"],
  ["eq_cargo_pants", "工装裤", "legs", 1, 139, { charm: 2 }, 0, 1, ["clothing", "hardware"], "", false, "兜多耐磨。"],
  ["eq_skirt_pleated", "百褶裙", "legs", 2, 199, { charm: 5 }, 0, 0, ["clothing"], "", false, "青春洋溢。"],
  ["eq_trousers_slim", "修身西裤", "legs", 2, 279, { charm: 5 }, 0, 0, ["clothing"], "business", false, "配西装外套正好。"],
  ["eq_jeans_brand", "品牌牛仔裤", "legs", 3, 699, { charm: 8 }, 0, 0, ["clothing"], "street", false, "版型确实不一样。"],
  ["eq_yoga_pants", "高端瑜伽裤", "legs", 3, 599, { charm: 6, agility: 3 }, 0, 0, ["clothing", "shoes"], "sport", false, "健身房里最常见。"],
  ["eq_trousers_tailor", "定制西裤", "legs", 3, 799, { charm: 8 }, 0, 0, ["clothing"], "business", false, "垂感一流。"],
  ["eq_knee_pads_pants", "防摔骑行裤", "legs", 2, 399, {}, 0, 4, ["hardware"], "", false, "膝盖带护具。"],
  ["eq_tactical_pants", "战术裤", "legs", 2, 459, { agility: 1 }, 0, 3, ["security"], "", false, "安保制服下装。"],
  ["eq_skirt_luxury", "设计师长裙", "legs", 4, 4200, { charm: 12 }, 0, 0, ["clothing"], "luxury", false, "走动时裙摆很好看。"],
  ["eq_jeans_luxury", "奢侈品牌牛仔裤", "legs", 4, 3600, { charm: 11 }, 0, 0, ["clothing"], "luxury", false, "水洗工艺讲究。"],
  // ---- feet（13）----
  ["eq_slippers", "人字拖", "feet", 1, 25, { agility: 1 }, 0, 0, ["clothing"], "", false, "下楼买东西够用。"],
  ["eq_canvas_shoes", "帆布鞋", "feet", 1, 99, { charm: 2, agility: 2 }, 0, 0, ["shoes", "clothing"], "street", false, "青春的味道。"],
  ["eq_sneakers_plain", "休闲运动鞋", "feet", 1, 169, { charm: 2, agility: 3 }, 0, 0, ["shoes"], "sport", false, "走一天不累脚。"],
  ["eq_work_boots", "劳保鞋", "feet", 1, 129, { constitution: 1 }, 0, 2, ["hardware"], "", false, "防砸防刺穿。"],
  ["eq_running_shoes", "专业跑鞋", "feet", 2, 499, { agility: 5 }, 0, 0, ["shoes"], "sport", false, "碳板回弹，跑起来带劲。"],
  ["eq_basketball_shoes", "篮球鞋", "feet", 2, 599, { charm: 4, agility: 4 }, 0, 1, ["shoes"], "street", false, "球场和街头都行。"],
  ["eq_leather_shoes", "商务皮鞋", "feet", 2, 459, { charm: 5 }, 0, 0, ["shoes", "clothing"], "business", false, "擦亮了很精神。"],
  ["eq_high_heels", "细高跟鞋", "feet", 2, 399, { charm: 6, agility: -1 }, 0, 0, ["shoes", "clothing"], "", false, "气场强，走路要小心。"],
  ["eq_hiking_boots", "登山靴", "feet", 2, 549, { agility: 2, constitution: 1 }, 0, 3, ["shoes", "hardware"], "", false, "防滑耐磨。"],
  ["eq_running_pro", "竞速碳板跑鞋", "feet", 3, 1299, { agility: 8 }, 0, 0, ["shoes"], "sport", false, "马拉松选手同款。"],
  ["eq_sneakers_limited", "限量联名球鞋", "feet", 3, 1899, { charm: 9, agility: 4 }, 0, 0, ["shoes"], "street", false, "鞋圈硬通货。"],
  ["eq_oxford_luxury", "手工牛津鞋", "feet", 4, 4600, { charm: 12 }, 0, 0, ["shoes"], "luxury", false, "固特异工艺。"],
  ["eq_heels_luxury", "奢侈品牌高跟鞋", "feet", 4, 5900, { charm: 13, agility: -1 }, 0, 0, ["shoes"], "luxury", false, "红底，懂的都懂。"],
  // ---- weapon（14）----
  ["eq_fist_gloves", "拳击手套", "weapon", 1, 119, {}, 3, 0, ["shoes", "hardware"], "sport", false, "练拳用的，护手也增伤。"],
  ["eq_wooden_stick", "实木短棍", "weapon", 1, 45, {}, 4, 0, ["hardware"], "", false, "掂着顺手。"],
  ["eq_kitchen_knife", "菜刀", "weapon", 1, 69, {}, 6, 0, ["hardware"], "", false, "厨房里的，锋利。"],
  ["eq_baseball_bat", "棒球棍", "weapon", 1, 149, {}, 7, 0, ["shoes", "hardware"], "", false, "铝合金的，挥起来呼呼响。"],
  ["eq_wrench", "大号扳手", "weapon", 1, 59, {}, 5, 0, ["hardware"], "", false, "修车工具，沉。"],
  ["eq_steel_pipe", "钢管", "weapon", 1, 39, {}, 6, 0, ["hardware"], "", false, "工地边捡的规格。"],
  ["eq_baton", "安保甩棍", "weapon", 2, 199, {}, 9, 0, ["security"], "", true, "甩开一米长，安保标配。"],
  ["eq_pepper_spray", "防狼喷雾", "weapon", 2, 89, {}, 5, 0, ["security"], "", true, "喷眼睛，争取逃跑时间。"],
  ["eq_stun_gun", "电击器", "weapon", 3, 599, {}, 12, 0, ["security"], "", true, "噼啪作响，违禁品。"],
  ["eq_folding_knife_pro", "战术折刀", "weapon", 2, 329, {}, 10, 0, ["hardware"], "", true, "开刃锋利，携带需谨慎。"],
  ["eq_machete", "开山刀", "weapon", 2, 259, {}, 13, 0, ["hardware"], "", true, "砍柴开路用的。"],
  ["eq_nunchaku", "双节棍", "weapon", 2, 159, { agility: 1 }, 11, 0, ["shoes", "hardware"], "", true, "耍不好先打自己。"],
  ["eq_katana_display", "工艺武士刀", "weapon", 3, 1999, { charm: 4 }, 16, 0, ["hardware"], "", true, "未开刃工艺品，但分量足。"],
  ["eq_crossbow", "复合弩", "weapon", 4, 3800, {}, 20, 0, ["security"], "", true, "远程大杀器，绝对违禁。"],
  // ---- accessory（14）----
  ["eq_bracelet_beads", "木珠手串", "accessory", 1, 49, { charm: 1 }, 0, 0, ["clothing"], "", false, "盘着玩。"],
  ["eq_watch_electronic", "电子表", "accessory", 1, 79, { intelligence: 1 }, 0, 0, ["clothing", "hardware"], "", false, "看时间够用。"],
  ["eq_glasses_plain", "黑框眼镜", "accessory", 1, 129, { intelligence: 2, charm: 1 }, 0, 0, ["clothing"], "", false, "显得斯文。"],
  ["eq_necklace_silver", "银项链", "accessory", 2, 299, { charm: 4 }, 0, 0, ["clothing"], "", false, "简约百搭。"],
  ["eq_watch_sport", "运动手表", "accessory", 2, 699, { agility: 2, constitution: 1 }, 0, 0, ["shoes", "clothing"], "sport", false, "测心率记步数。"],
  ["eq_ring_plain", "素圈戒指", "accessory", 2, 399, { charm: 4 }, 0, 0, ["clothing"], "", false, "低调有品。"],
  ["eq_earbuds", "降噪耳机", "accessory", 2, 899, { intelligence: 2, charm: 2 }, 0, 0, ["clothing", "hardware"], "", false, "世界清净了。"],
  ["eq_watch_mechanical", "机械表", "accessory", 3, 2999, { charm: 8 }, 0, 0, ["clothing"], "business", false, "男人的门面。"],
  ["eq_glasses_brand", "品牌光学眼镜", "accessory", 3, 1299, { intelligence: 4, charm: 4 }, 0, 0, ["clothing"], "business", false, "镜框质感好。"],
  ["eq_bracelet_gold", "金手镯", "accessory", 3, 6800, { charm: 9 }, 0, 0, ["clothing"], "", false, "保值又显贵气。"],
  ["eq_necklace_pearl", "珍珠项链", "accessory", 3, 2400, { charm: 9 }, 0, 0, ["clothing"], "", false, "温润优雅。"],
  ["eq_watch_luxury", "奢侈品牌腕表", "accessory", 4, 58000, { charm: 15 }, 0, 0, ["clothing"], "luxury", false, "一辆车戴在手上。"],
  ["eq_ring_diamond", "钻戒", "accessory", 4, 32000, { charm: 14 }, 0, 0, ["clothing"], "luxury", false, "克拉数不小。"],
  ["eq_smart_ring", "智能戒指", "accessory", 3, 1999, { intelligence: 3, constitution: 1 }, 0, 0, ["hardware", "clothing"], "", false, "监测睡眠心率。"],
];

export const EQUIPMENT: Record<string, EquipmentDef> = Object.fromEntries(
  ROWS.map(([id, name, slot, tier, price, bonus, attack, defense, shopKinds, setId, contraband, desc]) => [
    id,
    {
      id, name, slot, tier, price,
      durabilityMax: 60 + tier * 20,
      bonus, attack, defense, shopKinds,
      ...(setId ? { setId } : {}),
      ...(contraband ? { contraband: true } : {}),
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
