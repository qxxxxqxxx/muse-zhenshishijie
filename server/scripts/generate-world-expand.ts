/**
 * Wave 6 世界扩容数据生成器（确定性、可复现）。
 *
 * 运行：bun server/scripts/generate-world-expand.ts
 * 输出：server/src/content/world-expand.generated.ts
 *
 * 这里只生成静态配置元组：场景 id / 名称 / 片区 / 类型 / 片区图坐标 /
 * 是否主要热点 / 剧情街区 areaId。锚点、物件、容量、固定人员与居民候选池
 * 由 content/world.ts、content/presence.ts 按类型展开，避免把 440 个场景
 * 手写成数千行重复对象。现有 14 个场景不在生成范围内，id 与坐标保持不变。
 */
import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

type Tuple = [string, string, string, string, number, number, 0 | 1, string];

interface Hood {
  slug: string;
  name: string;
  x: number;
  y: number;
}
interface Stem {
  slug: string;
  name: string;
}
interface Explicit {
  slug: string;
  name: string;
  type: string;
  hood: string;
  major?: boolean;
}
interface DistrictGen {
  id: string;
  label: string;
  targetNew: number;
  hoods: Hood[];
  stems: Stem[];
  counts: Record<string, number>;
  explicit: Explicit[];
}

const hood = (slug: string, name: string, x: number, y: number): Hood => ({ slug, name, x, y });
const stem = (slug: string, name: string): Stem => ({ slug, name });
const ex = (slug: string, name: string, type: string, hoodSlug: string, major = true): Explicit => ({
  slug,
  name,
  type,
  hood: hoodSlug,
  major,
});

const DISTRICTS: DistrictGen[] = [
  {
    id: "oldtown",
    label: "老城·站前",
    targetNew: 33,
    hoods: [
      hood("station", "站前", 0.48, 0.52),
      hood("xingfuli", "幸福里", 0.22, 0.48),
      hood("jianshe", "建设路", 0.62, 0.34),
      hood("chengnan", "城南", 0.48, 0.78),
      hood("fangzhi", "纺织厂", 0.76, 0.62),
      hood("caishichang", "菜市场", 0.3, 0.72),
      hood("hexi", "河西", 0.16, 0.2),
      hood("laojie", "老街", 0.72, 0.18),
    ],
    stems: [
      stem("jianshe", "建设路"), stem("station", "站前"), stem("xingfuli", "幸福里"),
      stem("chengnan", "城南"), stem("fangzhi", "纺织厂"), stem("hexi", "河西"),
      stem("laojie", "老街"), stem("dongfeng", "东风路"), stem("renmin", "人民路"),
      stem("wutong", "梧桐巷"), stem("qiaotou", "桥头"), stem("nanhu", "南湖"),
      stem("beijie", "北街"), stem("xinhua", "新华路"), stem("gongnong", "工农路"),
      stem("shuangqiao", "双桥"), stem("hongqi", "红旗路"), stem("jiefang", "解放路"),
    ],
    counts: {
      commercial_street: 1, alley: 1, residential_gate: 2, residential_building: 2,
      residence_interior: 1, residential_corner: 1, convenience_store: 3, restaurant: 2,
      cafe: 1, milk_tea: 1, supermarket: 1, park: 1, plaza: 1, bus_stop: 2, bank: 1,
      hotel: 1, office: 1, primary_school: 1, middle_school: 1, hospital: 2, library: 1,
      internet_cafe: 1, billiards: 1, bar: 1, school_gate: 1, vocational_school: 1,
    },
    explicit: [
      ex("station_south_plaza", "火车站南广场", "plaza", "station"),
      ex("station_coach_terminal", "站前客运站", "bus_stop", "station"),
      ex("oldtown_hospital", "老城人民医院", "hospital", "jianshe"),
      ex("jianshe_market", "建设路菜市场", "supermarket", "caishichang"),
      ex("chengnan_middle_school", "城南中学", "middle_school", "chengnan"),
      ex("fangzhi_park", "纺织厂旧址公园", "park", "fangzhi"),
      ex("xingfuli_clinic", "幸福里社区卫生服务中心", "hospital", "xingfuli", false),
    ],
  },
  {
    id: "university",
    label: "大学城",
    targetNew: 13,
    hoods: [
      hood("gate", "校门", 0.5, 0.84),
      hood("teaching", "教学区", 0.34, 0.34),
      hood("dorm", "宿舍区", 0.2, 0.56),
      hood("library", "图书馆", 0.56, 0.42),
      hood("sports", "体育场", 0.78, 0.62),
      hood("startup", "创业街", 0.74, 0.24),
      hood("lakeside", "湖畔", 0.42, 0.66),
    ],
    stems: [
      stem("wutong", "梧桐"), stem("hupan", "湖畔"), stem("qihang", "启航"),
      stem("zhixing", "知行"), stem("mingde", "明德"), stem("chuangye", "创业"),
      stem("qingchun", "青春"), stem("shuxiang", "书香"), stem("xinghu", "星湖"),
      stem("nanmen", "南门"), stem("beimen", "北门"), stem("dongyuan", "东苑"),
    ],
    counts: {
      university_gate: 1, campus_path: 2, dormitory: 2, canteen: 1, classroom: 2,
      convenience_store: 1, library: 1, park: 1, stadium: 1, cafe: 1,
    },
    explicit: [
      ex("library", "大学城图书馆", "library", "library"),
      ex("gymnasium", "大学城体育馆", "stadium", "sports"),
      ex("second_canteen", "大学城·第二食堂", "canteen", "dorm"),
      ex("dorm_5", "大学城·5号宿舍楼", "dormitory", "dorm"),
      ex("class_b203", "教学楼B203教室", "classroom", "teaching"),
      ex("north_gate", "大学城·北校门", "university_gate", "gate"),
      ex("lakeside_cafe", "湖畔咖啡", "cafe", "lakeside"),
    ],
  },
  {
    id: "downtown",
    label: "市中心",
    targetNew: 100,
    hoods: [
      hood("cbd", "中央商务区", 0.52, 0.42), hood("renmin", "人民广场", 0.42, 0.56),
      hood("finance", "金融街", 0.64, 0.34), hood("culture", "文化中心", 0.3, 0.34),
      hood("pedestrian", "步行街", 0.52, 0.68), hood("civic", "市政新区", 0.72, 0.58),
      hood("chengdong", "城东", 0.84, 0.38), hood("chengxi", "城西", 0.16, 0.58),
      hood("laojie", "老街", 0.28, 0.78), hood("binhe", "滨河", 0.7, 0.82),
    ],
    stems: [
      stem("renmin", "人民"), stem("zhongyang", "中央"), stem("jinrong", "金融"),
      stem("wenhua", "文化"), stem("buxingjie", "步行街"), stem("shizheng", "市政"),
      stem("chengdong", "城东"), stem("chengxi", "城西"), stem("laojie", "老街"),
      stem("binhe", "滨河"), stem("dongfeng", "东风"), stem("xinhua", "新华"),
      stem("jiefang", "解放"), stem("hongqi", "红旗"), stem("nanjing", "南京路"),
      stem("zhongshan", "中山路"), stem("wuyi", "五一"), stem("qingnian", "青年"),
      stem("heping", "和平"), stem("guangming", "光明"), stem("shengli", "胜利"),
      stem("yuejin", "跃进"), stem("chaoyang", "朝阳"), stem("xingfu", "幸福"),
    ],
    counts: {
      commercial_street: 6, alley: 2, residential_gate: 7, residential_building: 7,
      residence_interior: 2, residential_corner: 2, convenience_store: 7, restaurant: 7,
      cafe: 4, milk_tea: 4, supermarket: 3, mall: 3, park: 3, plaza: 3, bus_stop: 6,
      bank: 3, hotel: 3, office_lobby: 5, office: 3, gov: 3, hospital: 2, library: 2,
      stadium: 1, internet_cafe: 2, billiards: 1, bar: 2, primary_school: 2,
      middle_school: 2, high_school: 1, vocational_school: 1, school_gate: 1,
    },
    explicit: [
      ex("renmin_plaza", "人民广场", "plaza", "renmin"),
      ex("city_library", "临江市图书馆", "library", "culture"),
      ex("first_hospital", "市第一人民医院", "hospital", "renmin"),
      ex("central_mall", "中央商场", "mall", "pedestrian"),
      ex("finance_street", "金融街", "commercial_street", "finance"),
      ex("civic_service_center", "市政务服务中心", "gov", "civic"),
      ex("culture_center", "临江文化中心", "library", "culture"),
      ex("chengdong_sports_center", "城东体育中心", "stadium", "chengdong"),
      ex("binhe_park", "滨河公园", "park", "binhe"),
    ],
  },
  {
    id: "binjiang",
    label: "滨江新区",
    targetNew: 90,
    hoods: [
      hood("avenue", "滨江大道", 0.5, 0.62), hood("tech", "科技园", 0.68, 0.34),
      hood("jiangwan", "江湾", 0.3, 0.72), hood("wetland", "湿地公园", 0.16, 0.42),
      hood("port", "商务港", 0.82, 0.58), hood("eco", "生态城", 0.36, 0.3),
      hood("lingang", "临港", 0.84, 0.82), hood("yunhu", "云湖", 0.58, 0.82),
      hood("fenghuang", "凤凰城", 0.24, 0.16),
    ],
    stems: [
      stem("binjiang", "滨江"), stem("jiangwan", "江湾"), stem("yunhu", "云湖"),
      stem("fenghuang", "凤凰"), stem("keji", "科技"), stem("shengtai", "生态"),
      stem("lingang", "临港"), stem("wangjiang", "望江"), stem("tinglan", "听澜"),
      stem("lanjiang", "澜江"), stem("qihang", "启航"), stem("weilai", "未来"),
      stem("xinghe", "星河"), stem("yuehu", "月湖"), stem("chunjiang", "春江"),
      stem("haibin", "海滨"), stem("donggang", "东港"), stem("xigang", "西港"),
      stem("lvyin", "绿茵"), stem("qingfeng", "清风"), stem("baihe", "白鹭"),
      stem("jiangnan", "江南"), stem("shuian", "水岸"), stem("linjiang", "临江"),
    ],
    counts: {
      commercial_street: 4, alley: 1, residential_gate: 6, residential_building: 6,
      residence_interior: 2, residential_corner: 2, convenience_store: 6, restaurant: 6,
      cafe: 4, milk_tea: 3, supermarket: 3, mall: 2, park: 5, plaza: 3, bus_stop: 5,
      bank: 2, hotel: 3, office_lobby: 5, office: 4, gov: 2, hospital: 2, library: 2,
      stadium: 1, internet_cafe: 1, billiards: 1, bar: 2, primary_school: 2,
      middle_school: 1, high_school: 1, vocational_school: 1, school_gate: 1, rural: 1,
    },
    explicit: [
      ex("wetland_park", "滨江湿地公园", "park", "wetland"),
      ex("jiangwan_plaza", "江湾广场", "plaza", "jiangwan"),
      ex("tech_park", "滨江科技园", "office", "tech"),
      ex("yunhu_mall", "云湖购物中心", "mall", "yunhu"),
      ex("binjiang_hospital", "滨江医院", "hospital", "avenue"),
      ex("eco_library", "生态城图书馆", "library", "eco"),
      ex("avenue", "滨江大道", "commercial_street", "avenue"),
    ],
  },
  {
    id: "anping",
    label: "安平县城",
    targetNew: 70,
    hoods: [
      hood("center", "县城中心", 0.5, 0.5), hood("laojie", "安平老街", 0.34, 0.62),
      hood("chengdong", "城东新区", 0.74, 0.42), hood("chengnan", "城南", 0.52, 0.8),
      hood("industry", "工业集中区", 0.82, 0.72), hood("education", "教育园区", 0.28, 0.3),
      hood("chengbei", "城北", 0.5, 0.18), hood("riverside", "河畔", 0.16, 0.78),
    ],
    stems: [
      stem("anping", "安平"), stem("laojie", "老街"), stem("chengdong", "城东"),
      stem("chengnan", "城南"), stem("chengbei", "城北"), stem("jiaoyu", "教育"),
      stem("gongye", "工业"), stem("hepan", "河畔"), stem("renmin", "人民"),
      stem("jiefang", "解放"), stem("dongfeng", "东风"), stem("xinhua", "新华"),
      stem("wenming", "文明"), stem("heping", "和平"), stem("xingfu", "幸福"),
      stem("chaoyang", "朝阳"), stem("nanshan", "南山"), stem("beishan", "北山"),
      stem("qingxi", "清溪"), stem("wutong", "梧桐"),
    ],
    counts: {
      commercial_street: 4, alley: 2, residential_gate: 4, residential_building: 4,
      residence_interior: 2, residential_corner: 2, convenience_store: 4, restaurant: 4,
      cafe: 2, milk_tea: 2, supermarket: 3, mall: 1, park: 3, plaza: 2, bus_stop: 3,
      bank: 2, hotel: 2, office_lobby: 1, office: 2, gov: 2, hospital: 2, library: 1,
      stadium: 1, internet_cafe: 2, billiards: 1, bar: 1, primary_school: 2,
      middle_school: 2, high_school: 1, vocational_school: 1, school_gate: 2,
      rural: 1, factory: 1, logistics: 1,
    },
    explicit: [
      ex("county_hospital", "安平县人民医院", "hospital", "center"),
      ex("civic_service_center", "安平县政务服务中心", "gov", "center"),
      ex("old_street", "安平老街", "commercial_street", "laojie"),
      ex("county_library", "安平县图书馆", "library", "education"),
      ex("anping_high_school", "安平中学", "high_school", "education"),
      ex("east_coach_station", "城东客运站", "bus_stop", "chengdong"),
      ex("riverside_park", "清溪河畔公园", "park", "riverside"),
    ],
  },
  {
    id: "linjiangtown",
    label: "临江镇",
    targetNew: 65,
    hoods: [
      hood("center", "镇中心", 0.48, 0.5), hood("laojie", "老街", 0.32, 0.62),
      hood("industry", "工业园", 0.78, 0.34), hood("logistics", "物流园", 0.84, 0.68),
      hood("hedong", "河东", 0.66, 0.82), hood("suburb", "城郊", 0.18, 0.3),
      hood("market", "集市", 0.36, 0.82), hood("school", "学校片区", 0.28, 0.18),
    ],
    stems: [
      stem("linjiang", "临江"), stem("laojie", "老街"), stem("hedong", "河东"),
      stem("jishi", "集市"), stem("gongye", "工业"), stem("wuliu", "物流"),
      stem("zhenxin", "镇心"), stem("qiaotou", "桥头"), stem("dongjie", "东街"),
      stem("xijie", "西街"), stem("nanjie", "南街"), stem("beijie", "北街"),
      stem("xingfu", "幸福"), stem("heping", "和平"), stem("fengshou", "丰收"),
      stem("jiangbin", "江滨"), stem("shuangqiao", "双桥"), stem("hongxing", "红星"),
    ],
    counts: {
      commercial_street: 3, alley: 2, residential_gate: 4, residential_building: 3,
      residence_interior: 2, residential_corner: 2, convenience_store: 3, restaurant: 4,
      cafe: 1, milk_tea: 2, supermarket: 2, mall: 1, park: 2, plaza: 2, bus_stop: 4,
      bank: 1, hotel: 1, office: 1, gov: 2, hospital: 1, library: 1, internet_cafe: 2,
      billiards: 1, bar: 1, primary_school: 2, middle_school: 1, high_school: 1,
      vocational_school: 1, school_gate: 1, rural: 3, factory: 4, logistics: 3,
      village_gate: 1,
    },
    explicit: [
      ex("town_government", "临江镇政府", "gov", "center"),
      ex("central_primary_school", "临江镇中心小学", "primary_school", "school"),
      ex("town_clinic", "临江镇卫生院", "hospital", "center"),
      ex("logistics_park", "临江物流园", "logistics", "logistics"),
      ex("market", "临江镇集市", "commercial_street", "market"),
      ex("hedong_plaza", "河东广场", "plaza", "hedong"),
      ex("old_street", "临江镇老街", "commercial_street", "laojie"),
    ],
  },
  {
    id: "liuxi",
    label: "柳溪村",
    targetNew: 55,
    hoods: [
      hood("gate", "村口", 0.5, 0.84), hood("river", "柳溪河畔", 0.3, 0.62),
      hood("committee", "村委会", 0.5, 0.52), hood("locust", "老槐树", 0.38, 0.4),
      hood("tea", "茶园", 0.72, 0.24), hood("orchard", "果园", 0.82, 0.52),
      hood("field", "田野", 0.2, 0.24), hood("east", "东村", 0.76, 0.76),
      hood("west", "西村", 0.18, 0.78),
    ],
    stems: [
      stem("liuxi", "柳溪"), stem("hecun", "河村"), stem("dongcun", "东村"),
      stem("xicun", "西村"), stem("chayuan", "茶园"), stem("guoyuan", "果园"),
      stem("laohuaishu", "老槐树"), stem("qiaotou", "桥头"), stem("tianye", "田野"),
      stem("zhulin", "竹林"), stem("hetang", "荷塘"), stem("caidi", "菜地"),
      stem("shanpo", "山坡"), stem("linbian", "林边"), stem("shuiwei", "水尾"),
      stem("fengshou", "丰收"), stem("xingfu", "幸福"), stem("pingan", "平安"),
    ],
    counts: {
      commercial_street: 1, alley: 2, residential_gate: 2, residential_building: 5,
      residence_interior: 3, residential_corner: 2, convenience_store: 4, restaurant: 3,
      cafe: 1, milk_tea: 1, supermarket: 1, park: 2, plaza: 2, bus_stop: 3, bank: 1,
      gov: 1, hospital: 1, library: 1, internet_cafe: 1, primary_school: 1,
      middle_school: 1, school_gate: 1, rural: 9, village_gate: 2, factory: 1,
      logistics: 1, dormitory: 1, office: 1,
    },
    explicit: [
      ex("village_committee", "柳溪村村委会", "gov", "committee"),
      ex("riverside", "柳溪河畔", "rural", "river"),
      ex("locust_plaza", "老槐树广场", "plaza", "locust"),
      ex("tea_garden", "柳溪茶园", "rural", "tea"),
      ex("orchard_coop", "柳溪果园合作社", "rural", "orchard"),
      ex("village_clinic", "柳溪村卫生室", "hospital", "committee"),
      ex("primary_school", "柳溪小学", "primary_school", "committee"),
      ex("village_gate", "柳溪村村口牌坊", "village_gate", "gate"),
    ],
  },
];

const LEGACY_POINTS: Record<string, Array<[number, number]>> = {
  oldtown: [[0.5, 0.5], [0.64, 0.58], [0.24, 0.64], [0.18, 0.42], [0.14, 0.3], [0.32, 0.34], [0.34, 0.7]],
  university: [[0.5, 0.86], [0.5, 0.72], [0.22, 0.5], [0.72, 0.56], [0.3, 0.32], [0.76, 0.32], [0.56, 0.16]],
};

const COMPOUNDS: Stem[] = [
  stem("anju", "安居苑"), stem("heping", "和平小区"), stem("yangguang", "阳光花园"),
  stem("jinxiu", "锦绣家园"), stem("guihua", "桂花苑"), stem("wutongli", "梧桐里"),
  stem("linjiang_huayuan", "临江花园"), stem("xingfuli2", "幸福家园"), stem("kangju", "康居苑"),
  stem("yijing", "怡景花园"), stem("lanwan", "澜湾小区"), stem("yunqi", "云栖里"),
  stem("fenglin", "枫林苑"), stem("bailu", "白鹭洲"), stem("jiangpan", "江畔人家"),
  stem("shuxiang", "书香苑"), stem("mingzhu", "明珠花园"), stem("jincheng", "锦城小区"),
  stem("huijing", "汇景苑"), stem("lanqiao", "蓝桥小区"), stem("qinghe", "清河苑"),
  stem("wanjiang", "望江苑"), stem("chunhui", "春晖小区"), stem("qiuyue", "秋月里"),
  stem("dongyuan", "东苑小区"), stem("xiyuan", "西苑小区"), stem("nanyuan", "南苑小区"),
  stem("beiyuan", "北苑小区"), stem("liuxi_xincun", "柳溪新村"), stem("fengshou_xincun", "丰收新村"),
  stem("pingan_xincun", "平安新村"), stem("jiangbin_xincun", "江滨新村"),
];

const BRANDS = ["邻里家", "晨光", "好日子", "万家乐", "安心", "悦邻", "清风", "拾光", "小满", "青禾", "山茶", "云朵"];
const RESTAURANT_KINDS = ["面馆", "小炒", "家常菜馆", "饺子馆", "米粉店", "快餐店", "烧烤店", "火锅店", "粥铺", "包子铺"];
const RESTAURANT_PREFIX = ["老街", "阿婆", "川香", "湘味", "江南", "临江", "桥头", "巷口", "桂花", "青禾", "小满", "丰收"];
const RURAL_KINDS: Array<[string, string]> = [
  ["tea", "茶园"], ["orchard", "果园"], ["paddy", "稻田"], ["lotus", "荷塘"],
  ["bamboo", "竹林"], ["vegetable", "菜园"], ["coop", "养殖合作社"], ["farmstay", "农家乐"],
  ["riverbank", "河滩"], ["greenhouse", "蔬菜大棚"], ["fishpond", "鱼塘"], ["hill", "山坡果林"],
];

function hash32(input: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}
function rng(seed: string): () => number {
  let state = hash32(seed) || 0x9e3779b9;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), state | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function shuffle<T>(items: T[], rand: () => number): T[] {
  const out = items.slice();
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}
const pick = <T,>(items: readonly T[], rand: () => number): T => items[Math.floor(rand() * items.length)]!;
const round3 = (n: number): number => Math.round(n * 1000) / 1000;

function nameFor(
  district: DistrictGen,
  type: string,
  stemItem: Stem,
  rand: () => number,
  occurrence: number,
): { slug: string; name: string } {
  const s = stemItem.name;
  const ss = stemItem.slug;
  const brand = pick(BRANDS, rand);
  switch (type) {
    case "commercial_street": return { slug: `${ss}_street`, name: pick([`${s}商业街`, `${s}步行街`, `${s}美食街`, `${s}夜市`], rand) };
    case "alley": return { slug: `${ss}_alley`, name: pick([`${s}巷`, `${s}胡同`, `${s}后巷`, `${s}里巷`], rand) };
    case "residential_gate": { const c = pick(COMPOUNDS, rand); return { slug: `${c.slug}_gate`, name: `${c.name}门口` }; }
    case "residential_building": { const c = pick(COMPOUNDS, rand); const n = 1 + Math.floor(rand() * 18); return { slug: `${c.slug}_b${n}`, name: `${c.name}${n}栋楼下` }; }
    case "residence_interior": { const c = pick(COMPOUNDS, rand); const b = 1 + Math.floor(rand() * 12); const room = 101 + Math.floor(rand() * 5) * 100 + Math.floor(rand() * 4); return { slug: `${c.slug}_b${b}_${room}`, name: `${c.name}${b}栋${room}室` }; }
    case "residential_corner": { const c = pick(COMPOUNDS, rand); return { slug: `${c.slug}_corner`, name: pick([`${c.name}垃圾投放点`, `${c.name}中心花园`, `${c.name}健身角`], rand) }; }
    case "convenience_store": return { slug: `${ss}_convenience`, name: pick([`${brand}便利店·${s}店`, `${s}${brand}便利店`, `${s}邻里便利店`], rand) };
    case "restaurant": return { slug: `${ss}_restaurant`, name: `${pick(RESTAURANT_PREFIX, rand)}${pick(RESTAURANT_KINDS, rand)}` };
    case "cafe": return { slug: `${ss}_cafe`, name: pick([`${brand}咖啡·${s}店`, `${s}咖啡馆`, `山茶咖啡·${s}店`], rand) };
    case "milk_tea": return { slug: `${ss}_milk_tea`, name: pick([`${brand}奶茶·${s}店`, `${s}茶饮店`, `青禾奶茶·${s}店`], rand) };
    case "supermarket": return { slug: `${ss}_supermarket`, name: pick([`${s}生活超市`, `${brand}生鲜超市·${s}店`, `${s}农贸市场`, `${s}便民市场`], rand) };
    case "mall": return { slug: `${ss}_mall`, name: pick([`${s}购物中心`, `${s}百货商场`, `${brand}广场·${s}`], rand) };
    case "park": return { slug: `${ss}_park`, name: pick([`${s}公园`, `${s}绿地`, `${s}滨水公园`, `${s}口袋公园`], rand) };
    case "plaza": return { slug: `${ss}_plaza`, name: pick([`${s}广场`, `${s}市民广场`, `${s}文化广场`], rand) };
    case "bus_stop": return { slug: `${ss}_bus_stop`, name: pick([`${s}公交站`, `${s}站台`, `${s}客运站`], rand) };
    case "bank": return { slug: `${ss}_bank`, name: pick([`临江银行${s}支行`, `农村商业银行${s}支行`, `邮储银行${s}营业所`], rand) };
    case "hotel": return { slug: `${ss}_hotel`, name: pick([`${s}酒店`, `${s}宾馆`, `${brand}民宿·${s}`], rand) };
    case "office_lobby": return { slug: `${ss}_tower`, name: pick([`${s}大厦大堂`, `${s}中心写字楼`, `${s}商务大厦`], rand) };
    case "office": return { slug: `${ss}_office`, name: pick([`${s}创业园`, `${s}产业园办公楼`, `${s}企业服务中心`], rand) };
    case "gov": return { slug: `${ss}_gov`, name: pick([`${s}街道办事处`, `${s}政务服务中心`, `${s}派出所`, `${s}社区服务中心`], rand) };
    case "hospital": return { slug: `${ss}_hospital`, name: pick([`${s}社区卫生服务中心`, `${s}医院`, `${s}中医院`, `${s}诊所`], rand) };
    case "library": return { slug: `${ss}_library`, name: pick([`${s}图书馆分馆`, `${s}城市书房`, `${s}文化站`], rand) };
    case "stadium": return { slug: `${ss}_stadium`, name: pick([`${s}体育馆`, `${s}运动场`, `${s}全民健身中心`], rand) };
    case "internet_cafe": return { slug: `${ss}_internet_cafe`, name: pick([`${brand}电竞馆·${s}店`, `${s}网咖`, `星河网吧·${s}店`], rand) };
    case "billiards": return { slug: `${ss}_billiards`, name: pick([`${s}台球俱乐部`, `${brand}台球厅·${s}店`], rand) };
    case "bar": return { slug: `${ss}_bar`, name: pick([`${brand}小酒馆·${s}店`, `${s}清吧`, `月湖酒馆·${s}店`], rand) };
    case "primary_school": return { slug: `${ss}_primary_school`, name: pick([`${s}小学`, `${district.label.replace(/·.*/, "")}${s}实验小学`], rand) };
    case "middle_school": return { slug: `${ss}_middle_school`, name: pick([`${s}初级中学`, `${s}实验中学`], rand) };
    case "high_school": return { slug: `${ss}_high_school`, name: pick([`${s}高级中学`, `${s}实验高中`], rand) };
    case "vocational_school": return { slug: `${ss}_vocational_school`, name: pick([`${s}职业技术学校`, `${s}技工学校`], rand) };
    case "school_gate": return { slug: `${ss}_school_gate`, name: pick([`${s}学校校门`, `${s}实验学校门口`], rand) };
    case "university_gate": return { slug: `${ss}_university_gate`, name: `大学城·${s}校门` };
    case "campus_path": return { slug: `${ss}_campus_path`, name: pick([`大学城·${s}道`, `大学城·${s}小径`, `大学城·${s}林荫路`], rand) };
    case "dormitory": return district.id === "university"
      ? { slug: `${ss}_dormitory`, name: `大学城·${s}宿舍楼` }
      : { slug: `${ss}_dormitory`, name: pick([`${s}工人宿舍`, `${s}人才公寓`, `${s}职工宿舍`], rand) };
    case "canteen": return { slug: `${ss}_canteen`, name: pick([`大学城·${s}食堂`, `${s}职工食堂`], rand) };
    case "classroom": return { slug: `${ss}_classroom_${occurrence + 1}`, name: pick([`教学楼${String.fromCharCode(66 + occurrence)}${201 + occurrence * 101}教室`, `${s}实训教室`], rand) };
    case "factory": return { slug: `${ss}_factory`, name: pick([`${s}食品厂`, `${s}纺织厂`, `${s}电子厂`, `${s}机械厂`, `${s}包装厂`], rand) };
    case "logistics": return { slug: `${ss}_logistics`, name: pick([`${s}物流园`, `${s}仓储中心`, `${s}快递分拨中心`, `${s}货运站`], rand) };
    case "rural": { const [kindSlug, kindName] = pick(RURAL_KINDS, rand); return { slug: `${ss}_${kindSlug}`, name: `${s}${kindName}` }; }
    case "village_gate": return { slug: `${ss}_village_gate`, name: pick([`${s}村口`, `${s}村口牌坊`, `${s}进村桥头`], rand) };
    default: return { slug: `${ss}_${type}`, name: `${s}${type}` };
  }
}

const MAJOR_TYPES = new Set([
  "commercial_street", "mall", "hospital", "gov", "library", "stadium", "plaza", "park",
  "university_gate", "village_gate", "school_gate", "high_school", "middle_school",
  "primary_school", "hotel", "office_lobby", "bank", "bus_stop",
]);

function generateDistrict(district: DistrictGen, usedNames: Set<string>): Tuple[] {
  const rand = rng(`wave6:${district.id}:v1`);
  const total = Object.values(district.counts).reduce((a, b) => a + b, 0);
  if (total !== district.targetNew) {
    throw new Error(`${district.id} type counts ${total} !== targetNew ${district.targetNew}`);
  }
  const remaining = { ...district.counts };
  for (const item of district.explicit) {
    if (!remaining[item.type]) throw new Error(`${district.id} explicit ${item.slug} exceeds count for ${item.type}`);
    remaining[item.type] -= 1;
  }
  const typeList: string[] = [];
  for (const [type, count] of Object.entries(remaining)) {
    for (let i = 0; i < count; i += 1) typeList.push(type);
  }
  const shuffledTypes = shuffle(typeList, rand);
  const hoods = shuffle(district.hoods, rand);
  const occurrence = new Map<string, number>();
  for (const item of district.explicit) occurrence.set(item.type, (occurrence.get(item.type) ?? 0) + 1);

  interface Draft { slug: string; name: string; type: string; hood: Hood; major: boolean }
  const drafts: Draft[] = district.explicit.map((item) => ({
    slug: item.slug,
    name: item.name,
    type: item.type,
    hood: district.hoods.find((h) => h.slug === item.hood)!,
    major: item.major ?? false,
  }));
  shuffledTypes.forEach((type, i) => {
    const occ = occurrence.get(type) ?? 0;
    occurrence.set(type, occ + 1);
    const stemItem = district.stems[Math.floor(rand() * district.stems.length)]!;
    const named = nameFor(district, type, stemItem, rand, occ);
    const majorCap = district.targetNew >= 80 ? 2 : 1;
    drafts.push({
      ...named,
      type,
      hood: hoods[i % hoods.length]!,
      major: MAJOR_TYPES.has(type) && occ < majorCap,
    });
  });

  // 每个街区至少一个主要热点，保证默认地图筛选下全片区可达。
  for (const hoodItem of district.hoods) {
    if (!drafts.some((d) => d.hood.slug === hoodItem.slug && d.major)) {
      const first = drafts.find((d) => d.hood.slug === hoodItem.slug && d.type !== "residence_interior");
      if (first) first.major = true;
    }
  }

  const usedIds = new Set<string>();
  const points: Array<[number, number]> = [...(LEGACY_POINTS[district.id] ?? [])];
  const minDist = district.targetNew >= 80 ? 0.042 : district.targetNew >= 50 ? 0.05 : 0.058;
  const hoodIndex = new Map<string, number>();
  const out: Tuple[] = [];

  for (const draft of drafts) {
    let slug = draft.slug;
    let name = draft.name;
    let suffix = 2;
    while (usedIds.has(`scene_${district.id}_${slug}`)) {
      slug = `${draft.slug}_${suffix}`;
      suffix += 1;
    }
    suffix = 2;
    while (usedNames.has(name)) {
      name = draft.type.includes("store") || draft.type === "restaurant" || draft.type === "cafe" || draft.type === "milk_tea"
        ? `${draft.name}（${suffix}店）`
        : `${draft.name}·${draft.hood.name}`;
      if (usedNames.has(name)) name = `${name}${suffix}`;
      suffix += 1;
    }
    const sceneId = `scene_${district.id}_${slug}`;
    usedIds.add(sceneId);
    usedNames.add(name);

    let best: [number, number] = [draft.hood.x, draft.hood.y];
    let bestScore = -1;
    for (let attempt = 0; attempt < 160; attempt += 1) {
      const radius = attempt < 80 ? 0.105 : 0.16;
      const angle = rand() * Math.PI * 2;
      const dist = Math.sqrt(rand()) * radius;
      const x = Math.min(0.96, Math.max(0.04, draft.hood.x + Math.cos(angle) * dist));
      const y = Math.min(0.96, Math.max(0.04, draft.hood.y + Math.sin(angle) * dist * 0.82));
      let nearest = 10;
      for (const [px, py] of points) nearest = Math.min(nearest, Math.hypot(px - x, py - y));
      const score = nearest - Math.hypot(x - draft.hood.x, y - draft.hood.y) * 0.18;
      if (score > bestScore) {
        bestScore = score;
        best = [x, y];
      }
      if (nearest >= minDist && attempt >= 24) break;
    }
    points.push(best);
    const idx = hoodIndex.get(draft.hood.slug) ?? 0;
    hoodIndex.set(draft.hood.slug, idx + 1);
    const areaId = `${district.id}_${draft.hood.slug}_${idx % 2 === 0 ? "a" : "b"}`;
    out.push([
      sceneId,
      name,
      district.id,
      draft.type,
      round3(best[0]),
      round3(best[1]),
      draft.major ? 1 : 0,
      areaId,
    ]);
  }
  return out;
}

const usedNames = new Set<string>();
const tuples = DISTRICTS.flatMap((district) => generateDistrict(district, usedNames));
const counts = new Map<string, number>();
for (const tuple of tuples) counts.set(tuple[2], (counts.get(tuple[2]) ?? 0) + 1);
const ids = new Set(tuples.map((t) => t[0]));
if (ids.size !== tuples.length) throw new Error("duplicate generated scene id");
if (tuples.length !== 426) throw new Error(`generated ${tuples.length}, expected 426 new scenes (440 total with legacy 14)`);

const here = dirname(fileURLToPath(import.meta.url));
const outputPath = join(here, "../src/content/world-expand.generated.ts");
const body = `/**
 * Wave 6 世界扩容静态配置（生成文件，勿手改）。
 * 生成器：server/scripts/generate-world-expand.ts
 * 复现：bun server/scripts/generate-world-expand.ts
 * 新增 ${tuples.length} 个场景；加现有 14 个场景共 440 个。
 * 各片区新增：${[...counts.entries()].map(([id, n]) => `${id}=${n}`).join(" / ")}。
 * 元组：[sceneId, name, districtId, type, x, y, major(0|1), areaId]
 */
export type ExpandedSceneTuple = readonly [
  sceneId: string,
  name: string,
  districtId: string,
  type: string,
  x: number,
  y: number,
  major: 0 | 1,
  areaId: string,
];

export const EXPANDED_SCENES: readonly ExpandedSceneTuple[] = [
${tuples.map((tuple) => `  ${JSON.stringify(tuple)},`).join("\n")}
] as const;
`;
writeFileSync(outputPath, body);
console.log(`wrote ${outputPath}: ${tuples.length} scenes`, Object.fromEntries(counts));
