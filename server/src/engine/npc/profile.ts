/**
 * 居民档案的确定性生成（5 万居民不落库：seed + npcId 即可复现同一人）。
 * - 姓名/性别/年龄段/身份/性格标签/容貌评分/体型属性/随身现金 全部由 `mix32(seed, npcId)` 一次掷定；
 * - 手写人物（林晓雨、苏晚晴）与固定岗位/班级/寝室角色按 id 前缀优先命中；
 * - 片区有身份偏向（大学城 18–29 岁以大学生/教职工为主）；
 * - 用单个 Rng 顺序取数，7,500 人片区索引构建在毫秒级完成。
 */
import { Rng, mix32 } from "../rng.ts";
import { DISTRICT_DEFAULT_ROUTE } from "../../content/world.ts";
import { NAME_POOLS } from "../../content/names.generated.ts";
import { npcDefOf } from "../../content/npc-roster.ts";

export interface NpcProfile {
  id: string;
  name: string;
  gender: "f" | "m";
  age: number;
  title: string;
  districtId: string;
  tags: string[];
  cash: number;
  stats: { physique: number; agility: number; nerve: number; alertness: number };
  /** 住处/常去的具体锚点（在剧情现场里作为 routeTo） */
  homeAnchorId: string | null;
  /** 对白时的固定住处名（描述用） */
  homeLabel: string;
  /** 女性容貌评分 1–100（≥70 为焦点人物） */
  appearanceScore: number;
}

const FEMALE_SURNAMES = [
  "林", "苏", "陈", "周", "许", "沈", "顾", "宋", "唐", "叶", "程", "江", "温", "夏", "白",
  "秦", "方", "何", "罗", "韩", "姜", "陆", "孟", "邵", "施", "谢", "徐", "姚", "张", "赵",
];
const MALE_SURNAMES = [
  "李", "王", "张", "刘", "陈", "杨", "赵", "黄", "周", "吴", "徐", "孙", "胡", "朱", "高",
  "林", "何", "郭", "马", "罗", "梁", "宋", "郑", "谢", "韩", "唐", "冯", "于", "董", "萧",
];
const FEMALE_GIVEN = [
  "晓雨", "晚晴", "思琪", "梓涵", "雨桐", "梦瑶", "静怡", "佳宁", "诗涵", "欣怡",
  "可馨", "若曦", "曼妮", "露露", "瑶瑶", "安琪", "小满", "知夏", "清越", "书瑶",
  "明溪", "南乔", "佳慧", "子涵", "晓彤", "美玲", "春燕", "秀兰", "玉梅", "桂芳",
];
const MALE_GIVEN = [
  "志强", "浩然", "子轩", "明杰", "建国", "伟东", "晓峰", "文博", "宇轩", "天佑",
  "嘉豪", "俊杰", "立新", "国栋", "卫东", "春生", "家乐", "子墨", "一鸣", "思远",
  "建军", "德明", "振华", "阿强", "小刚", "明辉", "伟民", "守成", "福生", "永康",
];
const FEMALE_CHARS = [
  "梓", "涵", "雨", "桐", "梦", "瑶", "静", "怡", "佳", "宁", "诗", "欣", "可", "馨", "若", "曦",
  "曼", "妮", "露", "安", "琪", "知", "夏", "清", "越", "书", "明", "溪", "南", "乔", "慧", "彤",
  "玲", "燕", "兰", "梅", "芳", "雪", "晴", "月", "星", "婷", "颖", "洁", "琳", "婉", "柔", "嘉",
  "悦", "思", "妍", "语", "诺", "秋", "冬", "春", "芷", "萱", "菡", "菲", "霞", "倩", "媛", "婧",
];
const MALE_CHARS = [
  "志", "强", "浩", "然", "子", "轩", "明", "杰", "建", "国", "伟", "东", "晓", "峰", "文", "博",
  "宇", "天", "佑", "嘉", "豪", "俊", "立", "新", "栋", "卫", "春", "生", "家", "乐", "墨", "一",
  "鸣", "思", "远", "军", "德", "振", "华", "刚", "辉", "民", "守", "成", "福", "永", "康", "海",
  "涛", "鹏", "飞", "龙", "斌", "凯", "鑫", "磊", "超", "亮", "勇", "威", "宁", "泽", "航", "睿",
];

interface AgeBand {
  min: number;
  max: number;
  weight: number;
}

const AGE_BANDS: AgeBand[] = [
  { min: 6, max: 11, weight: 5 },
  { min: 12, max: 14, weight: 4 },
  { min: 15, max: 17, weight: 5 },
  { min: 18, max: 22, weight: 22 },
  { min: 23, max: 29, weight: 23 },
  { min: 30, max: 39, weight: 14 },
  { min: 40, max: 49, weight: 11 },
  { min: 50, max: 59, weight: 10 },
  { min: 60, max: 72, weight: 6 },
];

/** 头像模板年龄档 id（对应 §6.6 的 9 套） */
export const AGE_BAND_IDS = ["0_11", "12_14", "15_17", "18_22", "23_29", "30_39", "40_49", "50_59", "60plus"] as const;

export function ageBandIndex(age: number): number {
  if (age <= 11) return 0;
  if (age <= 14) return 1;
  if (age <= 17) return 2;
  if (age <= 22) return 3;
  if (age <= 29) return 4;
  if (age <= 39) return 5;
  if (age <= 49) return 6;
  if (age <= 59) return 7;
  return 8;
}

/**
 * 容貌分档槽位（Wave 20 用户定）：槽位 01–12=容貌 60–69 普通、13–24=40–59 丑、
 * 25–36=40 以下特别丑，缺陷随分数降低递增；区间内种子随机。
 * 70+ 不配图/无立绘。未评分者（男性/未成年 appearanceScore=0）用种子伪分
 * 35–69 选档（不落库、不影响彩光口径）；未成年固定普通档。
 */
export function appearanceSlotOf(seed: string, npcId: string, age: number, appearanceScore: number): number {
  let tierBase = 0;
  if (age >= 18) {
    const effective =
      appearanceScore > 0 ? appearanceScore : 35 + (mix32(seed, npcId, "appearance-tier") % 35);
    tierBase = effective >= 60 ? 0 : effective >= 40 ? 12 : 24;
  }
  return tierBase + (mix32(seed, npcId, "avatar") % 12) + 1;
}

/** 高容貌档：70–79→70、80–89→80、90+→90；<70 返回 null。 */
export function highscoreTierOf(appearanceScore: number): 70 | 80 | 90 | null {
  if (appearanceScore >= 90) return 90;
  if (appearanceScore >= 80) return 80;
  if (appearanceScore >= 70) return 70;
  return null;
}

/**
 * 高容貌填充图 id（Wave 23 用户定，覆盖此前 70+ 无图口径）：
 * - 容貌 ≥70 且年龄 ≥30：sprite30_<f|m>_<70|80|90>_<01..09> 透明立绘，档内种子选一张；
 * - 容貌 ≥70 且年龄 <30：blankcard_<70|80|90> 空白卡（绿/蓝/金、无人物），彩光徽标照常；
 * - 容貌 <70：返回空串，走现有分档头像/立绘池。
 */
export function highscoreImageIdOf(
  seed: string,
  npcId: string,
  gender: string,
  age: number,
  appearanceScore = 0,
): string {
  const tier = highscoreTierOf(appearanceScore);
  if (!tier) return "";
  if (age < 30) return `blankcard_${tier}`;
  const slot = (mix32(seed, npcId, "highscore-sprite") % 9) + 1;
  return `sprite30_${gender}_${tier}_${String(slot).padStart(2, "0")}`;
}

/**
 * 头像 id（Wave 26 统一形象源）：与立绘返回同一张图。
 * 根因：旧 av_ 头像池与 sprite_ 立绘池是两批分别生成的不同的人，
 * 同槽位也不是同一张脸，导致人物卡与对话人物不一致。
 * 现在全界面（人物卡/名册/微聊/剧情）共用 spriteIdOf 一张图。
 * Wave 30 ordinary 普通人图池已接入（<70 全普通人），avatarIdOf 自动跟随。
 */
export function avatarIdOf(
  seed: string,
  npcId: string,
  gender: string,
  age: number,
  appearanceScore = 0,
): string {
  return spriteIdOf(seed, npcId, gender, age, appearanceScore);
}

/**
 * 普通人图池每档每性别张数（Wave 30 用户定）：每年龄档 4 组九宫格 = 36 张；
 * 20–30 岁人群翻倍——18_22/23_29 两档各 72 张。槽位 01..36 / 01..72。
 */
export function ordinaryPoolSize(band: string): number {
  return band === "18_22" || band === "23_29" ? 72 : 36;
}

/**
 * 普通人图 id（Wave 30）：容貌 <70（含未评分 0、未成年）全部普通人长相，
 * 不再按分数分丑档；按性别+年龄档种子确定性选槽，同 NPC 固定不跳变。
 */
export function ordinaryImageIdOf(seed: string, npcId: string, gender: string, age: number): string {
  const band = AGE_BAND_IDS[ageBandIndex(age)] ?? "18_22";
  const slot = (mix32(seed, npcId, "ordinary-sprite") % ordinaryPoolSize(band)) + 1;
  return `ordinary_${gender}_${band}_${String(slot).padStart(2, "0")}`;
}

/**
 * galgame 立绘 id（Wave 20/26/30）：透明 PNG 半身立绘，全界面唯一形象源
 * （avatarIdOf 直接委托本函数）。容貌 ≥70 走高容貌填充图（Wave 23：
 * 30+ sprite30、<30 blankcard）；<70 走普通人图池（Wave 30）。
 * 缺图时前端回退头像/占位。
 */
export function spriteIdOf(
  seed: string,
  npcId: string,
  gender: string,
  age: number,
  appearanceScore = 0,
): string {
  const high = highscoreImageIdOf(seed, npcId, gender, age, appearanceScore);
  if (high) return high;
  return ordinaryImageIdOf(seed, npcId, gender, age);
}

/**
 * 人物卡背景图 id（Wave 20 追加）：90 种背景按 NPC 种子确定性随机选一张，
 * 同一 NPC 固定不跳变。缺图时前端回退现有渐变/场景图。
 */
export function bgIdOf(seed: string, npcId: string): string {
  const n = (mix32(seed, npcId, "card-bg") % 90) + 1;
  return `bg_${String(n).padStart(2, "0")}`;
}

/** 游戏现年（年代名换算基准）。 */
export const GAME_CURRENT_YEAR = 2026;

/** 年龄 → 出生年代档（姓名库 modern-<年代> 池）：1950s 及以前归 50 档，2020s 归 10 档。 */
export function nameEraOf(age: number): string {
  const birthYear = GAME_CURRENT_YEAR - age;
  if (birthYear < 1960) return "50";
  if (birthYear < 1970) return "60";
  if (birthYear < 1980) return "70";
  if (birthYear < 1990) return "80";
  if (birthYear < 2000) return "90";
  if (birthYear < 2010) return "00";
  return "10";
}

/**
 * 按出生年代从姓名库抽名（Wave 20）：85% 年代池、15% 通用池掺抽，
 * 独立种子流（mix32 seed+npcId+"era-name"+attempt），不扰动档案主 RNG 序列；
 * attempt>0 供同场景重名去重重抽。手写固定 NPC 不走这里。
 */
export function eraNameOf(seed: string, npcId: string, gender: "f" | "m", age: number, attempt = 0): string {
  // 单次 mix32 拆两段用（索引构建热路径，避免额外 Rng 分配）
  const h = mix32(seed, npcId, "era-name", attempt);
  const era = h % 100 < 15 ? "通用" : nameEraOf(age);
  const pool = NAME_POOLS[`${era}_${gender}`] ?? NAME_POOLS[`通用_${gender}`]!;
  return pool[Math.floor(h / 100) % pool.length]!;
}


const TRAIT_TAGS_F = ["文静", "外向", "胆小", "细心", "急性子", "慢性子", "爱笑", "冷淡", "要强", "迷糊"];
const TRAIT_TAGS_M = ["沉稳", "外向", "胆小", "爽快", "急性子", "慢性子", "老实", "冷淡", "要强", "话少"];

interface TitleInfo {
  title: string;
  tags: string[];
}

/** 各身份在片区里的通用回老家/住处锚点（无手写住处时） */
interface RoleSpec extends TitleInfo {
  ageMin: number;
  ageMax: number;
  gender?: "f" | "m";
  cashMin: number;
  cashMax: number;
  homeAnchorId?: string | null;
  homeLabel?: string;
}

const ROLE_SPECS: Array<{ pattern: RegExp; spec: RoleSpec }> = [
  // Wave 6 生成场景固定岗位/班级/住户（id 含岗位 code，档案按 code 定身份与年龄）
  { pattern: /^npc_role_w6_primary_student_/, spec: { title: "小学生", tags: ["学生", "未成年", "小学"], ageMin: 7, ageMax: 12, cashMin: 5, cashMax: 80, homeLabel: "家里" } },
  { pattern: /^npc_role_w6_middle_student_/, spec: { title: "初中生", tags: ["学生", "未成年", "中学"], ageMin: 12, ageMax: 15, cashMin: 10, cashMax: 120, homeLabel: "家里" } },
  { pattern: /^npc_role_w6_high_student_/, spec: { title: "高中生", tags: ["学生", "中学"], ageMin: 15, ageMax: 18, cashMin: 20, cashMax: 180, homeLabel: "家里" } },
  { pattern: /^npc_role_w6_vocational_student_/, spec: { title: "中专生", tags: ["学生", "职校"], ageMin: 16, ageMax: 20, cashMin: 30, cashMax: 240, homeLabel: "学校宿舍" } },
  { pattern: /^npc_role_w6_(university_student|dorm_student)_/, spec: { title: "大学生", tags: ["学生", "大学", "住宿"], ageMin: 18, ageMax: 23, cashMin: 30, cashMax: 320, homeLabel: "大学宿舍" } },
  { pattern: /^npc_role_w6_dorm_worker_/, spec: { title: "职工", tags: ["职工", "住宿"], ageMin: 20, ageMax: 45, cashMin: 80, cashMax: 420, homeLabel: "职工宿舍" } },
  { pattern: /^npc_role_w6_resident_/, spec: { title: "住户", tags: ["居民", "住户"], ageMin: 22, ageMax: 58, cashMin: 60, cashMax: 460, homeLabel: "自家住处" } },
  { pattern: /^npc_role_w6_doctor_/, spec: { title: "医生", tags: ["医疗", "医生"], ageMin: 28, ageMax: 56, cashMin: 180, cashMax: 700 } },
  { pattern: /^npc_role_w6_nurse_/, spec: { title: "护士", tags: ["医疗", "护士"], ageMin: 22, ageMax: 46, cashMin: 100, cashMax: 450 } },
  { pattern: /^npc_role_w6_teacher_/, spec: { title: "教师", tags: ["教育", "教师"], ageMin: 24, ageMax: 52, cashMin: 120, cashMax: 560 } },
  { pattern: /^npc_role_w6_gov_/, spec: { title: "公务员", tags: ["政务", "公务员"], ageMin: 24, ageMax: 52, cashMin: 150, cashMax: 620 } },
  { pattern: /^npc_role_w6_banker_/, spec: { title: "银行职员", tags: ["金融", "职场"], ageMin: 24, ageMax: 46, cashMin: 160, cashMax: 650 } },
  { pattern: /^npc_role_w6_librarian_/, spec: { title: "图书管理员", tags: ["文化", "职工"], ageMin: 24, ageMax: 52, cashMin: 90, cashMax: 420 } },
  { pattern: /^npc_role_w6_farmer_/, spec: { title: "农户", tags: ["农业", "农户"], ageMin: 30, ageMax: 66, cashMin: 60, cashMax: 520, homeLabel: "村里住处" } },
  { pattern: /^npc_role_w6_(worker|logistics)_/, spec: { title: "工厂职工", tags: ["职工", "工业"], ageMin: 20, ageMax: 50, cashMin: 80, cashMax: 460 } },
  { pattern: /^npc_role_w6_cook_/, spec: { title: "厨师", tags: ["餐饮", "厨师"], ageMin: 25, ageMax: 52, cashMin: 100, cashMax: 480 } },
  { pattern: /^npc_role_w6_(clerk|cashier|server|barista|guide|hotel|bartender)_/, spec: { title: "店员", tags: ["店员", "服务业"], ageMin: 19, ageMax: 40, cashMin: 50, cashMax: 380 } },
  { pattern: /^npc_role_w6_(office|reception|coach)_/, spec: { title: "上班族", tags: ["职场", "通勤"], ageMin: 22, ageMax: 46, cashMin: 120, cashMax: 620 } },
  { pattern: /^npc_role_w6_security_/, spec: { title: "保安", tags: ["保安"], ageMin: 35, ageMax: 58, cashMin: 40, cashMax: 260 } },
  { pattern: /^npc_role_w6_cleaner_/, spec: { title: "保洁", tags: ["保洁", "职工"], ageMin: 40, ageMax: 60, cashMin: 30, cashMax: 220 } },
  { pattern: /^npc_role_w6_dorm_super_/, spec: { title: "宿管", tags: ["宿管", "校园"], ageMin: 44, ageMax: 58, gender: "f", cashMin: 40, cashMax: 240, homeLabel: "宿舍值班室" } },
  { pattern: /^npc_role_w6_canteen_/, spec: { title: "食堂员工", tags: ["职工", "食堂"], ageMin: 28, ageMax: 55, cashMin: 40, cashMax: 280 } },
  { pattern: /^npc_role_conv_\d+$/, spec: { title: "便利店店员", tags: ["店员", "服务业"], ageMin: 19, ageMax: 36, cashMin: 40, cashMax: 280, homeAnchorId: "a_univ_conv_inside", homeLabel: "大学城职工宿舍" } },
  { pattern: /^npc_role_canteen_\d+$/, spec: { title: "食堂员工", tags: ["职工", "食堂"], ageMin: 28, ageMax: 55, cashMin: 30, cashMax: 240, homeAnchorId: "a_univ_canteen", homeLabel: "大学城职工宿舍" } },
  { pattern: /^npc_role_gate_\d+$/, spec: { title: "校门门卫", tags: ["保安", "门卫"], ageMin: 38, ageMax: 58, cashMin: 30, cashMax: 200, homeAnchorId: "a_univ_gate", homeLabel: "校门值班室附近" } },
  { pattern: /^npc_role_dorm_super$/, spec: { title: "宿管", tags: ["宿管", "校园"], ageMin: 44, ageMax: 58, gender: "f", cashMin: 30, cashMax: 200, homeAnchorId: "a_univ_dorm3", homeLabel: "3号宿舍楼值班室" } },
  { pattern: /^npc_role_tutor_\d+$/, spec: { title: "辅导老师", tags: ["教师", "教育"], ageMin: 24, ageMax: 38, cashMin: 100, cashMax: 500, homeAnchorId: "a_univ_tutor", homeLabel: "大学城教职工公寓" } },
  { pattern: /^npc_role_teacher_1$/, spec: { title: "大学讲师", tags: ["教师", "教育"], ageMin: 32, ageMax: 48, cashMin: 150, cashMax: 600, homeAnchorId: "a_univ_class302", homeLabel: "大学城教职工公寓" } },
  { pattern: /^npc_role_security_\d+$/, spec: { title: "小区保安", tags: ["保安"], ageMin: 35, ageMax: 58, cashMin: 30, cashMax: 200, homeAnchorId: "a_gate", homeLabel: "幸福里物业值班室" } },
  { pattern: /^npc_role_cleaner_\d+$/, spec: { title: "小区保洁", tags: ["保洁", "职工"], ageMin: 40, ageMax: 58, cashMin: 20, cashMax: 160, homeAnchorId: "a_trash", homeLabel: "幸福里物业休息室" } },
  { pattern: /^npc_uni_class2401_\d+$/, spec: { title: "大学生", tags: ["学生", "大学"], ageMin: 18, ageMax: 22, cashMin: 30, cashMax: 320 } },
  { pattern: /^npc_uni_dorm412_[234]$/, spec: { title: "大学生", tags: ["学生", "大学", "住宿"], ageMin: 18, ageMax: 22, gender: "f", cashMin: 30, cashMax: 320, homeAnchorId: "a_univ_dorm3_room", homeLabel: "大学城3号宿舍楼412" } },
  { pattern: /^npc_role_dorm3_student_\d+$/, spec: { title: "大学生", tags: ["学生", "大学", "住宿"], ageMin: 18, ageMax: 22, cashMin: 30, cashMax: 320, homeAnchorId: "a_univ_dorm3_room", homeLabel: "大学城3号宿舍楼" } },
];

function roleSpecOf(npcId: string): RoleSpec | null {
  // 随机居民 id 不命中任何固定岗位规格，跳过正则表（5 万索引构建热路径）。
  if (!npcId.startsWith("npc_role_") && !npcId.startsWith("npc_uni_")) return null;
  for (const item of ROLE_SPECS) {
    if (item.pattern.test(npcId)) return item.spec;
  }
  return null;
}

/**
 * Wave 8 金档修复 A（尾部拉伸）：原始容貌分公式上限 86，金档门槛 90 不可达。
 * 原始分 ≥80 映射为 80+round((raw-80)*2.5)（86→95、84→90、82→85、80→80，封顶 95）；
 * 80 以下不变。完整档案/轻档案/手写 NPC 统一过此函数，避免双写漂移。
 */
export function mapAppearanceScore(raw: number): number {
  if (raw < 80) return raw;
  return Math.min(95, 80 + Math.round((raw - 80) * 2.5));
}

/** 手写核心人物（性格完整，离线/测试直接可用） */
export const AUTHORED_NPCS: Record<string, {
  name: string;
  gender: "f" | "m";
  age: number;
  title: string;
  districtId: string;
  tags: string[];
  cash: number;
  stats: NpcProfile["stats"];
  homeAnchorId: string | null;
  homeLabel: string;
  appearanceScore: number;
}> = {
  npc_lin: {
    name: "林晓雨",
    gender: "f",
    age: 24,
    title: "独居租客",
    districtId: "oldtown",
    tags: ["胆小", "独居", "普通"],
    cash: 186,
    stats: { physique: 38, agility: 45, nerve: 35, alertness: 50 },
    homeAnchorId: "a_502_living",
    homeLabel: "幸福里3栋502",
    appearanceScore: 72,
  },
  npc_su: {
    name: "苏晚晴",
    gender: "f",
    age: 21,
    title: "大学生",
    districtId: "university",
    tags: ["文静", "喜欢独处", "图书馆常客"],
    cash: 264,
    stats: { physique: 40, agility: 52, nerve: 44, alertness: 56 },
    homeAnchorId: "a_univ_dorm3_room",
    homeLabel: "大学城3号宿舍楼412",
    appearanceScore: 86,
  },
};

function pickBandByRoll(roll: number): AgeBand {
  const total = AGE_BANDS.reduce((s, b) => s + b.weight, 0);
  let r = roll * total;
  for (const band of AGE_BANDS) {
    r -= band.weight;
    if (r <= 0) return band;
  }
  return AGE_BANDS[AGE_BANDS.length - 1]!;
}

function legacyTitleFor(age: number, gender: "f" | "m", roll: number): TitleInfo {
  if (age <= 11) return { title: "小学生", tags: ["学生", "未成年", "居民"] };
  if (age <= 14) return { title: "初中生", tags: ["学生", "未成年"] };
  if (age <= 17) {
    return roll < 0.6
      ? { title: "高中生", tags: ["学生", "未成年", "中学"] }
      : { title: "中专生", tags: ["学生", "未成年", "职校"] };
  }
  if (age <= 22) {
    if (roll < 0.55) return { title: "大学生", tags: ["学生", "大学"] };
    if (roll < 0.75) return { title: "奶茶店店员", tags: ["店员", "服务业", "兼职"] };
    return { title: "便利店店员", tags: ["店员", "服务业"] };
  }
  if (age <= 29) {
    if (roll < 0.35) return { title: "上班族", tags: ["职场", "通勤"] };
    if (roll < 0.55) return { title: "便利店店员", tags: ["店员", "服务业"] };
    if (roll < 0.7) return { title: "外卖骑手", tags: ["骑手", "奔波"] };
    if (roll < 0.85) return { title: "自由职业者", tags: ["自由职业"] };
    return { title: gender === "f" ? "辅导老师" : "家教老师", tags: ["教育", "兼职"] };
  }
  if (age <= 39) {
    if (roll < 0.3) return { title: "上班族", tags: ["职场", "通勤"] };
    if (roll < 0.5) return { title: "店主", tags: ["小生意人"] };
    if (roll < 0.7) return { title: "中学教师", tags: ["教育", "教师"] };
    return { title: gender === "f" ? "全职主妇" : "公司职员", tags: ["家庭", "居民"] };
  }
  if (age <= 49) {
    if (roll < 0.3) return { title: "店主", tags: ["小生意人"] };
    if (roll < 0.6) return { title: "工厂职工", tags: ["职工"] };
    return { title: "中学教师", tags: ["教育", "教师"] };
  }
  if (age <= 59) {
    if (roll < 0.45) return { title: "工厂职工", tags: ["职工"] };
    if (roll < 0.7) return { title: "菜摊摊主", tags: ["小生意人"] };
    return { title: "退休职工", tags: ["退休"] };
  }
  return { title: "退休老人", tags: ["退休", "老人"] };
}

function universityStaffTitle(age: number, roll: number): TitleInfo {
  if (age <= 29) {
    if (roll < 0.35) return { title: "上班族", tags: ["职场", "通勤"] };
    if (roll < 0.55) return { title: "便利店店员", tags: ["店员", "服务业"] };
    if (roll < 0.7) return { title: "奶茶店店员", tags: ["店员", "服务业"] };
    if (roll < 0.85) return { title: "辅导老师", tags: ["教育", "兼职"] };
    if (roll < 0.95) return { title: "外卖骑手", tags: ["骑手", "奔波"] };
    return { title: "店主", tags: ["小生意人"] };
  }
  if (age <= 49) {
    if (roll < 0.3) return { title: "大学教师", tags: ["教育", "教师"] };
    if (roll < 0.55) return { title: "食堂员工", tags: ["职工", "校园"] };
    if (roll < 0.75) return { title: "便利店店员", tags: ["店员", "服务业"] };
    if (roll < 0.88) return { title: "店主", tags: ["小生意人"] };
    return { title: "上班族", tags: ["职场", "通勤"] };
  }
  if (age <= 59) {
    if (roll < 0.35) return { title: "食堂员工", tags: ["职工", "校园"] };
    if (roll < 0.65) return { title: "宿管", tags: ["宿管", "校园"] };
    if (roll < 0.85) return { title: "店主", tags: ["小生意人"] };
    return { title: "退休职工", tags: ["退休"] };
  }
  return { title: "退休老人", tags: ["退休", "老人"] };
}

const DISTRICT_AGE_BANDS: Record<string, AgeBand[]> = {
  // 市中心/滨江更年轻、职场人口多；安平/临江镇工作年龄为主；柳溪村偏年长。
  downtown: [
    { min: 6, max: 11, weight: 3 }, { min: 12, max: 14, weight: 3 }, { min: 15, max: 17, weight: 4 },
    { min: 18, max: 22, weight: 18 }, { min: 23, max: 29, weight: 28 }, { min: 30, max: 39, weight: 22 },
    { min: 40, max: 49, weight: 11 }, { min: 50, max: 59, weight: 7 }, { min: 60, max: 72, weight: 4 },
  ],
  binjiang: [
    { min: 6, max: 11, weight: 4 }, { min: 12, max: 14, weight: 3 }, { min: 15, max: 17, weight: 4 },
    { min: 18, max: 22, weight: 17 }, { min: 23, max: 29, weight: 27 }, { min: 30, max: 39, weight: 23 },
    { min: 40, max: 49, weight: 11 }, { min: 50, max: 59, weight: 7 }, { min: 60, max: 72, weight: 4 },
  ],
  anping: [
    { min: 6, max: 11, weight: 6 }, { min: 12, max: 14, weight: 5 }, { min: 15, max: 17, weight: 6 },
    { min: 18, max: 22, weight: 13 }, { min: 23, max: 29, weight: 18 }, { min: 30, max: 39, weight: 18 },
    { min: 40, max: 49, weight: 15 }, { min: 50, max: 59, weight: 11 }, { min: 60, max: 72, weight: 8 },
  ],
  linjiangtown: [
    { min: 6, max: 11, weight: 6 }, { min: 12, max: 14, weight: 5 }, { min: 15, max: 17, weight: 6 },
    { min: 18, max: 22, weight: 14 }, { min: 23, max: 29, weight: 19 }, { min: 30, max: 39, weight: 19 },
    { min: 40, max: 49, weight: 14 }, { min: 50, max: 59, weight: 10 }, { min: 60, max: 72, weight: 7 },
  ],
  liuxi: [
    { min: 6, max: 11, weight: 7 }, { min: 12, max: 14, weight: 5 }, { min: 15, max: 17, weight: 5 },
    { min: 18, max: 22, weight: 9 }, { min: 23, max: 29, weight: 12 }, { min: 30, max: 39, weight: 15 },
    { min: 40, max: 49, weight: 17 }, { min: 50, max: 59, weight: 16 }, { min: 60, max: 75, weight: 14 },
  ],
};

const DISTRICT_AGE_BAND_TOTALS = Object.fromEntries(
  Object.entries(DISTRICT_AGE_BANDS).map(([districtId, bands]) => [
    districtId,
    bands.reduce((sum, band) => sum + band.weight, 0),
  ]),
);
function pickDistrictBand(districtId: string, roll: number): AgeBand {
  const bands = DISTRICT_AGE_BANDS[districtId] ?? AGE_BANDS;
  const total = DISTRICT_AGE_BAND_TOTALS[districtId] ?? 100;
  let r = roll * total;
  for (const band of bands) {
    r -= band.weight;
    if (r <= 0) return band;
  }
  return bands[bands.length - 1]!;
}

function districtTitleFor(districtId: string, age: number, gender: "f" | "m", roll: number): TitleInfo {
  if (age <= 11) return { title: "小学生", tags: ["学生", "未成年", "小学"] };
  if (age <= 14) return { title: "初中生", tags: ["学生", "未成年", "中学"] };
  if (age <= 17) {
    const vocationalRate = districtId === "liuxi" || districtId === "linjiangtown" ? 0.48 : 0.32;
    return roll < vocationalRate
      ? { title: "中专生", tags: ["学生", "未成年", "职校"] }
      : { title: "高中生", tags: ["学生", "未成年", "中学"] };
  }
  if (age >= 60) {
    if (districtId === "liuxi" && roll < 0.45) return { title: "农户", tags: ["农业", "农户"] };
    if (roll < 0.72) return { title: "退休老人", tags: ["退休", "老人"] };
    return gender === "f"
      ? { title: "全职主妇", tags: ["家庭", "居民"] }
      : { title: "店主", tags: ["小生意人"] };
  }
  const rows = DISTRICT_TITLE_ROWS[districtId]?.[gender] ?? DISTRICT_TITLE_ROWS.liuxi![gender];
  let r = roll;
  for (const [weight, title, tags] of rows) {
    r -= weight;
    if (r <= 0) return { title, tags };
  }
  const last = rows[rows.length - 1]!;
  return { title: last[1], tags: last[2] };
}

type TitleRow = [number, string, string[]];
const DISTRICT_TITLE_ROWS: Record<string, Record<"f" | "m", TitleRow[]>> = {
  downtown: {
    f: [[0.3, "上班族", ["职场", "通勤"]], [0.12, "银行职员", ["金融", "职场"]], [0.16, "店员", ["店员", "服务业"]], [0.1, "服务员", ["服务业"]], [0.08, "公务员", ["政务", "公务员"]], [0.07, "医生", ["医疗", "医生"]], [0.06, "教师", ["教育", "教师"]], [0.06, "自由职业者", ["自由职业"]], [0.05, "外卖骑手", ["骑手", "奔波"]]],
    m: [[0.3, "上班族", ["职场", "通勤"]], [0.12, "银行职员", ["金融", "职场"]], [0.16, "店员", ["店员", "服务业"]], [0.1, "服务员", ["服务业"]], [0.08, "公务员", ["政务", "公务员"]], [0.07, "医生", ["医疗", "医生"]], [0.06, "教师", ["教育", "教师"]], [0.06, "自由职业者", ["自由职业"]], [0.05, "外卖骑手", ["骑手", "奔波"]]],
  },
  binjiang: {
    f: [[0.28, "上班族", ["职场", "通勤"]], [0.14, "工程师", ["科技", "职场"]], [0.1, "设计师", ["设计", "职场"]], [0.14, "店员", ["店员", "服务业"]], [0.08, "服务员", ["服务业"]], [0.07, "医生", ["医疗", "医生"]], [0.07, "教师", ["教育", "教师"]], [0.07, "自由职业者", ["自由职业"]], [0.05, "外卖骑手", ["骑手", "奔波"]]],
    m: [[0.28, "上班族", ["职场", "通勤"]], [0.14, "工程师", ["科技", "职场"]], [0.1, "设计师", ["设计", "职场"]], [0.14, "店员", ["店员", "服务业"]], [0.08, "服务员", ["服务业"]], [0.07, "医生", ["医疗", "医生"]], [0.07, "教师", ["教育", "教师"]], [0.07, "自由职业者", ["自由职业"]], [0.05, "外卖骑手", ["骑手", "奔波"]]],
  },
  anping: {
    f: [[0.16, "公务员", ["政务", "公务员"]], [0.14, "教师", ["教育", "教师"]], [0.1, "医生", ["医疗", "医生"]], [0.16, "店主", ["小生意人"]], [0.14, "店员", ["店员", "服务业"]], [0.1, "上班族", ["职场", "通勤"]], [0.08, "工厂职工", ["职工", "工业"]], [0.07, "农户", ["农业", "农户"]], [0.05, "全职主妇", ["家庭", "居民"]]],
    m: [[0.16, "公务员", ["政务", "公务员"]], [0.14, "教师", ["教育", "教师"]], [0.1, "医生", ["医疗", "医生"]], [0.16, "店主", ["小生意人"]], [0.14, "店员", ["店员", "服务业"]], [0.1, "上班族", ["职场", "通勤"]], [0.08, "工厂职工", ["职工", "工业"]], [0.07, "农户", ["农业", "农户"]], [0.05, "外卖骑手", ["骑手", "奔波"]]],
  },
  linjiangtown: {
    f: [[0.22, "工厂职工", ["职工", "工业"]], [0.14, "物流员工", ["物流", "职工"]], [0.15, "店主", ["小生意人"]], [0.14, "店员", ["店员", "服务业"]], [0.1, "农户", ["农业", "农户"]], [0.08, "教师", ["教育", "教师"]], [0.06, "医生", ["医疗", "医生"]], [0.06, "外卖骑手", ["骑手", "奔波"]], [0.05, "全职主妇", ["家庭", "居民"]]],
    m: [[0.22, "工厂职工", ["职工", "工业"]], [0.14, "物流员工", ["物流", "职工"]], [0.15, "店主", ["小生意人"]], [0.14, "店员", ["店员", "服务业"]], [0.1, "农户", ["农业", "农户"]], [0.08, "教师", ["教育", "教师"]], [0.06, "医生", ["医疗", "医生"]], [0.06, "外卖骑手", ["骑手", "奔波"]], [0.05, "上班族", ["职场", "通勤"]]],
  },
  liuxi: {
    f: [[0.34, "农户", ["农业", "农户"]], [0.12, "合作社职工", ["农业", "职工"]], [0.12, "店主", ["小生意人"]], [0.1, "店员", ["店员", "服务业"]], [0.08, "教师", ["教育", "教师"]], [0.06, "医生", ["医疗", "医生"]], [0.08, "全职主妇", ["家庭", "居民"]], [0.05, "自由职业者", ["自由职业"]], [0.05, "退休职工", ["退休"]]],
    m: [[0.34, "农户", ["农业", "农户"]], [0.12, "合作社职工", ["农业", "职工"]], [0.12, "店主", ["小生意人"]], [0.1, "店员", ["店员", "服务业"]], [0.08, "教师", ["教育", "教师"]], [0.06, "医生", ["医疗", "医生"]], [0.08, "工厂职工", ["职工", "工业"]], [0.05, "自由职业者", ["自由职业"]], [0.05, "退休职工", ["退休"]]],
  },
};
const DISTRICT_HOME_LABELS: Record<string, string> = {
  downtown: "市中心住处",
  binjiang: "滨江新区住处",
  anping: "安平县城住处",
  linjiangtown: "临江镇住处",
  liuxi: "柳溪村住处",
};

function makeName(rng: Rng, seed: string, npcId: string, gender: "f" | "m", age: number): string {
  // 旧拼名取数保留（只为不扰动后续 trait/容貌/现金的 RNG 序列，结果弃用）；
  // 实际姓名按出生年代从姓名库抽（eraNameOf 独立种子流）。
  const surnames = gender === "f" ? FEMALE_SURNAMES : MALE_SURNAMES;
  const given = gender === "f" ? FEMALE_GIVEN : MALE_GIVEN;
  const chars = gender === "f" ? FEMALE_CHARS : MALE_CHARS;
  void surnames[Math.floor(rng.next() * surnames.length)];
  if (rng.next() < 0.55) {
    void given[Math.floor(rng.next() * given.length)];
  } else {
    void chars[Math.floor(rng.next() * chars.length)];
    void chars[Math.floor(rng.next() * chars.length)];
  }
  return eraNameOf(seed, npcId, gender, age);
}

export interface ResidentLightBase {
  id: string;
  name: string;
  gender: "f" | "m";
  age: number;
  title: string;
  trait: string;
  appearanceScore: number;
  authored: boolean;
}

/** 索引专用轻档案：与完整档案同种子同取数顺序，只跳过现金/属性等索引不需要的字段。 */
export function generateResidentLightBase(seed: string, npcId: string, districtId: string): ResidentLightBase {
  const rosterDef = npcDefOf(npcId);
  if (rosterDef && !AUTHORED_NPCS[npcId]) {
    return {
      id: npcId,
      name: rosterDef.name,
      gender: rosterDef.gender,
      age: rosterDef.age,
      title: rosterDef.title,
      trait: rosterDef.personality.split(/[，。]/)[0] ?? rosterDef.title,
      appearanceScore: rosterDef.appearance,
      authored: rosterDef.tier === "core" || rosterDef.tier === "coreCommon",
    };
  }
  const authored = AUTHORED_NPCS[npcId];
  if (authored) {
    return {
      id: npcId,
      name: authored.name,
      gender: authored.gender,
      age: authored.age,
      title: authored.title,
      trait: authored.tags[0] ?? authored.title,
      appearanceScore: mapAppearanceScore(authored.appearanceScore),
      authored: true,
    };
  }
  const rng = new Rng(mix32(seed, "npc", npcId));
  const role = roleSpecOf(npcId);
  const gender: "f" | "m" = role?.gender ?? (rng.next() < 0.55 ? "f" : "m");
  let age: number;
  let title: string;
  if (role) {
    age = role.ageMin + Math.floor(rng.next() * (role.ageMax - role.ageMin + 1));
    rng.next();
    title = role.title;
  } else if (districtId === "university") {
    if (rng.next() < 0.8) {
      age = 18 + Math.floor(rng.next() * 8);
      title = rng.next() < 0.72 ? "大学生" : "研究生";
    } else {
      age = 22 + Math.floor(rng.next() * 47);
      title = universityStaffTitle(age, rng.next()).title;
    }
  } else if (districtId in DISTRICT_AGE_BANDS) {
    const band = pickDistrictBand(districtId, rng.next());
    age = band.min + Math.floor(rng.next() * (band.max - band.min + 1));
    title = districtTitleFor(districtId, age, gender, rng.next()).title;
  } else {
    const band = pickBandByRoll(rng.next());
    age = band.min + Math.floor(rng.next() * (band.max - band.min + 1));
    title = legacyTitleFor(age, gender, rng.next()).title;
  }
  const name = makeName(rng, seed, npcId, gender, age);
  const traitPool = gender === "f" ? TRAIT_TAGS_F : TRAIT_TAGS_M;
  const trait = traitPool[Math.floor(rng.next() * traitPool.length)]!;
  let appearanceScore = 0;
  if (gender === "f" && age >= 18) {
    const a = rng.next();
    const b = rng.next();
    appearanceScore = mapAppearanceScore(Math.round(32 + ((a + b) / 2) * 54));
  }
  return { id: npcId, name, gender, age, title, trait, appearanceScore, authored: false };
}

/** 按存档种子 + npcId 确定性生成一名居民档案（Wave45 名单内走固定配置表） */
export function generateNpcProfile(seed: string, npcId: string, districtId: string): NpcProfile {
  const rosterDef = npcDefOf(npcId);
  if (rosterDef && !AUTHORED_NPCS[npcId]) {
    const rng = new Rng(mix32(seed, "npc", npcId));
    const trait = rosterDef.personality.split(/[，。]/)[0] ?? rosterDef.title;
    return {
      id: npcId,
      name: rosterDef.name,
      gender: rosterDef.gender,
      age: rosterDef.age,
      title: rosterDef.title,
      districtId: rosterDef.districtId,
      tags: [trait, rosterDef.title],
      cash: 20 + Math.floor(rng.next() * 480),
      stats: {
        physique: 30 + Math.floor(rng.next() * 40),
        agility: 30 + Math.floor(rng.next() * 40),
        nerve: 25 + Math.floor(rng.next() * 45),
        alertness: 30 + Math.floor(rng.next() * 40),
      },
      homeAnchorId: null,
      homeLabel: rosterDef.homeAddress,
      appearanceScore: rosterDef.appearance,
    };
  }
  const authored = AUTHORED_NPCS[npcId];
  if (authored) {
    return {
      id: npcId,
      name: authored.name,
      gender: authored.gender,
      age: authored.age,
      title: authored.title,
      districtId: authored.districtId,
      tags: authored.tags,
      cash: authored.cash,
      stats: authored.stats,
      homeAnchorId: authored.homeAnchorId,
      homeLabel: authored.homeLabel,
      appearanceScore: mapAppearanceScore(authored.appearanceScore),
    };
  }

  const rng = new Rng(mix32(seed, "npc", npcId));
  const role = roleSpecOf(npcId);
  const gender: "f" | "m" = role?.gender ?? (rng.next() < 0.55 ? "f" : "m");

  let age: number;
  let titleInfo: TitleInfo;
  if (role) {
    age = role.ageMin + Math.floor(rng.next() * (role.ageMax - role.ageMin + 1));
    rng.next(); // 保持取数顺序稳定（原 roll 位）
    titleInfo = { title: role.title, tags: role.tags };
  } else if (districtId === "university") {
    // 大学城人口结构（§6.1 片区配额）：学生约 80%（约 6,000），教职工与校园服务业约 20%
    if (rng.next() < 0.8) {
      age = 18 + Math.floor(rng.next() * 8); // 18–25
      titleInfo =
        rng.next() < 0.72
          ? { title: "大学生", tags: ["学生", "大学"] }
          : { title: "研究生", tags: ["学生", "大学", "研究生"] };
    } else {
      age = 22 + Math.floor(rng.next() * 47); // 22–68
      titleInfo = universityStaffTitle(age, rng.next());
    }
  } else if (districtId in DISTRICT_AGE_BANDS) {
    const band = pickDistrictBand(districtId, rng.next());
    age = band.min + Math.floor(rng.next() * (band.max - band.min + 1));
    titleInfo = districtTitleFor(districtId, age, gender, rng.next());
  } else {
    const band = pickBandByRoll(rng.next());
    age = band.min + Math.floor(rng.next() * (band.max - band.min + 1));
    titleInfo = legacyTitleFor(age, gender, rng.next());
  }

  const name = makeName(rng, seed, npcId, gender, age);

  const traitPool = gender === "f" ? TRAIT_TAGS_F : TRAIT_TAGS_M;
  const trait = traitPool[Math.floor(rng.next() * traitPool.length)]!;

  // 成年女性的容貌评分：均值约 59，≥70 约 18%
  let appearanceScore = 0;
  if (gender === "f" && age >= 18) {
    const a = rng.next();
    const b = rng.next();
    appearanceScore = mapAppearanceScore(Math.round(32 + ((a + b) / 2) * 54));
  }

  const cash = role
    ? role.cashMin + Math.floor(rng.next() * (role.cashMax - role.cashMin + 1))
    : 20 + Math.floor(rng.next() * 480);

  const stats = {
    physique: 30 + Math.floor(rng.next() * 40),
    agility: 30 + Math.floor(rng.next() * 40),
    nerve: 25 + Math.floor(rng.next() * 45),
    alertness: 30 + Math.floor(rng.next() * 40),
  };

  const homeAnchorId = role?.homeAnchorId !== undefined ? role.homeAnchorId : (DISTRICT_DEFAULT_ROUTE[districtId] ?? null);
  const isStudent = titleInfo.tags.includes("学生");
  const defaultHomeLabel = isStudent ? "学校宿舍" : (DISTRICT_HOME_LABELS[districtId] ?? "附近住处");

  return {
    id: npcId,
    name,
    gender,
    age,
    title: titleInfo.title,
    districtId,
    tags: [trait, ...titleInfo.tags],
    cash,
    stats,
    homeAnchorId,
    homeLabel: role?.homeLabel ?? defaultHomeLabel,
    appearanceScore,
  };
}

