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
};

/** 把玩家背包里的 itemId 列表转成剧情态的 WorldObject id 列表（inv_<itemId>） */
export function inventoryObjectId(itemId: string): string {
  return `inv_${itemId}`;
}
