/**
 * Wave 44 门禁配置表（地点瘦身后类型全覆盖）。
 * kind: open 开放 / hours 营业时段 / weekday 工作日时段 / age 年龄 /
 *       pass 登记通行证（当日有效，按具体地点发放）/ private 私人住宅。
 * 修 Wave 39 三个口子：①查祖先链——小区楼下/楼内、校园内部、办公区、厂区、
 * 仓储区须先过门口登记（底商临街环带开放、门口场景本身开放）；
 * ②工厂/物流/学校统一「门口开放登记、内部要证」，不再本体既 pass 又 gate；
 * ③通行证按具体地点（placeId）发放，不再同片区通用；本人住该小区
 * （按小区精确校验，废除「有房全免」）或工作地在该地点免登记。
 */
import { breadcrumbOf, nodeOfScene } from "./places.ts";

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
const COMPOUND_HINT = "进小区需登记：先到小区门口找保安登记，或本人住该小区。";
const CAMPUS_HINT = "进校园需登记：先到校门找门卫登记。";

export const ACCESS_RULES: Record<string, AccessRule> = {
  compound_shop: { label: "小区底商", kind: "hours", hours: [h(8), h(22)], hint: "底商营业时间 08:00–22:00。" },
  residential_building: { label: "居民楼下", kind: "pass", scope: "compound", hint: COMPOUND_HINT },
  restaurant: { label: "餐厅", kind: "hours", hours: [h(10), h(22)], hint: "餐厅营业时间 10:00–22:00。" },
  supermarket: { label: "超市", kind: "hours", hours: [h(8), h(22)], hint: "超市营业时间 08:00–22:00。" },
  convenience_store: { label: "便利店", kind: "open", hint: "" },
  park: { label: "公园", kind: "open", hint: "" },
  pharmacy: { label: "药店", kind: "hours", hours: [h(8), h(22)], hint: "药店营业时间 08:00–22:00。" },
  residential_gate: { label: "小区门口", kind: "open", gateScope: "compound", hint: "" },
  canteen: { label: "食堂", kind: "hours", hours: [h(6, 30), h(20)], hint: "食堂供餐时间 06:30–20:00。" },
  office: { label: "办公区", kind: "open", hint: "" }, // 写字楼内办公区由祖先门禁查登记
  milk_tea: { label: "奶茶店", kind: "hours", hours: [h(10), h(22)], hint: "奶茶店营业时间 10:00–22:00。" },
  stadium: { label: "体育场馆", kind: "hours", hours: [h(9), h(21, 30)], hint: "场馆开放时间 09:00–21:30。" },
  classroom: { label: "教学区", kind: "open", hint: "" }, // 大学内教学区由祖先门禁查登记
  plaza: { label: "广场", kind: "open", hint: "" },
  library: { label: "图书馆", kind: "hours", hours: [h(8, 30), h(21)], hint: "图书馆开放时间 08:30–21:00。" },
  bus_stop: { label: "公交站", kind: "open", hint: "" },
  commercial_street: { label: "商业街", kind: "open", hint: "" },
  hotel: { label: "酒店", kind: "open", hint: "" },
  gov: { label: "政务大厅", kind: "weekday", hours: [h(8, 30), h(17, 30)], hint: "政务大厅工作日 08:30–17:30 办理。" },
  residence_interior: { label: "住宅楼内", kind: "private", hint: "私人住宅，非本人住处不能进入。" },
  cafe: { label: "咖啡馆", kind: "hours", hours: [h(8), h(22)], hint: "咖啡馆营业时间 08:00–22:00。" },
  rural: { label: "乡村", kind: "open", hint: "" },
  factory: { label: "工厂门口", kind: "open", gateScope: "factory", hint: "" },
  factory_zone: { label: "厂区", kind: "pass", scope: "factory", hint: "厂区需访客登记：先在厂门口找门卫登记。" },
  alley: { label: "巷子", kind: "open", hint: "" },
  office_lobby: { label: "写字楼大堂", kind: "open", gateScope: "office", hint: "" },
  dormitory: { label: "宿舍区", kind: "open", hint: "" }, // 大学内宿舍区由祖先门禁查登记
  hospital: { label: "医院大厅", kind: "open", hint: "" },
  bank: { label: "银行", kind: "weekday", hours: [h(9), h(17)], hint: "银行工作日 09:00–17:00 营业。" },
  primary_school: { label: "小学校园", kind: "pass", scope: "campus", hint: CAMPUS_HINT },
  logistics: { label: "物流园门口", kind: "open", gateScope: "logistics", hint: "" },
  logistics_zone: { label: "仓储区", kind: "pass", scope: "logistics", hint: "仓储区需访客登记：先在物流园门口找门卫登记。" },
  hospital_ward: { label: "住院部", kind: "hours", hours: [h(8), h(20)], hint: "住院部探视时间 08:00–20:00。" },
  internet_cafe: { label: "网吧", kind: "age", minAge: 18, hint: "网吧仅限 18 岁以上进入。" },
  middle_school: { label: "中学校园", kind: "pass", scope: "campus", hint: CAMPUS_HINT },
  bar: { label: "酒吧", kind: "age", minAge: 18, hours: [h(17), h(2)], hint: "酒吧仅限 18 岁以上，营业时间 17:00–次日02:00。" },
  school_gate: { label: "校门", kind: "open", gateScope: "campus", hint: "" },
  mall: { label: "商场", kind: "hours", hours: [h(10), h(22)], hint: "商场营业时间 10:00–22:00。" },
  vocational_school: { label: "职校校园", kind: "pass", scope: "campus", hint: CAMPUS_HINT },
  billiards: { label: "台球厅", kind: "hours", hours: [h(12), h(24)], hint: "台球厅营业时间 12:00–24:00。" },
  high_school: { label: "高中校园", kind: "pass", scope: "campus", hint: CAMPUS_HINT },
  village_gate: { label: "村口", kind: "open", hint: "" },
  campus_gate: { label: "大学校门", kind: "open", gateScope: "campus", hint: "" },
};

export const PASS_SCOPE_LABELS: Record<PassScope, string> = {
  compound: "小区通行证",
  campus: "校园通行证",
  office: "办公楼通行证",
  factory: "厂区通行证",
  logistics: "物流园通行证",
};

/** 通行证键：按具体地点（L2 大地点 nodeId）发放，当日有效 */
export function passKey(scope: PassScope, placeId: string): string {
  return `${scope}:${placeId}`;
}

/** 场景所属大地点（L2 祖先）id；直挂片区的单场景返回自身节点 id */
export function placeIdOfScene(sceneId: string): string | null {
  const node = nodeOfScene(sceneId);
  if (!node) return null;
  const chain = breadcrumbOf(node.id);
  return chain.find((n) => n.level === 2)?.id ?? node.id;
}

/** 祖先门禁：容器类型 → 通行证范围（门口/临街底商场景豁免，见 GATE_EXEMPT_TYPES） */
const ANCESTOR_GATE: Record<string, PassScope> = {
  compound: "compound",
  university: "campus",
  school: "campus",
  office_building: "office",
  factory: "factory",
  logistics: "logistics",
};
/** 门口场景与临街底商：不查祖先登记（底商环带朝街开放） */
const GATE_EXEMPT_TYPES = new Set([
  "residential_gate", "school_gate", "campus_gate", "office_lobby", "factory", "logistics",
  "compound_shop", "convenience_store", "restaurant", "pharmacy", "milk_tea", "cafe", "supermarket",
]);
const GATE_HINTS: Record<PassScope, string> = {
  compound: COMPOUND_HINT,
  campus: CAMPUS_HINT,
  office: "办公区需访客登记：先到写字楼大堂找保安/前台登记。",
  factory: "厂区需访客登记：先在厂门口找门卫登记。",
  logistics: "仓储区需访客登记：先在物流园门口找门卫登记。",
};

function inHours(mod: number, [open, close]: [number, number]): boolean {
  return close > open ? mod >= open && mod < close : mod >= open || mod < close;
}

export interface AccessContext {
  age: number;
  minuteOfDay: number;
  isWeekend: boolean;
  day: number;
  /** player.flags.accessPasses: passKey(scope, placeId) -> 到期日（含当日） */
  passes: Record<string, number>;
  homeSceneId: string | null;
  currentSceneId: string;
  /** 工作/经营地点场景（在该地点内免登记） */
  workSceneId?: string | null;
}

function hasPass(ctx: AccessContext, scope: PassScope, placeId: string | null): boolean {
  if (!placeId) return false;
  return (ctx.passes[passKey(scope, placeId)] ?? -1) >= ctx.day;
}
/** 住处/工作地与目标同属一个大地点（精确到小区/校园/厂区，不再全片区通用） */
function samePlace(ctx: AccessContext, placeId: string | null): boolean {
  if (!placeId) return false;
  if (ctx.homeSceneId && placeIdOfScene(ctx.homeSceneId) === placeId) return true;
  if (ctx.workSceneId && placeIdOfScene(ctx.workSceneId) === placeId) return true;
  return false;
}

/** 返回 null=可进入；否则拦截原因（含达成方式）。未知类型按开放兜底。 */
export function checkAccess(
  scene: { id: string; name: string; type: string; districtId: string },
  ctx: AccessContext,
): string | null {
  if (scene.id === ctx.currentSceneId || scene.id === ctx.homeSceneId) return null;
  const placeId = placeIdOfScene(scene.id);
  const rule = ACCESS_RULES[scene.type];
  if (rule) {
    switch (rule.kind) {
      case "open":
        break;
      case "private":
        return `${scene.name}进不去：${rule.hint}`;
      case "age":
        if (ctx.age < (rule.minAge ?? 18)) return `${scene.name}进不去：${rule.hint}`;
        if (rule.hours && !inHours(ctx.minuteOfDay, rule.hours)) return `${scene.name}还没开门：${rule.hint}`;
        break;
      case "hours":
        if (rule.hours && !inHours(ctx.minuteOfDay, rule.hours)) return `${scene.name}还没开门：${rule.hint}`;
        break;
      case "weekday":
        if (ctx.isWeekend) return `${scene.name}周末不办理：${rule.hint}`;
        if (rule.hours && !inHours(ctx.minuteOfDay, rule.hours)) return `${scene.name}不在办理时间：${rule.hint}`;
        break;
      case "pass":
        if (!hasPass(ctx, rule.scope!, placeId) && !samePlace(ctx, placeId)) {
          return `${scene.name}进不去：${rule.hint}`;
        }
        break;
    }
  }
  // 祖先链门禁：内部场景须先过门口登记（食堂/图书馆/操场等自身时段规则之外再查校园证）
  if (!GATE_EXEMPT_TYPES.has(scene.type)) {
    const node = nodeOfScene(scene.id);
    if (node) {
      for (const ancestor of breadcrumbOf(node.id)) {
        const scope = ANCESTOR_GATE[ancestor.type];
        if (!scope || ancestor.level !== 2) continue;
        if (!hasPass(ctx, scope, ancestor.id) && !samePlace(ctx, ancestor.id)) {
          return `${scene.name}进不去：${GATE_HINTS[scope]}`;
        }
      }
    }
  }
  return null;
}
