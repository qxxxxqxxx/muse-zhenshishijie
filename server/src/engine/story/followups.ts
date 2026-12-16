/**
 * 犯罪后续链（Wave 5 最小闭环）：受害者醒来 / 被发现 / 报案 / 建卷 / 通缉标记。
 *
 * 存储：不加新表，待触发事项记在 npc_states.flags.followUps 数组里
 * （每条带 crime 草稿与已有 caseId），到期由时间推进入口统一处理。
 * 全部代码规则（assessCrime 现有阈值不重写），离线（无 AI）也成立；
 * AI 不参与任何判断，只在剧情里写文字。
 */
import type { Ctx } from "@hatch/space-sdk";
import { and, eq } from "drizzle-orm";
import * as schema from "../../schema.ts";
import { Rng } from "../rng.ts";
import { formatDayTime } from "../time.ts";
import { assessCrime, getPoliceProfile } from "./police.ts";
import { sceneName } from "./world.ts";
import type { CrimeDraft } from "./types.ts";

export type FollowUpKind = "wake" | "discovered";

export interface CrimeFollowUp {
  id: string;
  kind: FollowUpKind;
  npcId: string;
  victimName: string;
  sceneId: string;
  anchorName: string;
  districtId: string;
  atMinute: number;
  status: "pending" | "done";
  hidden: boolean;
  robbed: boolean;
  /** confirmStoryAction 时已建的卷宗 id；没建卷（当时没人报警）为 null */
  caseId: string | null;
  crime: CrimeDraft;
}

export interface ScheduleInput {
  saveId: number;
  seed: string;
  npcId: string;
  victimName: string;
  sceneId: string;
  anchorName: string;
  districtId: string;
  /** 昏迷醒来的绝对分钟；没昏迷为 null */
  wakeAtMinute: number | null;
  hidden: boolean;
  /** 犯罪草稿（没有草稿时传 null，仍排醒来/发现通知但不走报案） */
  crime: CrimeDraft | null;
  caseId: string | null;
  nowMinute: number;
}

/**
 * 排程（纯函数）：昏迷 → 醒来事项；藏匿 → 醒来后 20–60 分钟被发现事项
 * （没昏迷但被藏匿时以当前时间为基准）。同一 crime 只排一组，id 确定性。
 */
export function scheduleCrimeFollowUps(input: ScheduleInput): CrimeFollowUp[] {
  const crime: CrimeDraft =
    input.crime ??
    ({
      id: `followup_${input.npcId}_${input.nowMinute}`,
      kind: "other",
      label: "不明事件",
      districtId: input.districtId,
      sceneId: input.sceneId,
      anchorId: "",
      victimNpcId: input.npcId,
      weapon: false,
      injuries: "none",
      stolenAmount: 0,
      timeMinute: input.nowMinute,
      witnessCount: 0,
      notes: [],
    } satisfies CrimeDraft);
  const robbed = crime.kind === "robbery" || crime.stolenAmount > 0;
  const base = {
    npcId: input.npcId,
    victimName: input.victimName,
    sceneId: input.sceneId,
    anchorName: input.anchorName,
    districtId: input.districtId,
    status: "pending" as const,
    hidden: input.hidden,
    robbed,
    caseId: input.caseId,
    crime,
  };
  const out: CrimeFollowUp[] = [];
  const wakeAt = input.wakeAtMinute !== null && input.wakeAtMinute > input.nowMinute ? input.wakeAtMinute : null;
  if (wakeAt !== null) {
    out.push({ ...base, id: `fu_wake_${crime.id}`, kind: "wake", atMinute: wakeAt });
  }
  if (input.hidden) {
    const rng = new Rng(`${input.seed}:followup-discover:${crime.id}`);
    const delay = rng.int(20, 60);
    const discoverAt = (wakeAt ?? input.nowMinute) + delay;
    out.push({ ...base, id: `fu_disc_${crime.id}`, kind: "discovered", atMinute: discoverAt });
  }
  return out;
}

/** 到期判定（纯函数）：pending 且 atMinute <= nowMinute，按时间升序 */
export function dueFollowUps(list: CrimeFollowUp[], nowMinute: number): CrimeFollowUp[] {
  return list
    .filter((f) => f.status === "pending" && f.atMinute <= nowMinute)
    .sort((a, b) => a.atMinute - b.atMinute);
}

function parseJson<T>(text: string | null | undefined, fallback: T): T {
  if (!text) return fallback;
  try {
    return JSON.parse(text) as T;
  } catch {
    return fallback;
  }
}

async function notifyRow(ctx: Ctx, saveId: number, kind: string, text: string, target: string | null) {
  const db = ctx.db<typeof schema>();
  await db.insert(schema.notifications).values({ saveId, kind, target, text });
}

/**
 * 到期后续处理：醒来/被发现通知 + flags 标记 + 报案判定（assessCrime 现有概率，
 * 受害者已清醒/被发现时不再吃 victim_unconscious 折扣）+ 建卷。
 * 已有卷宗（caseId 非空）不再重复报案。返回通知文案数组（供 toast）。
 * 在 commitTimeAdvance / syncPlayerFromState 的时间推进后调用。
 */
export async function runDueFollowUps(ctx: Ctx, saveId: number, nowMinute: number): Promise<string[]> {
  const db = ctx.db<typeof schema>();
  const rows = await db.select().from(schema.npcStates).where(eq(schema.npcStates.saveId, saveId));
  const notices: string[] = [];
  let saveSeed: string | null = null;

  for (const row of rows) {
    const flags = parseJson<Record<string, unknown>>(row.flags, {});
    const list = Array.isArray(flags.followUps) ? (flags.followUps as CrimeFollowUp[]) : [];
    const due = dueFollowUps(list, nowMinute);
    if (due.length === 0) continue;
    if (saveSeed === null) {
      const [save] = await db.select().from(schema.saves).where(eq(schema.saves.id, saveId)).limit(1);
      saveSeed = save?.seed ?? "";
    }

    let changed = false;
    for (const fu of due) {
      fu.status = "done";
      changed = true;
      const where = fu.anchorName || sceneName(fu.sceneId);
      let text: string;
      if (fu.kind === "wake") {
        flags.robbed = fu.robbed;
        flags.wakeAt = fu.atMinute;
        const story = (flags.story ?? {}) as Record<string, unknown>;
        story.conscious = true;
        story.wakeAtMinute = null;
        flags.story = story;
        text = fu.robbed
          ? `${fu.victimName}在${where}醒来，发现自己被抢了（${formatDayTime(fu.atMinute)}）。`
          : `${fu.victimName}在${where}醒了过来（${formatDayTime(fu.atMinute)}）。`;
      } else {
        flags.discoveredAt = fu.atMinute;
        const story = (flags.story ?? {}) as Record<string, unknown>;
        story.hidden = false;
        story.conscious = true;
        flags.story = story;
        text = `${fu.victimName}在${where}被保洁/居民发现了（${formatDayTime(fu.atMinute)}）。`;
      }
      await notifyRow(ctx, saveId, "police", text, "police");
      await db.insert(schema.eventLog).values({
        saveId,
        gameMinute: fu.atMinute,
        type: fu.kind === "wake" ? "victim_wake" : "victim_discovered",
        text,
        dataJson: JSON.stringify({ npcId: fu.npcId, sceneId: fu.sceneId, crimeId: fu.crime.id }),
      });
      notices.push(text);

      // 报案：已有卷宗则跳过；否则按现有治安概率判定（清醒/被发现后重新评估）
      const alreadyCased = list.some((f) => f.crime.id === fu.crime.id && f.caseId);
      if (!alreadyCased && fu.crime.victimNpcId) {
        const crime: CrimeDraft = {
          ...fu.crime,
          notes: fu.crime.notes.filter((n) => n !== "victim_unconscious"),
          witnessCount: (fu.crime.witnessCount ?? 0) + (fu.kind === "discovered" ? 1 : 0),
          timeMinute: fu.atMinute,
        };
        const profile = getPoliceProfile(fu.districtId);
        const disposition = assessCrime(crime, profile, `${saveSeed}:followup:${fu.kind}`);
        if (disposition.caseFile) {
          const cf = disposition.caseFile;
          const caseId = `${cf.id}__fu${fu.atMinute}`;
          const [dupe] = await db
            .select({ id: schema.policeCases.id })
            .from(schema.policeCases)
            .where(eq(schema.policeCases.id, caseId))
            .limit(1);
          if (!dupe) {
            await db.insert(schema.policeCases).values({
              id: caseId,
              saveId,
              districtId: cf.districtId,
              kind: crime.kind,
              label: crime.label,
              severity: cf.severity,
              tier: cf.tier,
              status: cf.status,
              reported: cf.reported ? 1 : 0,
              reportedBy: cf.reportedBy ?? null,
              accepted: cf.accepted ? 1 : 0,
              evidence: cf.evidence,
              progress: cf.progress,
              assignedToday: cf.assignedToday ? 1 : 0,
              crimeJson: JSON.stringify(crime),
              createdAtMinute: fu.atMinute,
              lastUpdatedMinute: fu.atMinute,
              solvedAtMinute: cf.solvedAtMinute ?? null,
              note: cf.note,
            });
          }
          for (const f of list) if (f.crime.id === fu.crime.id) f.caseId = caseId;
          const reportText =
            disposition.reportedBy === "victim"
              ? `${fu.victimName}报了警：${crime.label}。${disposition.note}`
              : `有人报了警：${crime.label}。${disposition.note}`;
          await notifyRow(ctx, saveId, "police", reportText, "police");
          notices.push(reportText);
        }
      }
    }

    if (changed) {
      flags.followUps = list;
      await db
        .update(schema.npcStates)
        .set({ flags: JSON.stringify(flags), updatedAt: Date.now() })
        .where(and(eq(schema.npcStates.id, row.id), eq(schema.npcStates.saveId, saveId)));
    }
  }
  return notices;
}
