/**
 * 临江市治安与警力模型（v1.3 世界规则）
 *
 * 世界设定：
 *  - 大部分人法律意识淡薄：小事不报警、目击者“多一事不如少一事”；
 *  - 警局警力严重不足：每个片区每天只有很少的“侦办名额”；
 *  - 侦破能力较低：只有大案要案才会真正投入警力；
 *  - 小型犯罪不受理 / 只登记后搁置，基本没人查。
 *
 * 这里全部是确定性规则 + 种子随机：AI 不参与任何警务判断。
 */
import { Rng, seededRandom, clamp } from "../rng.ts";
import type { CrimeDraft } from "./types.ts";

export type SeverityTier = "minor" | "ordinary" | "major" | "severe";

export interface DistrictPoliceProfile {
  id: string;
  name: string;
  /** 0..1 法律意识（报警/配合意愿） */
  legalAwareness: number;
  /** 每天能真正投入侦办的名额（大案要案优先） */
  slotsPerDay: number;
  /** 0..1 侦破能力（技术、人手、经验） */
  capability: number;
  /** 出警到达时间 [最短, 最长] 分钟 */
  responseMinutes: [number, number];
  /** 0..1 监控/线索覆盖度 */
  cctvCoverage: number;
}

/** 临江市 7 个片区：市中心警力最多，乡镇/农村基本无人办小案 */
export const DISTRICT_POLICE: Record<string, DistrictPoliceProfile> = {
  cbd: {
    id: "cbd",
    name: "市中心·CBD",
    legalAwareness: 0.45,
    slotsPerDay: 2,
    capability: 0.45,
    responseMinutes: [8, 18],
    cctvCoverage: 0.7,
  },
  oldtown: {
    id: "oldtown",
    name: "老城·站前",
    legalAwareness: 0.22,
    slotsPerDay: 1,
    capability: 0.25,
    responseMinutes: [15, 35],
    cctvCoverage: 0.25,
  },
  binjiang: {
    id: "binjiang",
    name: "滨江新区",
    legalAwareness: 0.4,
    slotsPerDay: 2,
    capability: 0.42,
    responseMinutes: [10, 22],
    cctvCoverage: 0.65,
  },
  university: {
    id: "university",
    name: "大学城",
    legalAwareness: 0.3,
    slotsPerDay: 1,
    capability: 0.3,
    responseMinutes: [12, 28],
    cctvCoverage: 0.35,
  },
  anping: {
    id: "anping",
    name: "安平县城",
    legalAwareness: 0.2,
    slotsPerDay: 1,
    capability: 0.22,
    responseMinutes: [20, 45],
    cctvCoverage: 0.2,
  },
  linjiangtown: {
    id: "linjiangtown",
    name: "临江镇",
    legalAwareness: 0.15,
    slotsPerDay: 0,
    capability: 0.12,
    responseMinutes: [30, 60],
    cctvCoverage: 0.1,
  },
  liuxicun: {
    id: "liuxicun",
    name: "柳溪村",
    legalAwareness: 0.1,
    slotsPerDay: 0,
    capability: 0.08,
    responseMinutes: [40, 90],
    cctvCoverage: 0.05,
  },
};

export function getPoliceProfile(districtId: string): DistrictPoliceProfile {
  return DISTRICT_POLICE[districtId] ?? DISTRICT_POLICE.oldtown!;
}

export type CaseStatus =
  | "unreported" // 没人报警，未进入警务系统
  | "dismissed" // 报警了，但属于小案：仅登记，不受理/不侦办
  | "registered" // 已登记，但警力不足，挂起未启动侦办
  | "active" // 已投入侦办
  | "taskforce" // 大案要案：专案组侦办
  | "solved" // 已破案
  | "closed"; // 长期未破，搁置

export interface CaseFile {
  id: string;
  crime: CrimeDraft;
  districtId: string;
  severity: number;
  tier: SeverityTier;
  reported: boolean;
  reportedBy: "victim" | "witness" | "other" | null;
  accepted: boolean;
  status: CaseStatus;
  /** 0..100 现有证据强度 */
  evidence: number;
  /** 0..100 侦办进度 */
  progress: number;
  /** 当前是否占用每日侦办名额 */
  assignedToday: boolean;
  createdAtMinute: number;
  lastUpdatedMinute: number;
  solvedAtMinute?: number;
  note: string;
}

export interface PoliceDisposition {
  reported: boolean;
  reportedBy: "victim" | "witness" | "other" | null;
  accepted: boolean;
  severity: number;
  tier: SeverityTier;
  status: CaseStatus;
  note: string;
  /** 只有被受理（进入警务系统）的案件才有案卷；没人报警则为 null */
  caseFile: CaseFile | null;
}

const KIND_BASE: Record<CrimeDraft["kind"], number> = {
  petty_theft: 8,
  threat: 12,
  harassment: 10,
  assault: 22,
  robbery: 40,
  burglary: 35,
  unlawful_detention: 30,
  concealment: 22,
  other: 10,
};

/** 严重度 0–100 的确定性评分（不含随机） */
export function scoreSeverity(crime: CrimeDraft): { severity: number; tier: SeverityTier } {
  let score = KIND_BASE[crime.kind] ?? 10;
  if (crime.weapon) score += 12;
  if (crime.toolObjectId) score += 3;
  if (crime.injuries === "light") score += 8;
  if (crime.injuries === "serious") score += 28;
  if (crime.stolenAmount >= 500) score += 4;
  if (crime.stolenAmount >= 2000) score += 10;
  if (crime.stolenAmount >= 5000) score += 16;
  if ((crime.witnessCount ?? 0) >= 1) score += 4;
  if (crime.notes.includes("victim_unconscious")) score += 8;
  if (crime.notes.includes("victim_minor_or_elderly")) score += 6;
  if (crime.notes.includes("concealment")) score += 6;
  score = clamp(Math.round(score), 0, 100);
  return { severity: score, tier: severityTier(score) };
}

export function severityTier(severity: number): SeverityTier {
  if (severity >= 80) return "severe";
  if (severity >= 45) return "major";
  if (severity >= 20) return "ordinary";
  return "minor";
}

/**
 * 受害者/目击者报警的概率。
 * 世界规则：法律意识淡薄，小事基本没人报；越重才越可能报案。
 */
export function reportChance(crime: CrimeDraft, tier: SeverityTier, profile: DistrictPoliceProfile): {
  victim: number;
  witness: number;
} {
  const aw = profile.legalAwareness;
  const tierFactor: Record<SeverityTier, number> = {
    minor: 0.3,
    ordinary: 0.75,
    major: 1.15,
    severe: 1.35,
  };
  let victim = clamp(aw * tierFactor[tier] + (tier === "severe" ? 0.5 : tier === "major" ? 0.28 : 0), 0, 0.95);
  // 没有受害者（如单纯破坏公物）或受害者昏迷没法报警
  if (!crime.victimNpcId) victim = 0;
  if (crime.notes.includes("victim_unconscious")) victim *= 0.25;
  // 大案要案：就算受害者昏迷，也大概率会被路人/保洁发现而案发
  if (victim > 0) {
    if (tier === "severe") victim = Math.max(victim, 0.5);
    else if (tier === "major") victim = Math.max(victim, 0.3);
  }

  const witness = clamp(
    aw * (tier === "severe" ? 0.55 : tier === "major" ? 0.32 : tier === "ordinary" ? 0.18 : 0.08),
    0,
    0.6,
  );
  return { victim, witness };
}

/** 证据强度：监控覆盖、报案人陈述、伤情、目击者、遗留物证 */
export function evidenceScore(crime: CrimeDraft, profile: DistrictPoliceProfile, reportedBy: "victim" | "witness" | "other" | null): number {
  let e = 0;
  if (reportedBy === "victim") e += 18;
  else if (reportedBy) e += 10;
  e += Math.round(profile.cctvCoverage * 28);
  e += (crime.witnessCount ?? 0) * 10;
  if (crime.injuries === "serious") e += 14;
  else if (crime.injuries === "light") e += 7;
  if (crime.weapon) e += 6;
  if (crime.stolenAmount >= 2000) e += 6;
  if (crime.notes.includes("left_evidence")) e += 12;
  return clamp(e, 0, 100);
}

/**
 * 案件进入治安系统时的评估。
 * - minor：无论是否报警，不立案 / 不侦办（最多登记一下）；
 * - ordinary：先登记，是否启动看警力名额与证据；
 * - major：进侦办序列（名额优先），案件自动受理；
 * - severe：专案组，必办。
 */
export function assessCrime(crime: CrimeDraft, profile: DistrictPoliceProfile, seed: string): PoliceDisposition {
  const { severity, tier } = scoreSeverity(crime);
  const rng = new Rng(`${seed}:police:${crime.id}`);
  const rp = reportChance(crime, tier, profile);

  let reported = false;
  let reportedBy: "victim" | "witness" | "other" | null = null;

  if (crime.victimNpcId) {
    if (rng.chance(rp.victim)) {
      reported = true;
      reportedBy = "victim";
    }
  }
  if (!reported && (crime.witnessCount ?? 0) > 0) {
    const chances = Math.min(0.95, 1 - (1 - rp.witness) ** (crime.witnessCount ?? 0));
    if (rng.chance(chances)) {
      reported = true;
      reportedBy = "witness";
    }
  }

  if (!reported) {
    return {
      reported: false,
      reportedBy: null,
      accepted: false,
      severity,
      tier,
      status: "unreported",
      note: "没有人报警。周围人和当事人都不想惹麻烦，这件事没进警务系统。",
      caseFile: null,
    };
  }

  const evidence = evidenceScore(crime, profile, reportedBy);
  const caseId = `case_${crime.id}`;
  const base = {
    id: caseId,
    crime,
    districtId: crime.districtId,
    severity,
    tier,
    reported: true,
    reportedBy,
    evidence,
    progress: 0,
    assignedToday: false,
    createdAtMinute: crime.timeMinute,
    lastUpdatedMinute: crime.timeMinute,
  };

  // 小案：警力严重不足，一律不受理/不侦办
  if (tier === "minor") {
    return {
      reported: true,
      reportedBy,
      accepted: false,
      severity,
      tier,
      status: "dismissed",
      note:
        profile.slotsPerDay > 0
          ? "有人报了警，但这种事太多、警力不够，派出所只做了登记，没有派人查。"
          : "有人报了警，可这边警力常年吃紧，这种小案连查都没人查，登记一下就搁下了。",
      caseFile: { ...base, accepted: false, status: "dismissed", note: "小案：登记未受理" },
    };
  }

  if (tier === "ordinary") {
    // 普通案件先登记，看当天名额——有监控/证据才可能被“顺手”带上
    const hasCapacity = profile.slotsPerDay > 0;
    const strongEvidence = evidence >= 55;
    const start = hasCapacity && strongEvidence;
    return {
      reported: true,
      reportedBy,
      accepted: start,
      severity,
      tier,
      status: start ? "active" : "registered",
      note: start
        ? "案子被受理了——所里正好腾出点人手，加上证据清楚，勉强排上了侦办。"
        : "案子登记了，但所里人手不够，这种一般案子只能先挂着，大概率不会有人去查。",
      caseFile: {
        ...base,
        accepted: start,
        status: start ? "active" : "registered",
        assignedToday: start,
        note: start ? "普通案件受理" : "普通案件挂起",
      },
    };
  }

  // major / severe：进入侦办（大案要案）
  const isSevere = tier === "severe";
  return {
    reported: true,
    reportedBy,
    accepted: true,
    severity,
    tier,
    status: isSevere ? "taskforce" : "active",
    note: isSevere
      ? "这是大案。市局直接挂了专案组，警车、技侦、监控全压上来了。"
      : "案子够大，进了刑侦队的侦办单。警力就这么多，他们会优先办这个。",
    caseFile: {
      ...base,
      accepted: true,
      status: isSevere ? "taskforce" : "active",
      assignedToday: true,
      note: isSevere ? "大案专案组" : "重案侦办",
    },
  };
}

/** 每个侦办日：按片区名额分配警力，推进案件进度 */
export function advancePoliceDay(
  cases: CaseFile[],
  profiles: Record<string, DistrictPoliceProfile>,
  seed: string,
  day: number,
): { cases: CaseFile[]; newlySolved: CaseFile[]; notices: string[] } {
  const next: CaseFile[] = cases.map((c) => ({ ...c, assignedToday: false }));
  const notices: string[] = [];
  const newlySolved: CaseFile[] = [];

  // 1) 先按片区给未决案件排优先级：大案 > 普通；同档证据高优先
  const byDistrict = new Map<string, CaseFile[]>();
  for (const c of next) {
    if (c.status === "solved" || c.status === "closed" || c.status === "dismissed" || c.status === "unreported") continue;
    const list = byDistrict.get(c.districtId) ?? [];
    list.push(c);
    byDistrict.set(c.districtId, list);
  }

  for (const [districtId, list] of byDistrict) {
    const profile = profiles[districtId] ?? getPoliceProfile(districtId);
    let slots = profile.slotsPerDay;
    // 专案组案件不吃日常名额，直接推进
    list.sort((a, b) => {
      const wa = a.status === "taskforce" ? 200 : a.status === "active" ? 120 : 40;
      const wb = b.status === "taskforce" ? 200 : b.status === "active" ? 120 : 40;
      return wb - wa || b.severity - a.severity || b.evidence - a.evidence;
    });

    for (const c of list) {
      let assigned = c.status === "taskforce" || c.status === "active";
      if (!assigned && slots > 0 && c.status === "registered") {
        assigned = true;
        slots -= 1;
        c.status = "active";
        c.accepted = true;
        c.note = "被排上了侦办";
      } else if (!assigned && c.status === "registered") {
        // 普通案件挂太久会被搁置
        const ageDays = Math.floor((day * 1440 - c.createdAtMinute) / 1440);
        if (ageDays > 14) {
          c.status = "closed";
          c.note = "长期没有警力跟进，已搁置";
        }
        continue;
      }
      if (!assigned) continue;
      c.assignedToday = true;

      // 办案窗口：超过窗口仍未破 → 线索中断，挂成悬案（警力有限，不会死磕）
      const startDay = Math.floor(c.createdAtMinute / 1440);
      const daysSince = Math.max(0, day - startDay);
      const windowDays = c.status === "taskforce" ? 35 : 20;
      if (daysSince >= windowDays) {
        c.status = "closed";
        c.note = "线索中断，案件暂时搁置（悬案）";
        continue;
      }

      // 进度推进：侦破能力 + 证据强度 + 种子波动（世界规则：整体很慢）
      const rng = new Rng(`${seed}:police:${day}:${c.id}`);
      const cap = profile.capability;
      const tf = c.status === "taskforce" ? 1.8 : 1;
      const perDay = (0.9 + c.evidence * 0.025) * (0.3 + cap) * tf;
      const variance = 0.6 + rng.next() * 0.8;
      c.progress = clamp(c.progress + perDay * variance, 0, 100);
      c.lastUpdatedMinute = day * 1440;
      // 证据随侦办缓慢补齐
      c.evidence = clamp(c.evidence + rng.int(0, 2) + Math.round(cap * 2), 0, 100);

      if (c.progress >= 100) {
        c.status = "solved";
        c.solvedAtMinute = (day + 1) * 1440 + rng.int(9, 19) * 60;
        c.note = "已侦破：锁定了嫌疑人";
        newlySolved.push(c);
        notices.push(`【警务通报】${c.crime.label}（${profile.name}）已侦破，警方正在追查嫌疑人。`);
      }
    }
  }

  return { cases: next, newlySolved, notices };
}

/** 供开发期自检使用：N 次模拟里，小案/大案的“有人报警”“被受理”“被侦破”的比例 */
export function simulatePoliceRates(seed: string, trials = 1000): Record<string, { reported: number; accepted: number; solved: number }> {
  const samples: CrimeDraft[] = [
    {
      id: "x",
      kind: "petty_theft",
      label: "顺手牵羊",
      districtId: "oldtown",
      sceneId: "s1",
      anchorId: "a1",
      victimNpcId: "npc1",
      weapon: false,
      injuries: "none",
      stolenAmount: 120,
      timeMinute: 10,
      witnessCount: 1,
      notes: [],
    },
    {
      id: "x",
      kind: "robbery",
      label: "持械抢劫",
      districtId: "oldtown",
      sceneId: "s1",
      anchorId: "a1",
      victimNpcId: "npc1",
      weapon: true,
      injuries: "serious",
      stolenAmount: 800,
      timeMinute: 10,
      witnessCount: 0,
      notes: ["victim_unconscious"],
    },
  ];
  const result: Record<string, { reported: number; accepted: number; solved: number }> = {};
  for (const sample of samples) {
    const key = sample.kind;
    const profile = getPoliceProfile(sample.districtId);
    let reported = 0;
    let accepted = 0;
    let solved = 0;
    for (let i = 0; i < trials; i += 1) {
      const crime: CrimeDraft = { ...sample, id: `c_${i}` };
      const disp = assessCrime(crime, profile, `${seed}:${i}`);
      if (disp.reported) reported += 1;
      if (disp.accepted) accepted += 1;
      if (disp.caseFile) {
        const sim = advancePoliceDay([disp.caseFile], DISTRICT_POLICE, `${seed}:${i}`, 0);
        if (sim.cases[0]?.status === "solved") solved += 1;
        // 一次推进通常不足 100；继续推进到 90 天看是否能破
        if (!sim.cases[0] || sim.cases[0].status !== "solved") {
          let cur = sim.cases[0];
          for (let d = 1; d < 120 && cur && cur.status !== "solved" && cur.status !== "closed"; d += 1) {
            const step = advancePoliceDay([cur], DISTRICT_POLICE, `${seed}:${i}`, d);
            cur = step.cases[0];
          }
          if (cur?.status === "solved") solved += 1;
        }
      }
    }
    result[key] = { reported: reported / trials, accepted: accepted / trials, solved: solved / trials };
  }
  return result;
}

/** 每个片区每天出警到达估时（供事件提示用） */
export function estimateResponseMinutes(profile: DistrictPoliceProfile, seed: string): number {
  const r = seededRandom(seed, profile.id, "response");
  return Math.round(profile.responseMinutes[0] + r * (profile.responseMinutes[1] - profile.responseMinutes[0]));
}
