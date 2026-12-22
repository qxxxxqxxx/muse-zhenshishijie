/**
 * 物品目录（背包 / 随身物 / 可交互道具的最小种子表）。
 * 背包里存 itemId；进入剧情时由 world 构建器映射成 WorldObject（带别名与标签，供解析与规则卡判定）。
 */
export interface ItemDef {
  id: string;
  name: string;
  aliases?: string[];
  type: string;
  tags: string[];
  /** 是否是可造成伤害/威胁的武器（规则卡按标签「武器」判断，这里是提示字段） */
  desc?: string;
}

export const ITEMS: Record<string, ItemDef> = {
  item_folding_knife: {
    id: "item_folding_knife",
    name: "折叠刀",
    aliases: ["刀", "刀子", "小刀"],
    type: "tool",
    tags: ["武器", "刀具", "可拿"],
    desc: "一把巴掌长的折叠刀，平时放在口袋里。",
  },
  item_umbrella: {
    id: "item_umbrella",
    name: "折叠伞",
    aliases: ["伞", "雨伞"],
    type: "daily",
    tags: ["可拿", "雨具"],
  },
  item_milk_tea: {
    id: "item_milk_tea",
    name: "奶茶",
    aliases: ["奶茶", "饮料"],
    type: "food",
    tags: ["可拿", "食物", "饮料"],
  },
  item_phone: {
    id: "item_phone",
    name: "手机",
    aliases: ["手机", "电话"],
    type: "device",
    tags: ["可拿", "电子"],
  },
  item_wallet: {
    id: "item_wallet",
    name: "钱包",
    aliases: ["钱包"],
    type: "daily",
    tags: ["可拿"],
  },
  item_notebook: {
    id: "item_notebook",
    name: "笔记本",
    aliases: ["本子", "笔记本"],
    type: "book",
    tags: ["可拿", "纸品"],
  },
  item_parttime_vest: {
    id: "item_parttime_vest",
    name: "兼职马甲",
    aliases: ["马甲", "工服"],
    type: "clothing",
    tags: ["可穿戴"],
  },
  // Wave 37 礼物（买入背包，当面送出）
  item_gift_snack_box: {
    id: "item_gift_snack_box",
    name: "零食大礼包",
    aliases: ["零食大礼包", "礼物"],
    type: "gift",
    tags: ["礼物", "可拿"],
    desc: "送人的礼物，买入背包后当面送出。",
  },
  item_gift_book: {
    id: "item_gift_book",
    name: "畅销小说",
    aliases: ["畅销小说", "礼物"],
    type: "gift",
    tags: ["礼物", "可拿"],
    desc: "送人的礼物，买入背包后当面送出。",
  },
  item_gift_plush: {
    id: "item_gift_plush",
    name: "毛绒玩偶",
    aliases: ["毛绒玩偶", "礼物"],
    type: "gift",
    tags: ["礼物", "可拿"],
    desc: "送人的礼物，买入背包后当面送出。",
  },
  item_gift_flowers: {
    id: "item_gift_flowers",
    name: "鲜花束",
    aliases: ["鲜花束", "礼物"],
    type: "gift",
    tags: ["礼物", "可拿"],
    desc: "送人的礼物，买入背包后当面送出。",
  },
  item_gift_tea_set: {
    id: "item_gift_tea_set",
    name: "茶具礼盒",
    aliases: ["茶具礼盒", "礼物"],
    type: "gift",
    tags: ["礼物", "可拿"],
    desc: "送人的礼物，买入背包后当面送出。",
  },
  item_gift_game_card: {
    id: "item_gift_game_card",
    name: "游戏点卡",
    aliases: ["游戏点卡", "礼物"],
    type: "gift",
    tags: ["礼物", "可拿"],
    desc: "送人的礼物，买入背包后当面送出。",
  },
  item_gift_perfume: {
    id: "item_gift_perfume",
    name: "淡香水",
    aliases: ["淡香水", "礼物"],
    type: "gift",
    tags: ["礼物", "可拿"],
    desc: "送人的礼物，买入背包后当面送出。",
  },
  item_gift_watch: {
    id: "item_gift_watch",
    name: "腕表",
    aliases: ["腕表", "礼物"],
    type: "gift",
    tags: ["礼物", "可拿"],
    desc: "送人的礼物，买入背包后当面送出。",
  },
  // Wave 14 创业物资（buyItem 通用购买，价格/售卖场景见 WORK_ITEMS）
  item_computer: {
    id: "item_computer",
    name: "电脑",
    aliases: ["电脑", "笔记本电脑"],
    type: "device",
    tags: ["电子", "创业物资"],
    desc: "一台能办公的电脑，电商/编程/数据/AI 创业必备。",
  },
  item_tricycle: {
    id: "item_tricycle",
    name: "电动三轮车",
    aliases: ["三轮车", "电动三轮车"],
    type: "vehicle",
    tags: ["创业物资"],
    desc: "摆摊拉货的电动三轮车。",
  },
  item_stall_equipment: {
    id: "item_stall_equipment",
    name: "摆摊设备",
    aliases: ["摆摊设备", "灶具", "保温箱"],
    type: "equipment",
    tags: ["创业物资"],
    desc: "灶具、保温箱、折叠桌和招牌，摆摊全套。",
  },
  item_business_equipment: {
    id: "item_business_equipment",
    name: "经营设备",
    aliases: ["经营设备", "工具", "器械"],
    type: "equipment",
    tags: ["创业物资"],
    desc: "开店/接活要用的专业工具与器械。",
  },
};

/** Wave 14 可购买物资：价格 + 售卖场景 type（buyItem 校验当前场景） */
export interface WorkItemDef {
  itemId: string;
  name: string;
  price: number;
  shopSceneTypes: string[];
  hint: string;
}

export const WORK_ITEMS: Record<string, WorkItemDef> = {
  item_computer: {
    itemId: "item_computer",
    name: "电脑",
    price: 4500,
    shopSceneTypes: ["mall", "mall_floor", "compound_shop", "commercial_street", "office_lobby"],
    hint: "去商场/商业街电子店买电脑（¥4500）。",
  },
  item_tricycle: {
    itemId: "item_tricycle",
    name: "电动三轮车",
    price: 3200,
    shopSceneTypes: ["commercial_street", "compound_shop", "parking_lot", "supermarket"],
    hint: "去商业街/停车场附近车行买电动三轮车（¥3200）。",
  },
  item_stall_equipment: {
    itemId: "item_stall_equipment",
    name: "摆摊设备",
    price: 1800,
    shopSceneTypes: ["mall", "mall_floor", "compound_shop", "commercial_street", "supermarket"],
    hint: "去商场/商业街五金店买摆摊设备（¥1800）。",
  },
  item_gift_snack_box: {
    itemId: "item_gift_snack_box",
    name: "零食大礼包",
    price: 68,
    shopSceneTypes: ["mall", "mall_floor", "compound_shop", "commercial_street", "supermarket", "convenience"],
    hint: "去商场/超市/商业街买礼物（¥68），买入背包后当面送。",
  },
  item_gift_book: {
    itemId: "item_gift_book",
    name: "畅销小说",
    price: 45,
    shopSceneTypes: ["mall", "mall_floor", "compound_shop", "commercial_street", "supermarket", "convenience"],
    hint: "去商场/超市/商业街买礼物（¥45），买入背包后当面送。",
  },
  item_gift_plush: {
    itemId: "item_gift_plush",
    name: "毛绒玩偶",
    price: 99,
    shopSceneTypes: ["mall", "mall_floor", "compound_shop", "commercial_street", "supermarket", "convenience"],
    hint: "去商场/超市/商业街买礼物（¥99），买入背包后当面送。",
  },
  item_gift_flowers: {
    itemId: "item_gift_flowers",
    name: "鲜花束",
    price: 128,
    shopSceneTypes: ["mall", "mall_floor", "compound_shop", "commercial_street", "supermarket", "convenience"],
    hint: "去商场/超市/商业街买礼物（¥128），买入背包后当面送。",
  },
  item_gift_tea_set: {
    itemId: "item_gift_tea_set",
    name: "茶具礼盒",
    price: 268,
    shopSceneTypes: ["mall", "mall_floor", "compound_shop", "commercial_street", "supermarket", "convenience"],
    hint: "去商场/超市/商业街买礼物（¥268），买入背包后当面送。",
  },
  item_gift_game_card: {
    itemId: "item_gift_game_card",
    name: "游戏点卡",
    price: 198,
    shopSceneTypes: ["mall", "mall_floor", "compound_shop", "commercial_street", "supermarket", "convenience"],
    hint: "去商场/超市/商业街买礼物（¥198），买入背包后当面送。",
  },
  item_gift_perfume: {
    itemId: "item_gift_perfume",
    name: "淡香水",
    price: 420,
    shopSceneTypes: ["mall", "mall_floor", "compound_shop", "commercial_street", "supermarket", "convenience"],
    hint: "去商场/超市/商业街买礼物（¥420），买入背包后当面送。",
  },
  item_gift_watch: {
    itemId: "item_gift_watch",
    name: "腕表",
    price: 1280,
    shopSceneTypes: ["mall", "mall_floor", "compound_shop", "commercial_street", "supermarket", "convenience"],
    hint: "去商场/超市/商业街买礼物（¥1280），买入背包后当面送。",
  },
  item_business_equipment: {
    itemId: "item_business_equipment",
    name: "经营设备",
    price: 6000,
    shopSceneTypes: ["mall", "mall_floor", "compound_shop", "commercial_street", "factory"],
    hint: "去商场/五金店买经营设备（¥6000）。",
  },
};

/** 把玩家背包里的 itemId 列表转成剧情态的 WorldObject id 列表（inv_<itemId>） */
export function inventoryObjectId(itemId: string): string {
  return `inv_${itemId}`;
}
