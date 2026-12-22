/**
 * Wave 39 身份交互配置表：标题关键词 → 身份分类 → 专属交互；
 * 352 职业按 36 技能树映射分类（SKILL_CATEGORY 全覆盖）。
 * 通用交互（聊天/打听/送礼/冲突）由 actions 统一拼装，不在此表。
 */
export type InteractionKind =
  | "register" // 登记放行（发通行证）
  | "shop" // 购物（格子购买界面）
  | "order" // 点餐（格子购买界面·食物）
  | "heal" // 看病治疗
  | "consult" // 请教/咨询（知识或属性经验）
  | "info"; // 打听专属消息

export interface InteractionDef {
  id: string;
  label: string;
  kind: InteractionKind;
  desc: string;
}

export interface IdentityCategory {
  id: string;
  label: string;
  /** 标题包含任一关键词即命中（按表顺序优先） */
  titleKeys: string[];
  actions: InteractionDef[];
}

const act = (id: string, label: string, kind: InteractionKind, desc: string): InteractionDef => ({ id, label, kind, desc });

export const IDENTITY_CATEGORIES: IdentityCategory[] = [
  {
    id: "guard", label: "保安/门卫",
    titleKeys: ["保安", "门卫"],
    actions: [
      act("register", "登记放行", "register", "登记来意，领取当日通行证"),
      act("ask_way", "问路打听", "info", "打听周边地点与规矩"),
    ],
  },
  {
    id: "dorm_super", label: "宿管",
    titleKeys: ["宿管"],
    actions: [
      act("register", "登记确认", "register", "与宿管确认，领取校园通行证"),
      act("dorm_info", "打听宿舍", "info", "打听宿舍与住宿消息"),
    ],
  },
  {
    id: "medical", label: "医护/药师",
    titleKeys: ["医生", "护士", "药师", "导诊", "护工", "康复", "牙科", "心理咨询"],
    actions: [
      act("heal", "看病治疗", "heal", "花钱治疗伤势、恢复健康"),
      act("health_consult", "健康咨询", "consult", "问问保养身体的法子"),
    ],
  },
  {
    id: "teacher", label: "教师",
    titleKeys: ["教师", "老师", "讲师", "教授", "教研"],
    actions: [
      act("ask_study", "请教问题", "consult", "请教知识，智力经验增加"),
      act("school_info", "打听学校", "info", "打听学校与招生消息"),
    ],
  },
  {
    id: "student", label: "学生",
    titleKeys: ["学生", "研究生", "小学生", "初中生", "高中生", "中专生", "大学生"],
    actions: [act("school_chat", "聊聊学校", "info", "打听学校里的事")],
  },
  {
    id: "gov", label: "政务",
    titleKeys: ["公务员", "工作人员", "村委会", "街道", "社区工作", "网格员", "执法"],
    actions: [
      act("gov_consult", "咨询办事", "consult", "咨询政策、补贴与办事流程"),
      act("gov_info", "打听政策", "info", "打听最新政策消息"),
    ],
  },
  {
    id: "banker", label: "银行/金融",
    titleKeys: ["银行", "理财", "保险", "证券", "信贷"],
    actions: [
      act("bank_consult", "咨询业务", "consult", "咨询贷款与理财"),
      act("bank_info", "打听行情", "info", "打听金融消息"),
    ],
  },
  {
    id: "librarian", label: "图书管理员",
    titleKeys: ["图书管理员", "图书馆"],
    actions: [
      act("borrow", "借阅推荐", "consult", "请他推荐书，智力经验增加"),
      act("book_info", "打听新书", "info", "打听新书与活动"),
    ],
  },
  {
    id: "property", label: "物业/前台",
    titleKeys: ["物业", "前台", "管家"],
    actions: [
      act("register", "登记访客", "register", "登记访客，领取当日通行证"),
      act("property_consult", "物业咨询", "consult", "咨询租房、缴费与维修"),
    ],
  },
  {
    id: "cook", label: "餐饮",
    titleKeys: ["厨师", "服务员", "咖啡师", "调酒师", "食堂", "摊主", "奶茶"],
    actions: [
      act("order", "点餐", "order", "看看菜单，点些吃的喝的"),
      act("food_info", "打听招牌", "info", "打听招牌菜与优惠"),
    ],
  },
  {
    id: "clerk", label: "店员/商户",
    titleKeys: ["店员", "导购", "收银", "店主", "销售", "网管", "商户", "老板"],
    actions: [
      act("shop", "购物", "shop", "看看货架，挑东西买"),
      act("shop_info", "打听优惠", "info", "打听折扣与新品"),
    ],
  },
  {
    id: "cleaner", label: "保洁/家政",
    titleKeys: ["保洁", "家政", "保姆", "护理员", "月嫂", "收纳"],
    actions: [act("local_info", "打听楼栋消息", "info", "打听小区楼栋里的事")],
  },
  {
    id: "farmer", label: "农户",
    titleKeys: ["农户", "菜摊", "种植", "养殖", "渔民", "农场"],
    actions: [
      act("order", "买菜", "order", "买些新鲜菜蔬"),
      act("farm_info", "打听收成", "info", "打听时令与价格"),
    ],
  },
  {
    id: "worker", label: "工厂/物流职工",
    titleKeys: ["工厂职工", "物流", "工人", "仓库", "叉车", "分拣"],
    actions: [act("job_info", "打听招工", "info", "打听招工与待遇")],
  },
  {
    id: "rider", label: "骑手/配送",
    titleKeys: ["骑手", "快递员", "配送"],
    actions: [act("area_info", "打听周边商家", "info", "打听哪家好吃好逛")],
  },
  {
    id: "coach", label: "教练/场馆",
    titleKeys: ["教练", "场馆", "体育"],
    actions: [
      act("train_consult", "咨询锻炼", "consult", "问问锻炼方法，体质经验增加"),
      act("venue_info", "打听场馆", "info", "打听开放与活动"),
    ],
  },
  {
    id: "office", label: "上班族/专业人士",
    titleKeys: ["上班族", "公司职员", "职工", "自由职业", "程序员", "工程师", "设计师", "会计", "律师", "经理", "主管", "运营", "分析师", "编辑", "记者", "主播"],
    actions: [act("industry_info", "打听行业消息", "info", "打听行业与职场消息")],
  },
  {
    id: "resident", label: "居民",
    titleKeys: ["住户", "租客", "主妇", "退休", "居民", "老人"],
    actions: [act("neighbor_info", "打听邻里消息", "info", "打听邻里与小区的事")],
  },
];

/** 36 技能树 → 身份分类（352 职业全覆盖） */
export const SKILL_CATEGORY: Record<string, string> = {
  accounting: "office",
  agriculture: "farmer",
  ai: "office",
  beauty: "clerk",
  construction: "worker",
  cooking: "cook",
  crafts: "clerk",
  customer_service: "office",
  data: "office",
  design: "office",
  ecommerce: "office",
  education: "teacher",
  events: "office",
  finance: "banker",
  fitness: "coach",
  government: "gov",
  green_energy: "worker",
  hospitality: "cook",
  housekeeping: "cleaner",
  hr_admin: "office",
  legal: "office",
  logistics: "worker",
  management: "office",
  manufacturing: "worker",
  media: "office",
  medical: "medical",
  pet: "clerk",
  physical: "worker",
  programming: "office",
  repair: "clerk",
  research: "office",
  retail: "clerk",
  sales: "clerk",
  security: "guard",
  tourism: "clerk",
  transport: "rider",
};

export function categoryOfTitle(title: string): IdentityCategory | null {
  for (const cat of IDENTITY_CATEGORIES) {
    if (cat.titleKeys.some((k) => title.includes(k))) return cat;
  }
  return null;
}

export function categoryOfSkill(skill: string): IdentityCategory | null {
  const id = SKILL_CATEGORY[skill];
  return IDENTITY_CATEGORIES.find((c) => c.id === id) ?? null;
}
