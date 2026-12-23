/**
 * Wave 17 生活深化引擎（纯函数，数值代码结算）：
 * 买房（房源按小区确定性生成、首付+房贷、卖房波动）、家具数值件、
 * 关系里程碑（好感阶段/生日/送礼）、长期目标、节日日历。
 * actions 只做落库；不做奇遇/熟悉度玩法，关系只对已认识 NPC。
 */
import { breadcrumbOf } from "../content/places.ts";
import { monthlyPaymentFor } from "./transport.ts";
import {
  COMPOUNDS,
  DISTRICT_NAMES,
  TIER_LABEL,
  buildingInteriorsOf,
  compoundTierOf,
  doorNameOf,
  type CompoundTier,
} from "./rent.ts";
import { mix32, seededRandom } from "./rng.ts";
import { dateOfDayIndex } from "./time.ts";
import { npcDefOf } from "../content/npc-roster.ts";

// ---------------------------------------------------------------------------
// 日历与节日：第 1 天 = 2026/06/01（周一，用户定版），真实历法；
// 固定公历节日按月日，农历节日按 2026/2027 真实日期表，表外年份用近似月日兜底。
// ---------------------------------------------------------------------------

const MONTH_DAYS = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

export function dateOfDay(day: number): { year: number; month: number; date: number; dayOfYear: number } {
  const { year, month, date } = dateOfDayIndex(day);
  const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  let dayOfYear = date - 1;
  for (let m = 1; m < month; m += 1) dayOfYear += MONTH_DAYS[m - 1]! + (m === 2 && leap ? 1 : 0);
  return { year, month, date, dayOfYear };
}

export interface Festival {
  id: string;
  name: string;
  month: number;
  date: number;
  days: number;
  ambience: string;
  /** 兼职/摆摊客流加成倍率 */
  wageFactor: number;
  blessings: string[];
  /** 农历节日真实日期表（年→[月,日]），缺省年份用 month/date 近似 */
  lunarDates?: Record<number, [number, number]>;
}

export const FESTIVALS: Festival[] = [
  {
    id: "new_year", name: "元旦", month: 1, date: 1, days: 1, wageFactor: 1.2,
    ambience: "跨年夜的彩灯还没拆，街上人人裹着围巾互道新年好，商场门口排着福袋的队。",
    blessings: ["新年快乐！今年也要顺顺利利的。", "元旦快乐，新的一年一起加油。"],
  },
  {
    id: "spring_festival", name: "春节", month: 2, date: 17, days: 3, wageFactor: 1.5,
    lunarDates: { 2026: [2, 17], 2027: [2, 6] },
    ambience: "大红灯笼挂满了街，鞭炮声此起彼伏，年货摊前挤满了人，空气里都是饺子和糖炒栗子的味道。",
    blessings: ["新春快乐，恭喜发财！", "过年好呀，年夜饭吃饺子了吗？", "新的一年，万事顺意！"],
  },
  {
    id: "qingming", name: "清明", month: 4, date: 5, days: 1, wageFactor: 1.1,
    ambience: "细雨蒙蒙，郊外墓园和踏青的人流交错，青团摊前排起了小队。",
    blessings: ["清明安康，记得添件衣服。"],
  },
  {
    id: "labor_day", name: "劳动节", month: 5, date: 1, days: 3, wageFactor: 1.35,
    ambience: "小长假人流涌向商场和公园，景区门口排长队，摆摊的生意格外红火。",
    blessings: ["劳动节快乐，好好休息一下。", "假期愉快，出去玩了吗？"],
  },
  {
    id: "dragon_boat", name: "端午", month: 6, date: 19, days: 1, wageFactor: 1.2,
    lunarDates: { 2026: [6, 19], 2027: [6, 9] },
    ambience: "江边赛龙舟的锣鼓声传得很远，粽子香飘满了菜市场，家家门口挂着艾草。",
    blessings: ["端午安康，吃粽子了吗？"],
  },
  {
    id: "mid_autumn", name: "中秋", month: 9, date: 25, days: 1, wageFactor: 1.3,
    lunarDates: { 2026: [9, 25], 2027: [9, 15] },
    ambience: "月饼礼盒堆满了超市货架，江边赏月的人三三两两，月亮又圆又亮。",
    blessings: ["中秋快乐，月圆人团圆。", "记得吃月饼呀，我买了蛋黄莲蓉的。"],
  },
  {
    id: "national_day", name: "国庆", month: 10, date: 1, days: 3, wageFactor: 1.4,
    ambience: "满街国旗飘扬，广场花坛摆出造型，游客和市民挤满了商业街，夜里还有灯光秀。",
    blessings: ["国庆快乐！假期有什么安排？", "祖国生日快乐，你放假了吗？"],
  },
  {
    id: "christmas", name: "圣诞", month: 12, date: 25, days: 1, wageFactor: 1.25,
    ambience: "商场中庭立起巨大的圣诞树，苹果和姜饼的香气混在一起，年轻人戴着圣诞帽拍照。",
    blessings: ["圣诞快乐！平安夜吃苹果了吗？"],
  },
];

/** 某天命中的节日（含持续天数），无则 null；按真实日期匹配 */
export function festivalOfDay(day: number): Festival | null {
  for (let back = 0; back < 3; back += 1) {
    const { year, month, date } = dateOfDay(day - back);
    for (const f of FESTIVALS) {
      if (back >= f.days) continue;
      const [fm, fd] = f.lunarDates?.[year] ?? [f.month, f.date];
      if (month === fm && date === fd) return f;
    }
  }
  return null;
}

export function nextFestival(day: number): { festival: Festival; inDays: number } {
  for (let d = day; d < day + 366; d += 1) {
    const f = festivalOfDay(d);
    if (f && (d === day || !festivalOfDay(d - 1) || festivalOfDay(d - 1)!.id !== f.id)) {
      return { festival: f, inDays: d - day };
    }
  }
  return { festival: FESTIVALS[0]!, inDays: 0 };
}

/** 节日兼职/摆摊客流加成倍率（非节日 1） */
export function festivalWageFactor(day: number): number {
  return festivalOfDay(day)?.wageFactor ?? 1;
}

// ---------------------------------------------------------------------------
// 买房：房源出售（按小区生成、每 30 天刷新一批）
// ---------------------------------------------------------------------------

/** 片区房价基数（元/㎡） */
export const DISTRICT_PRICE_PER_SQM: Record<string, number> = {
  downtown: 28000,
  binjiang: 22000,
  university: 14000,
  oldtown: 12000,
  anping: 7000,
  linjiangtown: 5500,
  liuxi: 3500,
};
const TIER_PRICE_FACTOR: Record<CompoundTier, number> = {
  luxury: 1.8, modern: 1.2, old: 0.85, county: 0.9, township: 0.8, village: 0.6,
};

export const MORTGAGE_ANNUAL_RATE = 5;
export const MORTGAGE_DOWN_RATIO = 0.3;
export const HOUSE_SELL_FEE_RATIO = 0.02;

const SALE_LAYOUTS = [
  { layout: "一居室", area: [35, 52] as const },
  { layout: "两居室", area: [60, 88] as const },
  { layout: "三居室", area: [90, 128] as const },
  { layout: "四居室", area: [130, 168] as const },
];

export interface HouseListing {
  id: string;
  compoundId: string;
  compoundName: string;
  districtId: string;
  districtName: string;
  tier: CompoundTier;
  tierLabel: string;
  doorSceneId: string;
  doorName: string;
  route: string[];
  layout: string;
  area: number;
  pricePerSqm: number;
  totalPrice: number;
  downPayment: number;
  utilitiesMonthly: number;
}

export const housePeriodOf = (day: number): number => Math.floor(day / 30);

/** 全市在售房源（每小区 1–2 套，种子确定性，每 30 天刷新） */
export function housesForSale(seed: string, day: number): HouseListing[] {
  const period = housePeriodOf(day);
  const out: HouseListing[] = [];
  for (const compound of COMPOUNDS) {
    const doors = buildingInteriorsOf(compound);
    if (doors.length === 0) continue;
    const tier = compoundTierOf(compound);
    const count = 1 + (mix32(seed, "house-count", compound.id, period) % 2);
    for (let i = 0; i < count; i += 1) {
      const r = (salt: string) => seededRandom(seed, `house-${salt}`, compound.id, period, i);
      const spec = SALE_LAYOUTS[Math.floor(r("layout") * SALE_LAYOUTS.length)]!;
      const door = doors[Math.floor(r("door") * doors.length)]!;
      const area = Math.round(spec.area[0] + r("area") * (spec.area[1] - spec.area[0]));
      const pricePerSqm = Math.round(
        ((DISTRICT_PRICE_PER_SQM[compound.districtId] ?? 10000) * TIER_PRICE_FACTOR[tier] * (0.9 + r("price") * 0.24)) / 100,
      ) * 100;
      const totalPrice = Math.round((pricePerSqm * area) / 1000) * 1000;
      out.push({
        id: `house_${compound.id}_${period}_${i}`,
        compoundId: compound.id,
        compoundName: compound.name,
        districtId: compound.districtId,
        districtName: DISTRICT_NAMES[compound.districtId] ?? compound.districtId,
        tier,
        tierLabel: TIER_LABEL[tier],
        doorSceneId: door.sceneId!,
        doorName: doorNameOf(door, tier, r),
        route: breadcrumbOf(door.id).filter((n) => n.level >= 2).map((n) => n.name),
        layout: spec.layout,
        area,
        pricePerSqm,
        totalPrice,
        downPayment: Math.round(totalPrice * MORTGAGE_DOWN_RATIO),
        utilitiesMonthly: 150 + Math.round(area * 1.2),
      });
    }
  }
  return out;
}

export function houseById(seed: string, day: number, listingId: string): HouseListing | null {
  for (const d of [day, day - 30]) {
    if (d < 0) continue;
    const hit = housesForSale(seed, d).find((h) => h.id === listingId);
    if (hit) return hit;
  }
  return null;
}

export function mortgageMonthly(totalPrice: number, months: number): number {
  const principal = totalPrice - Math.round(totalPrice * MORTGAGE_DOWN_RATIO);
  return monthlyPaymentFor(principal, MORTGAGE_ANNUAL_RATE, months);
}

// ---------------------------------------------------------------------------
// 自有住房状态（flags.ownedHome）+ 家具
// ---------------------------------------------------------------------------

export interface OwnedHomeState {
  listingId: string;
  compoundId: string;
  compoundName: string;
  districtId: string;
  doorSceneId: string;
  doorName: string;
  layout: string;
  area: number;
  buyPrice: number;
  buyDay: number;
  loanId: number | null;
  utilitiesMonthly: number;
}

export function normalizeOwnedHome(raw: unknown): OwnedHomeState | null {
  if (!raw || typeof raw !== "object") return null;
  const h = raw as Partial<OwnedHomeState>;
  if (typeof h.doorSceneId !== "string" || typeof h.buyPrice !== "number") return null;
  return {
    listingId: String(h.listingId ?? ""),
    compoundId: String(h.compoundId ?? ""),
    compoundName: String(h.compoundName ?? ""),
    districtId: String(h.districtId ?? "oldtown"),
    doorSceneId: h.doorSceneId,
    doorName: String(h.doorName ?? ""),
    layout: String(h.layout ?? "两居室"),
    area: Number(h.area ?? 70),
    buyPrice: h.buyPrice,
    buyDay: Number(h.buyDay ?? 0),
    loanId: typeof h.loanId === "number" ? h.loanId : null,
    utilitiesMonthly: Number(h.utilitiesMonthly ?? 220),
  };
}

/** 卖房估价：买入价 × 房价波动（每 30 天一期，种子 -12%~+18%） */
export function houseSellQuote(
  seed: string,
  home: OwnedHomeState,
  day: number,
  furnitureValue: number,
): { marketPrice: number; fee: number; furnitureCredit: number; swing: number } {
  const period = housePeriodOf(day);
  const swing = -0.12 + seededRandom(seed, "house-market", home.compoundId, period) * 0.3;
  const marketPrice = Math.round((home.buyPrice * (1 + swing)) / 1000) * 1000;
  return {
    marketPrice,
    fee: Math.round(marketPrice * HOUSE_SELL_FEE_RATIO),
    furnitureCredit: Math.round(furnitureValue * 0.5),
    swing,
  };
}

export interface FurnitureDef {
  id: string;
  name: string;
  price: number;
  desc: string;
  sleepEnergy: number;
  studyFactor: number;
  exerciseFactor: number;
  mood: number;
}

export const FURNITURE_ITEMS: FurnitureDef[] = [
  { id: "bed", name: "实木大床", price: 3800, desc: "睡得沉，醒来精力更足", sleepEnergy: 8, studyFactor: 0, exerciseFactor: 0, mood: 1 },
  { id: "desk", name: "书桌书架", price: 1600, desc: "在家学习效率提升", sleepEnergy: 0, studyFactor: 0.25, exerciseFactor: 0, mood: 0 },
  { id: "computer_desk", name: "电脑工作台", price: 6500, desc: "学习与远程办公效率大涨", sleepEnergy: 0, studyFactor: 0.4, exerciseFactor: 0, mood: 1 },
  { id: "gym", name: "家庭健身角", price: 4200, desc: "跑步机+哑铃，在家就能锻炼且收益更高", sleepEnergy: 0, studyFactor: 0, exerciseFactor: 0.5, mood: 1 },
  { id: "sofa", name: "布艺沙发", price: 2600, desc: "瘫着追剧，心情舒畅", sleepEnergy: 2, studyFactor: 0, exerciseFactor: 0, mood: 3 },
  { id: "kitchen", name: "整套厨电", price: 5400, desc: "自己做饭香，心情与健康都好", sleepEnergy: 0, studyFactor: 0, exerciseFactor: 0, mood: 2 },
  { id: "tv", name: "大屏电视", price: 3200, desc: "周末影院，心情加成", sleepEnergy: 0, studyFactor: 0, exerciseFactor: 0, mood: 2 },
  { id: "plant", name: "绿植角", price: 600, desc: "一屋子绿意，看着就放松", sleepEnergy: 1, studyFactor: 0.05, exerciseFactor: 0, mood: 1 },
];

export const furnitureOf = (id: string): FurnitureDef | null =>
  FURNITURE_ITEMS.find((f) => f.id === id) ?? null;

export interface FurnitureBonuses {
  sleepEnergy: number;
  studyFactor: number;
  exerciseFactor: number;
  mood: number;
  value: number;
}

export function furnitureBonuses(ids: string[]): FurnitureBonuses {
  const out: FurnitureBonuses = { sleepEnergy: 0, studyFactor: 0, exerciseFactor: 0, mood: 0, value: 0 };
  for (const id of new Set(ids)) {
    const f = furnitureOf(id);
    if (!f) continue;
    out.sleepEnergy += f.sleepEnergy;
    out.studyFactor += f.studyFactor;
    out.exerciseFactor += f.exerciseFactor;
    out.mood += f.mood;
    out.value += f.price;
  }
  return out;
}

export function normalizeFurniture(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  return [...new Set(raw.filter((x): x is string => typeof x === "string" && furnitureOf(x) !== null))];
}

// ---------------------------------------------------------------------------
// 关系里程碑：好感阶段 / 生日 / 送礼（只对已认识 NPC，未成年封顶朋友）
// ---------------------------------------------------------------------------

export type RelationStage = "stranger" | "acquaintance" | "friend" | "close_friend" | "ambiguous" | "lover";

export const STAGE_LABELS: Record<RelationStage, string> = {
  stranger: "初识",
  acquaintance: "认识",
  friend: "朋友",
  close_friend: "好友",
  ambiguous: "暧昧",
  lover: "恋人",
};

const STAGE_ORDER: RelationStage[] = ["stranger", "acquaintance", "friend", "close_friend", "ambiguous", "lover"];

export function relationStageOf(affection: number, age: number): RelationStage {
  let stage: RelationStage = "stranger";
  if (affection >= 80) stage = "lover";
  else if (affection >= 60) stage = "ambiguous";
  else if (affection >= 40) stage = "close_friend";
  else if (affection >= 20) stage = "friend";
  else if (affection >= 5) stage = "acquaintance";
  if (age < 18 && STAGE_ORDER.indexOf(stage) > STAGE_ORDER.indexOf("friend")) stage = "friend";
  return stage;
}

export const stageRank = (s: RelationStage): number => STAGE_ORDER.indexOf(s);

/** 阶段晋升模板事件（代码结算好感/信任，文本模板演出） */
export function milestoneEvent(
  seed: string,
  npcId: string,
  name: string,
  stage: RelationStage,
): { text: string; affectionBonus: number; trustBonus: number } | null {
  const pick = (arr: string[]) => arr[mix32(seed, "milestone", npcId, stage) % arr.length]!;
  switch (stage) {
    case "friend":
      return {
        text: pick([
          `${name}主动约你周末去江边散步，说跟你聊天很放松，你们正式成了朋友。`,
          `${name}把你介绍给自己的朋友圈，说这是我朋友。`,
        ]),
        affectionBonus: 2, trustBonus: 3,
      };
    case "close_friend":
      return {
        text: pick([
          `${name}半夜给你发消息倾诉心事，说有些话只敢跟你讲。你们成了无话不谈的好友。`,
          `你生病那天${name}拎着粥和药出现在门口，念叨你不会照顾自己。`,
        ]),
        affectionBonus: 3, trustBonus: 5,
      };
    case "ambiguous":
      return {
        text: pick([
          `过马路时${name}下意识拉住你的袖子，又赶紧松开，耳根红了一片。空气里有什么东西不一样了。`,
          `${name}把最后一口奶茶推给你，吸管上还留着淡淡的口红印，眼神躲闪。`,
        ]),
        affectionBonus: 4, trustBonus: 4,
      };
    case "lover":
      return {
        text: pick([
          `江边晚风里，${name}认真看着你说：我们在一起吧。你点头的瞬间，远处正好有烟花升起。`,
          `${name}牵起你的手十指相扣，笑着说以后请多指教。你们正式成了恋人。`,
        ]),
        affectionBonus: 6, trustBonus: 8,
      };
    default:
      return null;
  }
}

/** NPC 生日（一年中的第几天；Wave45 名单内读配置表 birthday，名单外种子确定性） */
export const birthdayDayOfYear = (seed: string, npcId: string): number => {
  const def = npcDefOf(npcId);
  if (def) {
    const [month, date] = def.birthday.split("-").map(Number);
    return MONTH_DAYS.slice(0, (month ?? 1) - 1).reduce((a, b) => a + b, 0) + (date ?? 1) - 1;
  }
  return mix32(seed, "birthday", npcId) % 365;
};

export function daysUntilBirthday(seed: string, npcId: string, day: number): number {
  const b = birthdayDayOfYear(seed, npcId);
  const doy = dateOfDay(day).dayOfYear;
  return (b - doy + 365) % 365;
}

export interface GiftDef {
  id: string;
  name: string;
  price: number;
  category: "flower" | "book" | "snack" | "perfume" | "watch" | "toy" | "tea" | "game";
  baseAffection: number;
  /** 未成年可送（普通礼物） */
  minorOk: boolean;
  desc: string;
}

export const GIFTS: GiftDef[] = [
  { id: "snack_box", name: "零食大礼包", price: 68, category: "snack", baseAffection: 3, minorOk: true, desc: "薯片坚果巧克力，快乐源泉" },
  { id: "book", name: "畅销小说", price: 45, category: "book", baseAffection: 3, minorOk: true, desc: "扉页写一句赠言" },
  { id: "plush", name: "毛绒玩偶", price: 99, category: "toy", baseAffection: 4, minorOk: true, desc: "软乎乎的抱枕玩偶" },
  { id: "flowers", name: "鲜花束", price: 128, category: "flower", baseAffection: 5, minorOk: false, desc: "当日鲜切花，仪式感拉满" },
  { id: "tea_set", name: "茶具礼盒", price: 268, category: "tea", baseAffection: 5, minorOk: false, desc: "景德镇茶具，体面大方" },
  { id: "game_card", name: "游戏点卡", price: 198, category: "game", baseAffection: 5, minorOk: false, desc: "游戏党狂喜" },
  { id: "perfume", name: "淡香水", price: 420, category: "perfume", baseAffection: 7, minorOk: false, desc: "清新的柑橘调，不张扬" },
  { id: "watch", name: "腕表", price: 1280, category: "watch", baseAffection: 10, minorOk: false, desc: "简约石英表，沉甸甸的心意" },
];

export const giftOf = (id: string): GiftDef | null => GIFTS.find((g) => g.id === id) ?? null;

/** NPC 偏好礼物类别（重点读配置表 giftPref；普通人不设字段，沿用种子派生不新增好感触发） */
export function favoriteGiftCategory(seed: string, npcId: string): GiftDef["category"] {
  const cats: GiftDef["category"][] = ["flower", "book", "snack", "perfume", "watch", "toy", "tea", "game"];
  const pref = npcDefOf(npcId)?.giftPref;
  if (pref && (cats as string[]).includes(pref)) return pref as GiftDef["category"];
  return cats[mix32(seed, "gift-fav", npcId) % cats.length]!;
}

export function giftAffection(
  seed: string,
  npcId: string,
  gift: GiftDef,
  day: number,
): { affection: number; favorite: boolean; birthday: boolean } {
  const favorite = favoriteGiftCategory(seed, npcId) === gift.category;
  const birthday = daysUntilBirthday(seed, npcId, day) === 0;
  let affection = gift.baseAffection * (favorite ? 2 : 1);
  if (birthday) affection += 5;
  return { affection, favorite, birthday };
}

// ---------------------------------------------------------------------------
// 长期目标
// ---------------------------------------------------------------------------

export interface GoalInput {
  money: number;
  vehicleCount: number;
  hasCar: boolean;
  housingTier: number; // 0 无房 1 租房/老档 2 自有房
  reputation: number;
  maxSkillLevel: number;
  businessScale: number; // 0 无创业，1+ 规模等级
  friendCount: number; // 好感≥20 的人数
}

export interface GoalDef {
  id: string;
  name: string;
  desc: string;
  target: number;
  reward: number;
  value: (input: GoalInput) => number;
}

export const GOALS: GoalDef[] = [
  { id: "save_10k", name: "小有积蓄", desc: "现金达到 ¥10,000", target: 10000, reward: 500, value: (i) => i.money },
  { id: "save_100k", name: "十万身家", desc: "现金达到 ¥100,000", target: 100000, reward: 3000, value: (i) => i.money },
  { id: "save_1m", name: "百万富翁", desc: "现金达到 ¥1,000,000", target: 1000000, reward: 20000, value: (i) => i.money },
  { id: "rent_home", name: "安家临江", desc: "租到一套房安顿下来", target: 1, reward: 300, value: (i) => Math.min(1, i.housingTier) },
  { id: "own_home", name: "有房一族", desc: "买下属于自己的房子", target: 2, reward: 5000, value: (i) => i.housingTier },
  { id: "own_vehicle", name: "有车一族", desc: "拥有一辆自己的车（电动车也算）", target: 1, reward: 400, value: (i) => i.vehicleCount },
  { id: "own_car", name: "汽车梦", desc: "拥有一辆汽车", target: 1, reward: 2000, value: (i) => (i.hasCar ? 1 : 0) },
  { id: "rep_30", name: "小有名气", desc: "声誉达到 30", target: 30, reward: 600, value: (i) => i.reputation },
  { id: "rep_80", name: "德高望重", desc: "声誉达到 80", target: 80, reward: 4000, value: (i) => i.reputation },
  { id: "skill_5", name: "行业好手", desc: "任意技能达到 5 级", target: 5, reward: 800, value: (i) => i.maxSkillLevel },
  { id: "skill_10", name: "一代宗师", desc: "任意技能达到 10 级", target: 10, reward: 10000, value: (i) => i.maxSkillLevel },
  { id: "business_3", name: "生意兴隆", desc: "创业规模达到 3 级", target: 3, reward: 3000, value: (i) => i.businessScale },
  { id: "friends_5", name: "朋友遍天下", desc: "拥有 5 位朋友（好感≥20）", target: 5, reward: 600, value: (i) => i.friendCount },
];

export interface GoalProgress {
  id: string;
  name: string;
  desc: string;
  target: number;
  value: number;
  done: boolean;
  claimed: boolean;
  reward: number;
}

export function evaluateGoals(input: GoalInput, claimed: string[]): GoalProgress[] {
  const claimedSet = new Set(claimed);
  return GOALS.map((g) => {
    const value = g.value(input);
    return {
      id: g.id, name: g.name, desc: g.desc, target: g.target,
      value, done: value >= g.target, claimed: claimedSet.has(g.id), reward: g.reward,
    };
  });
}
