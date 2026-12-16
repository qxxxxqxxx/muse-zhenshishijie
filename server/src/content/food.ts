/**
 * 食物表与售卖点（Wave 1）。
 * getHomeMeals 按当前场景售卖点 + 背包内可吃食物合并；eatMeal 校验后代码结算。
 */

export interface FoodDef {
  itemId: string;
  name: string;
  price: number;
  satiety: number;
  mood: number;
  energy?: number;
  /** 吃完耗时（分钟） */
  minutes: number;
}

export const FOODS: Record<string, FoodDef> = {
  food_rice_ball: { itemId: "food_rice_ball", name: "饭团", price: 6, satiety: 25, mood: 0, minutes: 5 },
  food_bread: { itemId: "food_bread", name: "面包", price: 5, satiety: 20, mood: 0, minutes: 5 },
  food_instant_noodles: { itemId: "food_instant_noodles", name: "泡面", price: 4, satiety: 18, mood: 0, minutes: 8 },
  food_water: { itemId: "food_water", name: "矿泉水", price: 2, satiety: 0, mood: 2, minutes: 5 },
  // 与背包物品目录共用 id：买到的/背包里的奶茶是同一种东西
  item_milk_tea: { itemId: "item_milk_tea", name: "奶茶", price: 15, satiety: 6, mood: 10, minutes: 5 },
  food_beef_noodles: { itemId: "food_beef_noodles", name: "牛肉面", price: 15, satiety: 40, mood: 2, minutes: 10 },
  food_canteen_set: { itemId: "food_canteen_set", name: "食堂套餐", price: 12, satiety: 45, mood: 0, minutes: 10 },
};

/** 场景 → 在售食物 itemId 列表；未列出的场景不出售 */
export const FOOD_SHOPS: Record<string, string[]> = {
  scene_univ_convenience: ["food_rice_ball", "food_bread", "food_instant_noodles", "food_water", "item_milk_tea"],
  scene_univ_canteen: ["food_canteen_set", "food_beef_noodles", "food_water"],
  // 商业街的便利店 / 面馆 / 奶茶店都算这里
  scene_oldtown_street: ["food_rice_ball", "food_bread", "food_water", "item_milk_tea", "food_beef_noodles"],
};

/**
 * 按场景类型售卖（Wave 7 平衡/可用性）：Wave 6 扩到 440 场景后，
 * 若只认 3 个手写售卖点，玩家在 7 片区绝大多数地方买不到吃的。
 * 手写售卖点优先（原 3 处菜单不变），其余按类型给菜单。
 */
export const FOOD_SHOP_TYPES: Record<string, string[]> = {
  convenience_store: ["food_rice_ball", "food_bread", "food_instant_noodles", "food_water", "item_milk_tea"],
  supermarket: ["food_rice_ball", "food_bread", "food_instant_noodles", "food_water"],
  canteen: ["food_canteen_set", "food_beef_noodles", "food_water"],
  restaurant: ["food_canteen_set", "food_beef_noodles", "food_water", "item_milk_tea"],
  cafe: ["food_bread", "food_water", "item_milk_tea"],
  milk_tea: ["item_milk_tea", "food_water"],
  commercial_street: ["food_rice_ball", "food_bread", "food_water", "item_milk_tea", "food_beef_noodles"],
  mall: ["food_canteen_set", "food_beef_noodles", "food_water", "item_milk_tea"],
};

export function foodsAtScene(sceneId: string, sceneType?: string): FoodDef[] {
  const ids = FOOD_SHOPS[sceneId] ?? (sceneType ? FOOD_SHOP_TYPES[sceneType] : undefined) ?? [];
  return ids.map((id) => FOODS[id]!).filter(Boolean);
}

export function foodOf(itemId: string): FoodDef | null {
  return FOODS[itemId] ?? null;
}
