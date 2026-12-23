/**
 * Wave 15 租房与安家引擎（纯函数，数值代码结算）：
 * 房源按小区节点确定性生成（种子+小区+周周期），租金=片区基数×小区档次×户型；
 * 无房睡眠、押金结算、合租冲突、逾期驱逐口径全在此，actions 只做落库。
 */
import { PLACE_NODE_BY_ID, breadcrumbOf, placeChildren, type PlaceNode } from "../content/places.ts";
import { mix32, seededRandom } from "./rng.ts";

export const DISTRICT_NAMES: Record<string, string> = {
  oldtown: "老城·站前",
  university: "大学城",
  downtown: "市中心",
  binjiang: "滨江新区",
  anping: "安平县城",
  linjiangtown: "临江镇",
  liuxi: "柳溪村",
};

/** 片区整租一居室月租基数（元） */
export const DISTRICT_RENT_BASE: Record<string, number> = {
  downtown: 2600,
  binjiang: 2200,
  university: 1500,
  oldtown: 1300,
  anping: 900,
  linjiangtown: 750,
  liuxi: 500,
};

export type CompoundTier = "luxury" | "modern" | "old" | "county" | "township" | "village";
export const TIER_LABEL: Record<CompoundTier, string> = {
  luxury: "高档高层",
  modern: "普通高层",
  old: "老小区",
  county: "县城小区",
  township: "乡镇小区",
  village: "村屋",
};
const TIER_FACTOR: Record<CompoundTier, number> = {
  luxury: 1.7, modern: 1.15, old: 0.85, county: 0.9, township: 0.8, village: 0.65,
};

/** 小区档次：片区 + 名字关键词确定性判定（与 Wave 10 小地图六档次同口径） */
export function compoundTierOf(node: PlaceNode): CompoundTier {
  if (node.districtId === "liuxi") return "village";
  if (node.districtId === "linjiangtown") return "township";
  if (node.districtId === "anping") return "county";
  if (/府|湾|国际|壹号|御|澜|璟|天玺|云境|江景/.test(node.name)) return "luxury";
  if (/新村|宿舍|家属|老|里$|弄/.test(node.name)) return "old";
  return node.districtId === "downtown" || node.districtId === "binjiang" ? "modern" : "old";
}

export interface RoommateInfo {
  npcId: string;
  name: string;
  age: number;
  gender: "f" | "m";
  job: string;
}

export interface RentalListing {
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
  monthlyRent: number;
  deposit: number;
  shared: boolean;
  utilitiesMonthly: number;
  furniture: string[];
  landlordName: string;
  landlordNpcId: string;
  roommate: RoommateInfo | null;
  channel: "agency" | "feed";
}

const LAYOUTS = [
  { layout: "合租单间", factor: 0.45, area: [10, 16] as const, shared: true },
  { layout: "一居室", factor: 1, area: [32, 48] as const, shared: false },
  { layout: "两居室", factor: 1.45, area: [58, 82] as const, shared: false },
  { layout: "合租次卧", factor: 0.55, area: [12, 18] as const, shared: true },
  { layout: "三居室", factor: 1.9, area: [88, 120] as const, shared: false },
];
const FURNITURE = ["床", "衣柜", "书桌", "空调", "热水器", "洗衣机", "冰箱", "沙发", "餐桌", "宽带"];
const SURNAMES = ["王", "李", "张", "刘", "陈", "杨", "黄", "周", "吴", "徐", "孙", "胡", "朱", "高", "林", "何"];
const GIVEN_F = ["小梅", "丽华", "秀英", "玉兰", "春花", "桂芳", "淑芬", "美玲"];
const GIVEN_M = ["建国", "志强", "国强", "建军", "卫东", "海涛", "永强", "大勇"];
const ROOMMATE_GIVEN_F = ["小雨", "子涵", "一诺", "欣怡", "可欣", "雨桐", "思琪", "梦洁"];
const ROOMMATE_GIVEN_M = ["子豪", "浩然", "宇轩", "俊杰", "天宇", "子墨", "一鸣", "文博"];
const ROOMMATE_JOBS = ["奶茶店店员", "程序员", "护士", "外卖员", "小学老师", "销售", "设计师", "快递员", "银行柜员", "厨师"];

/** 小区住户房间节点（楼栋→楼层→房间；空房间只作地址文本不建节点） */
export function buildingInteriorsOf(compound: PlaceNode): PlaceNode[] {
  const rooms: PlaceNode[] = [];
  for (const building of placeChildren(compound.id)) {
    if (building.type !== "residential_building") continue;
    for (const floor of placeChildren(building.id)) {
      for (const room of placeChildren(floor.id)) {
        if (room.type === "residence_interior" && room.sceneId) rooms.push(room);
      }
    }
  }
  return rooms;
}
/** 门牌文本即住户房间节点名（精确到栋/层/间） */
export function doorNameOf(roomNode: PlaceNode, _tier: CompoundTier, _rand: (salt: string) => number): string {
  return roomNode.name;
}

export const COMPOUNDS: PlaceNode[] = Object.values(PLACE_NODE_BY_ID)
  .filter((n) => n.type === "compound" && n.level === 2)
  .sort((a, b) => a.id.localeCompare(b.id));

/** 房源周周期：每 7 天刷新一批 */
export const rentalPeriodOf = (day: number): number => Math.floor(day / 7);

/** 某小区本周房源（2–4 套，种子确定性；同存档同周恒定） */
export function listingsForCompound(seed: string, compound: PlaceNode, day: number): RentalListing[] {
  const period = rentalPeriodOf(day);
  const doors = buildingInteriorsOf(compound);
  if (doors.length === 0) return [];
  const tier = compoundTierOf(compound);
  const base = DISTRICT_RENT_BASE[compound.districtId] ?? 1000;
  const count = 2 + (mix32(seed, "rent-count", compound.id, period) % 3);
  const out: RentalListing[] = [];
  for (let i = 0; i < count; i += 1) {
    const r = (salt: string) => seededRandom(seed, `rent-${salt}`, compound.id, period, i);
    const spec = LAYOUTS[Math.floor(r("layout") * LAYOUTS.length)]!;
    const door = doors[Math.floor(r("door") * doors.length)]!;
    const swing = 0.88 + r("price") * 0.28;
    const monthlyRent = Math.max(200, Math.round((base * TIER_FACTOR[tier] * spec.factor * swing) / 10) * 10);
    const landlordGender = r("landlord-g") < 0.5 ? "f" : "m";
    const landlordName =
      SURNAMES[Math.floor(r("landlord-s") * SURNAMES.length)]! +
      (landlordGender === "f" ? GIVEN_F[Math.floor(r("landlord-n") * GIVEN_F.length)]! : GIVEN_M[Math.floor(r("landlord-n") * GIVEN_M.length)]!);
    const roommate: RoommateInfo | null = spec.shared
      ? (() => {
          const g = r("mate-g") < 0.5 ? "f" : "m";
          return {
            npcId: `npc_roommate_${compound.id}_${period}_${i}`,
            name:
              SURNAMES[Math.floor(r("mate-s") * SURNAMES.length)]! +
              (g === "f" ? ROOMMATE_GIVEN_F[Math.floor(r("mate-n") * ROOMMATE_GIVEN_F.length)]! : ROOMMATE_GIVEN_M[Math.floor(r("mate-n") * ROOMMATE_GIVEN_M.length)]!),
            age: 20 + Math.floor(r("mate-age") * 14),
            gender: g,
            job: ROOMMATE_JOBS[Math.floor(r("mate-job") * ROOMMATE_JOBS.length)]!,
          };
        })()
      : null;
    out.push({
      id: `rent_${compound.id}_${period}_${i}`,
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
      area: Math.round(spec.area[0] + r("area") * (spec.area[1] - spec.area[0])),
      monthlyRent,
      deposit: monthlyRent,
      shared: spec.shared,
      utilitiesMonthly: spec.shared ? 60 + Math.round(r("util") * 40) : 120 + Math.round(r("util") * 80),
      furniture: FURNITURE.slice(0, 4 + Math.floor(r("furn") * 6)),
      landlordName,
      landlordNpcId: `npc_landlord_${compound.id}`,
      roommate,
      channel: i % 2 === 0 ? "agency" : "feed",
    });
  }
  return out;
}

/** 全市本周房源池（63 小区） */
export function allListings(seed: string, day: number): RentalListing[] {
  return COMPOUNDS.flatMap((c) => listingsForCompound(seed, c, day));
}

export function listingById(seed: string, day: number, listingId: string): RentalListing | null {
  // listingId 含周期，允许看上周帖子：查本周与上周
  for (const d of [day, day - 7]) {
    if (d < 0) continue;
    const hit = allListings(seed, d).find((l) => l.id === listingId);
    if (hit) return hit;
  }
  return null;
}

/** 中介单：优先当前片区 + 相邻片区，种子抽 12 套 */
export function agencyListings(seed: string, day: number, districtId: string): RentalListing[] {
  const pool = allListings(seed, day);
  const local = pool.filter((l) => l.districtId === districtId);
  const rest = pool.filter((l) => l.districtId !== districtId);
  const pick = (arr: RentalListing[], n: number, salt: string) =>
    arr
      .map((l) => ({ l, k: mix32(seed, salt, rentalPeriodOf(day), l.id) }))
      .sort((a, b) => a.k - b.k)
      .slice(0, n)
      .map((x) => x.l);
  return [...pick(local, 8, "agency-local"), ...pick(rest, 4, "agency-rest")];
}

/** 小红书招租/合租帖对应的房源（每日 5 套种子抽取） */
export function feedListings(seed: string, day: number): RentalListing[] {
  return allListings(seed, day)
    .map((l) => ({ l, k: mix32(seed, "feed-rent", day, l.id) }))
    .sort((a, b) => a.k - b.k)
    .slice(0, 5)
    .map((x) => x.l);
}

// ---------------------------------------------------------------------------
// 租约状态（flags.lease）
// ---------------------------------------------------------------------------

export interface LeaseState {
  listingId: string;
  compoundId: string;
  compoundName: string;
  districtId: string;
  doorSceneId: string;
  doorName: string;
  layout: string;
  area: number;
  monthlyRent: number;
  deposit: number;
  shared: boolean;
  utilitiesMonthly: number;
  furniture: string[];
  landlordName: string;
  landlordNpcId: string;
  roommate: RoommateInfo | null;
  signedDay: number;
  nextRentDay: number;
  paidMonths: number;
  warnedDay: number | null;
}

export function normalizeLease(raw: unknown): LeaseState | null {
  if (!raw || typeof raw !== "object") return null;
  const l = raw as Partial<LeaseState>;
  if (typeof l.doorSceneId !== "string" || typeof l.monthlyRent !== "number") return null;
  return {
    listingId: String(l.listingId ?? ""),
    compoundId: String(l.compoundId ?? ""),
    compoundName: String(l.compoundName ?? ""),
    districtId: String(l.districtId ?? "oldtown"),
    doorSceneId: l.doorSceneId,
    doorName: String(l.doorName ?? ""),
    layout: String(l.layout ?? "一居室"),
    area: Number(l.area ?? 40),
    monthlyRent: l.monthlyRent,
    deposit: Number(l.deposit ?? l.monthlyRent),
    shared: l.shared === true,
    utilitiesMonthly: Number(l.utilitiesMonthly ?? 150),
    furniture: Array.isArray(l.furniture) ? l.furniture.map(String) : [],
    landlordName: String(l.landlordName ?? "房东"),
    landlordNpcId: String(l.landlordNpcId ?? ""),
    roommate: l.roommate && typeof l.roommate === "object" ? (l.roommate as RoommateInfo) : null,
    signedDay: Number(l.signedDay ?? 0),
    nextRentDay: Number(l.nextRentDay ?? 30),
    paidMonths: Number(l.paidMonths ?? 1),
    warnedDay: typeof l.warnedDay === "number" ? l.warnedDay : null,
  };
}

/** 签约首付：押金 + 月租×月数（押一付一 months=1 / 押一付三 months=3） */
export const leaseUpfront = (listing: RentalListing, months: number): number =>
  listing.deposit + listing.monthlyRent * months;

/** 退租押金结算：损坏扣款种子判定 0%（60%）/10%（25%）/25%（15%） */
export function depositSettlement(seed: string, lease: LeaseState, day: number): { refund: number; damage: number; note: string } {
  const r = seededRandom(seed, "deposit-damage", lease.listingId, day);
  const rate = r < 0.6 ? 0 : r < 0.85 ? 0.1 : 0.25;
  const damage = Math.round(lease.deposit * rate);
  return {
    refund: lease.deposit - damage,
    damage,
    note: damage === 0 ? "房东验房没挑出毛病，押金全额退还。" : `房东指出墙面/家具损耗，扣了 ¥${damage}，退回 ¥${lease.deposit - damage}。`,
  };
}

// ---------------------------------------------------------------------------
// 无房睡眠
// ---------------------------------------------------------------------------

export type HomelessSleepKind = "internet_cafe" | "hotel" | "bench";
export interface HomelessSleepOption {
  kind: HomelessSleepKind;
  label: string;
  cost: number;
  energy: number;
  moodDelta: number;
  healthDelta: number;
  riskChance: number;
  riskText: string;
}

export function homelessSleepOptions(districtId: string): HomelessSleepOption[] {
  const hotelCost = districtId === "downtown" || districtId === "binjiang" ? 260 : districtId === "liuxi" || districtId === "linjiangtown" ? 100 : 160;
  return [
    { kind: "internet_cafe", label: "网吧包夜", cost: 35, energy: 68, moodDelta: -4, healthDelta: -1, riskChance: 0.08, riskText: "半夜有人摸走了你口袋里的零钱" },
    { kind: "hotel", label: "宾馆住一晚", cost: hotelCost, energy: 96, moodDelta: 2, healthDelta: 2, riskChance: 0, riskText: "" },
    { kind: "bench", label: "公园长椅凑合", cost: 0, energy: 42, moodDelta: -8, healthDelta: -3, riskChance: 0.15, riskText: "夜里被巡逻的保安叫醒盘问，折腾了半宿" },
  ];
}

export function homelessSleepOutcome(
  seed: string,
  day: number,
  option: HomelessSleepOption,
  money: number,
): { energy: number; moodDelta: number; healthDelta: number; cashLoss: number; eventText: string } {
  const hit = seededRandom(seed, "homeless-risk", day, option.kind) < option.riskChance;
  const cashLoss = hit && option.kind === "internet_cafe" ? Math.min(money, 20 + Math.floor(seededRandom(seed, "homeless-loss", day) * 60)) : 0;
  return {
    energy: hit && option.kind === "bench" ? Math.max(25, option.energy - 15) : option.energy,
    moodDelta: option.moodDelta + (hit ? -4 : 0),
    healthDelta: option.healthDelta,
    cashLoss,
    eventText: hit ? `${option.riskText}${cashLoss > 0 ? `，损失 ¥${cashLoss}` : ""}。` : "",
  };
}

// ---------------------------------------------------------------------------
// 合租冲突与逾期驱逐
// ---------------------------------------------------------------------------

export interface RoommateConflict {
  kind: "noise" | "hygiene" | "guests";
  label: string;
  day: number;
  resolved: boolean;
}

const CONFLICTS: Array<{ kind: RoommateConflict["kind"]; label: string }> = [
  { kind: "noise", label: "舍友半夜打游戏外放，吵得你睡不着" },
  { kind: "hygiene", label: "厨房水槽堆满了舍友没洗的碗" },
  { kind: "guests", label: "舍友带朋友回来聚会到深夜，客厅一片狼藉" },
];

/** 合租冲突：每天 12% 概率种子判定 */
export function roommateConflictForDay(seed: string, day: number): RoommateConflict | null {
  if (seededRandom(seed, "roommate-conflict", day) >= 0.12) return null;
  const c = CONFLICTS[mix32(seed, "roommate-conflict-kind", day) % CONFLICTS.length]!;
  return { kind: c.kind, label: c.label, day, resolved: false };
}

/** 逾期房租阶段：0 正常 / 1 警告（逾期≥3天）/ 2 驱逐（逾期≥7天） */
export function rentOverdueStage(overdueDays: number): 0 | 1 | 2 {
  if (overdueDays >= 7) return 2;
  if (overdueDays >= 3) return 1;
  return 0;
}

/** 新档引导链步骤判定 */
export function guideSteps(input: {
  hasIncome: boolean;
  money: number;
  cheapestUpfront: number;
  hasHome: boolean;
}): Array<{ key: string; label: string; done: boolean }> {
  return [
    { key: "job", label: "找一份工作（公司问/中介/Boss直聘/小红书招工帖）", done: input.hasIncome },
    { key: "save", label: `攒够租房首付（最便宜约 ¥${input.cheapestUpfront}）`, done: input.money >= input.cheapestUpfront || input.hasHome },
    { key: "rent", label: "租房安家（中介门店/小红书招租合租帖看房签约）", done: input.hasHome },
  ];
}

export function cheapestUpfront(seed: string, day: number): number {
  const pool = allListings(seed, day);
  return Math.min(...pool.map((l) => leaseUpfront(l, 1)));
}
