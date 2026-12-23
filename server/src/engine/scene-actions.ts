/**
 * Wave46 地点功能按钮与岗位在场门控：
 * 购物/点餐/看病/登记从人物菜单移到地点按钮；可用性 = 营业时段
 * （content/access.ts ACCESS_RULES）+ 对应岗位 NPC 轨迹在场
 * （固定名单 workSceneId=本场景且当前轨迹块为在上班/在当班/在工作）。
 * 店员不在场 = 关门不可买，医生不在场不可挂号，保安不在场不可登记。
 * 名单未给该场景配岗位人员的（极少数门口/小店），按无人值守自助可用，
 * 避免地点永久死锁；配了岗位的场景严格按在场判定。
 */
import { ACCESS_RULES } from "../content/access.ts";
import { NPC_ROSTER, presentAt } from "../content/npc-roster.ts";
import { minuteOfDay, weekdayOf } from "./time.ts";

export type SceneFunctionKind = "shop" | "order" | "heal" | "register" | "bank" | "library";

export const SCENE_FUNCTION_LABELS: Record<SceneFunctionKind, string> = {
  shop: "购物",
  order: "点餐",
  heal: "看病",
  register: "登记",
  bank: "存取款",
  library: "借书",
};

/** 场景类型 → 地点功能按钮（0–2 个） */
const FUNCTIONS_BY_SCENE_TYPE: Record<string, SceneFunctionKind[]> = {
  supermarket: ["shop"],
  convenience_store: ["shop"],
  compound_shop: ["shop"],
  mall: ["shop", "order"],
  commercial_street: ["shop", "order"],
  stadium: ["shop"],
  restaurant: ["order"],
  milk_tea: ["order"],
  cafe: ["order"],
  canteen: ["order"],
  hospital: ["heal"],
  hospital_ward: ["heal"],
  residential_gate: ["register"],
  school_gate: ["register"],
  campus_gate: ["register"],
  office_lobby: ["register"],
  factory: ["register"],
  logistics: ["register"],
  // Wave50：银行存款/图书馆借书真功能，柜员/馆员在场门控同口径
  bank: ["bank"],
  library: ["library"],
};

/** 各功能对应的岗位标题关键词 */
const STAFF_TITLE_KEYS: Record<SceneFunctionKind, string[]> = {
  shop: ["店员", "导购", "收银", "店主", "老板", "销售", "网管", "商户", "摊主", "个体户", "修车", "花店", "美容", "美甲", "教练"],
  order: ["厨师", "服务员", "咖啡师", "调酒师", "食堂", "摊主", "奶茶", "烘焙", "老板", "店员"],
  heal: ["医生", "护士", "药师", "药剂师", "导诊", "护工", "康复", "牙科"],
  register: ["保安", "门卫", "宿管", "物业", "前台", "管家"],
  bank: ["银行"],
  library: ["图书"],
};

const STAFF_ABSENT_REASON: Record<SceneFunctionKind, string> = {
  shop: "店员不在场，店关着门，买不了东西。",
  order: "店员不在场，店关着门，点不了餐。",
  heal: "医生不在场，现在挂不了号。",
  register: "保安不在场，现在登记不了。",
  bank: "柜员不在场，银行关着门，办不了存取款。",
  library: "馆员不在场，图书馆关着门，借不了书。",
};

export function sceneFunctionKinds(sceneType: string): SceneFunctionKind[] {
  return FUNCTIONS_BY_SCENE_TYPE[sceneType] ?? [];
}

function titleMatches(kind: SceneFunctionKind, title: string): boolean {
  return STAFF_TITLE_KEYS[kind].some((k) => title.includes(k));
}

/** 名单里给该场景配了该功能岗位人员的人数（0 = 无人值守） */
const assignedCache = new Map<string, number>();
function assignedStaffCount(sceneId: string, kind: SceneFunctionKind): number {
  const key = `${sceneId}:${kind}`;
  const hit = assignedCache.get(key);
  if (hit !== undefined) return hit;
  let n = 0;
  for (const npc of NPC_ROSTER) {
    if (npc.workSceneId === sceneId && titleMatches(kind, npc.title)) n += 1;
  }
  assignedCache.set(key, n);
  return n;
}

function inHours(mod: number, [open, close]: [number, number]): boolean {
  return close > open ? mod >= open && mod < close : mod >= open || mod < close;
}

export interface SceneFunctionGate {
  kind: SceneFunctionKind;
  label: string;
  available: boolean;
  /** 不可用原因（可用时为空串） */
  reason: string;
  /** 在场岗位人员姓名（无人值守/不在场为 null） */
  staffName: string | null;
}

/** 单个地点功能的可用性：营业时段 + 岗位 NPC 在场。 */
export function sceneFunctionGate(
  scene: { id: string; name: string; type: string } | undefined,
  kind: SceneFunctionKind,
  absMinute: number,
): SceneFunctionGate {
  const label = SCENE_FUNCTION_LABELS[kind];
  const base = { kind, label, staffName: null as string | null };
  if (!scene) return { ...base, available: false, reason: "当前场景不存在。" };
  if (!sceneFunctionKinds(scene.type).includes(kind)) {
    return { ...base, available: false, reason: `这里不能${label}。` };
  }
  const rule = ACCESS_RULES[scene.type];
  if (rule?.hours) {
    const mod = minuteOfDay(absMinute);
    const weekend = weekdayOf(absMinute) >= 5;
    if ((rule.kind === "weekday" && weekend) || !inHours(mod, rule.hours)) {
      return { ...base, available: false, reason: `${scene.name}还没开门：${rule.hint}` };
    }
  }
  if (assignedStaffCount(scene.id, kind) === 0) {
    // 名单未配岗位：无人值守自助（如无保安小区门口），不永久锁死地点
    return { ...base, available: true, reason: "" };
  }
  const entries = presentAt(scene.id, weekdayOf(absMinute), minuteOfDay(absMinute));
  const staff = entries.find(
    (e) =>
      e.npc.workSceneId === scene.id &&
      /在上班|在当班|在工作/.test(e.activity) &&
      titleMatches(kind, e.npc.title),
  );
  if (!staff) {
    return { ...base, available: false, reason: STAFF_ABSENT_REASON[kind] };
  }
  return { ...base, available: true, reason: "", staffName: staff.npc.name };
}

/** 当前场景全部地点功能按钮（含可用性），供场景页渲染。 */
export function sceneFunctionsOf(
  scene: { id: string; name: string; type: string } | undefined,
  absMinute: number,
): SceneFunctionGate[] {
  if (!scene) return [];
  return sceneFunctionKinds(scene.type).map((kind) => sceneFunctionGate(scene, kind, absMinute));
}

/** 结算入口复核：不可用直接抛错（服务端校验，手机/地点双入口共用）。 */
export function assertSceneFunction(
  scene: { id: string; name: string; type: string } | undefined,
  kind: SceneFunctionKind,
  absMinute: number,
): SceneFunctionGate {
  if (!scene) throw new Error("当前场景不存在。");
  const gate = sceneFunctionGate(scene, kind, absMinute);
  if (!gate.available) throw new Error(gate.reason);
  return gate;
}
