/**
 * Wave 39 门禁配置表：50 种地点类型全覆盖（见方案_全地点身份交互门禁.md）。
 * kind: open 开放 / hours 营业时段 / weekday 工作日时段 / age 年龄 /
 *       pass 登记通行证（当日有效）/ private 私人住宅。
 * 通行证范围 scope：compound 小区 / campus 校园 / office 办公楼 / factory 厂区 / logistics 物流园，
 * 按片区发放（同片区同类当日通用，简化口径）；本人住处场景与当前所在场景永远可达。
 */
export type AccessKind = "open" | "hours" | "weekday" | "age" | "pass" | "private";
export type PassScope = "compound" | "campus" | "office" | "factory" | "logistics";

export interface AccessRule {
  label: string;
  kind: AccessKind;
  /** hours/weekday: [开, 关] 分钟；关<=开 表示跨夜 */
  hours?: [number, number];
  minAge?: number;
  scope?: PassScope;
  /** 门禁点：与保安/门卫/前台登记可发此范围通行证 */
  gateScope?: PassScope;
  hint: string;
}

const h = (hour: number, min = 0) => hour * 60 + min;

export const ACCESS_RULES: Record<string, AccessRule> = {
  household_door: { label: "住户门牌", kind: "private", hint: "私人住宅，非本人住处不能进入。可以敲门找住户。" },
  compound_shop: { label: "小区底商", kind: "hours", hours: [h(8), h(22)], hint: "底商营业时间 08:00–22:00。" },
  residential_building: { label: "居民楼", kind: "pass", scope: "compound", hint: "进小区需登记：先到小区门口找保安登记，或本人住该小区。" },
  express_locker: { label: "快递柜", kind: "open", hint: "" },
  residential_corner: { label: "小区角落", kind: "pass", scope: "compound", hint: "进小区需登记：先到小区门口找保安登记，或本人住该小区。" },
  restaurant: { label: "餐厅", kind: "hours", hours: [h(10), h(22)], hint: "餐厅营业时间 10:00–22:00。" },
  supermarket: { label: "超市", kind: "hours", hours: [h(8), h(22)], hint: "超市营业时间 08:00–22:00。" },
  convenience_store: { label: "便利店", kind: "open", hint: "" },
  park: { label: "公园", kind: "open", hint: "" },
  parking_lot: { label: "停车场", kind: "open", hint: "" },
  pharmacy: { label: "药店", kind: "hours", hours: [h(8), h(22)], hint: "药店营业时间 08:00–22:00。" },
  residential_gate: { label: "小区门口", kind: "open", gateScope: "compound", hint: "" },
  property_center: { label: "物业中心", kind: "pass", scope: "compound", hint: "进小区需登记：先到小区门口找保安登记，或本人住该小区。" },
  canteen: { label: "食堂", kind: "hours", hours: [h(6, 30), h(20)], hint: "食堂供餐时间 06:30–20:00。" },
  office: { label: "办公室", kind: "pass", scope: "office", hint: "办公区需访客登记：先到写字楼大堂找保安/前台登记。" },
  milk_tea: { label: "奶茶店", kind: "hours", hours: [h(10), h(22)], hint: "奶茶店营业时间 10:00–22:00。" },
  stadium: { label: "体育场馆", kind: "hours", hours: [h(9), h(21, 30)], hint: "场馆开放时间 09:00–21:30。" },
  classroom: { label: "教室", kind: "pass", scope: "campus", hint: "进校园需登记：先到校门找门卫登记。" },
  plaza: { label: "广场", kind: "open", hint: "" },
  library: { label: "图书馆", kind: "hours", hours: [h(8, 30), h(21)], hint: "图书馆开放时间 08:30–21:00。" },
  bus_stop: { label: "公交站", kind: "open", hint: "" },
  mall_floor: { label: "商场楼层", kind: "hours", hours: [h(10), h(22)], hint: "商场营业时间 10:00–22:00。" },
  commercial_street: { label: "商业街", kind: "open", hint: "" },
  hotel: { label: "酒店", kind: "open", hint: "" },
  gov: { label: "政务大厅", kind: "weekday", hours: [h(8, 30), h(17, 30)], hint: "政务大厅工作日 08:30–17:30 办理。" },
  residence_interior: { label: "住宅室内", kind: "private", hint: "私人住宅，非本人住处不能进入。" },
  cafe: { label: "咖啡馆", kind: "hours", hours: [h(8), h(22)], hint: "咖啡馆营业时间 08:00–22:00。" },
  rural: { label: "乡村", kind: "open", hint: "" },
  factory: { label: "工厂", kind: "pass", scope: "factory", gateScope: "factory", hint: "厂区需访客登记：先在厂门口找门卫登记。" },
  alley: { label: "巷子", kind: "open", hint: "" },
  office_lobby: { label: "写字楼大堂", kind: "open", gateScope: "office", hint: "" },
  dormitory: { label: "宿舍", kind: "pass", scope: "campus", hint: "进校园需登记：先到校门找门卫登记，宿舍还要宿管确认。" },
  hospital: { label: "医院", kind: "open", hint: "" },
  bank: { label: "银行", kind: "weekday", hours: [h(9), h(17)], hint: "银行工作日 09:00–17:00 营业。" },
  primary_school: { label: "小学", kind: "pass", scope: "campus", gateScope: "campus", hint: "学校不开放参观：先在校门找门卫登记说明来意。" },
  logistics: { label: "物流园", kind: "pass", scope: "logistics", gateScope: "logistics", hint: "物流园需访客登记：先在门口找门卫登记。" },
  hospital_ward: { label: "住院部", kind: "hours", hours: [h(8), h(20)], hint: "住院部探视时间 08:00–20:00。" },
  hospital_emergency: { label: "急诊", kind: "open", hint: "" },
  internet_cafe: { label: "网吧", kind: "age", minAge: 18, hint: "网吧仅限 18 岁以上进入。" },
  middle_school: { label: "中学", kind: "pass", scope: "campus", gateScope: "campus", hint: "学校不开放参观：先在校门找门卫登记说明来意。" },
  bar: { label: "酒吧", kind: "age", minAge: 18, hours: [h(17), h(2)], hint: "酒吧仅限 18 岁以上，营业时间 17:00–次日02:00。" },
  school_gate: { label: "校门", kind: "open", gateScope: "campus", hint: "" },
  mall: { label: "商场", kind: "hours", hours: [h(10), h(22)], hint: "商场营业时间 10:00–22:00。" },
  vocational_school: { label: "职校", kind: "pass", scope: "campus", gateScope: "campus", hint: "学校不开放参观：先在校门找门卫登记说明来意。" },
  billiards: { label: "台球厅", kind: "hours", hours: [h(12), h(24)], hint: "台球厅营业时间 12:00–24:00。" },
  high_school: { label: "高中", kind: "pass", scope: "campus", gateScope: "campus", hint: "学校不开放参观：先在校门找门卫登记说明来意。" },
  campus_path: { label: "校园道路", kind: "pass", scope: "campus", hint: "进校园需登记：先到校门找门卫登记。" },
  village_gate: { label: "村口", kind: "open", hint: "" },
  campus_gate: { label: "校园大门", kind: "open", gateScope: "campus", hint: "" },
  university_gate: { label: "大学校门", kind: "open", gateScope: "campus", hint: "" },
};

export const PASS_SCOPE_LABELS: Record<PassScope, string> = {
  compound: "小区通行证",
  campus: "校园通行证",
  office: "办公楼通行证",
  factory: "厂区通行证",
  logistics: "物流园通行证",
};

export function passKey(scope: PassScope, districtId: string): string {
  return `${scope}:${districtId}`;
}

function inHours(mod: number, [open, close]: [number, number]): boolean {
  return close > open ? mod >= open && mod < close : mod >= open || mod < close;
}

export interface AccessContext {
  age: number;
  minuteOfDay: number;
  isWeekend: boolean;
  day: number;
  /** player.flags.accessPasses: passKey -> 到期日（含当日） */
  passes: Record<string, number>;
  homeSceneId: string | null;
  currentSceneId: string;
}

/** 返回 null=可进入；否则拦截原因（含达成方式）。未知类型按开放兜底。 */
export function checkAccess(
  scene: { id: string; name: string; type: string; districtId: string },
  ctx: AccessContext,
): string | null {
  if (scene.id === ctx.currentSceneId || scene.id === ctx.homeSceneId) return null;
  const rule = ACCESS_RULES[scene.type];
  if (!rule) return null;
  switch (rule.kind) {
    case "open":
      return null;
    case "private":
      return `${scene.name}进不去：${rule.hint}`;
    case "age":
      if (ctx.age < (rule.minAge ?? 18)) return `${scene.name}进不去：${rule.hint}`;
      if (rule.hours && !inHours(ctx.minuteOfDay, rule.hours)) return `${scene.name}还没开门：${rule.hint}`;
      return null;
    case "hours":
      return rule.hours && !inHours(ctx.minuteOfDay, rule.hours) ? `${scene.name}还没开门：${rule.hint}` : null;
    case "weekday":
      if (ctx.isWeekend) return `${scene.name}周末不办理：${rule.hint}`;
      return rule.hours && !inHours(ctx.minuteOfDay, rule.hours) ? `${scene.name}不在办理时间：${rule.hint}` : null;
    case "pass": {
      const expiry = ctx.passes[passKey(rule.scope!, scene.districtId)] ?? -1;
      // 本人住处在同片区小区内：免小区登记
      if (rule.scope === "compound" && ctx.homeSceneId) return null;
      return expiry >= ctx.day ? null : `${scene.name}进不去：${rule.hint}`;
    }
  }
}
