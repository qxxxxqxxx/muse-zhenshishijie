/**
 * 记忆胶囊的校验与模板。
 * 记忆分两半：程序写事实（facts，永远准确）+ AI 写一句短句（可为空，超时用模板句）。
 * AI 的句子必须与事实一致，否则拒收、退回模板句。
 */
import type { MemoryRecord } from "./types.ts";

export function templateMemoryText(record: Pick<MemoryRecord, "text">): string {
  return record.text.replace(/\{anchor\}/g, "那处地方");
}

function collectNumbers(value: unknown, out: Set<string>): void {
  if (typeof value === "number" && Number.isFinite(value)) {
    out.add(String(Math.round(value)));
    return;
  }
  if (typeof value === "string") {
    for (const m of value.match(/\d+/g) ?? []) out.add(m);
    return;
  }
  if (Array.isArray(value)) {
    for (const v of value) collectNumbers(v, out);
    return;
  }
  if (value && typeof value === "object") {
    for (const v of Object.values(value as Record<string, unknown>)) collectNumbers(v, out);
  }
}

/**
 * 校验 AI 写的记忆短句。不通过就让调用方用程序模板句（绝不丢记忆事实）。
 */
export function validateMemorySentence(
  sentence: string,
  record: Pick<MemoryRecord, "facts" | "awareness" | "kind" | "text">,
): { ok: boolean; text: string; reason?: string } {
  const s = sentence.trim().replace(/\s+/g, " ");
  const fallback = templateMemoryText(record);
  if (s.length === 0) return { ok: false, text: fallback, reason: "空句" };
  if (s.length > 60) return { ok: false, text: fallback, reason: "过长" };

  // 1) 数字必须来自事实（防止 AI 写“她记得被抢了五千”）
  const allowed = new Set<string>();
  collectNumbers(record.facts, allowed);
  for (const m of s.match(/\d+/g) ?? []) {
    if (!allowed.has(m)) return { ok: false, text: fallback, reason: `数字 ${m} 与事实不符` };
  }

  // 2) 知情边界：不是全程清醒，就不能写“认出你/看见你的脸/记得你的名字”
  if (record.awareness !== "full") {
    const by = String((record.facts as Record<string, unknown>).by ?? "");
    if (by && s.includes(by)) return { ok: false, text: fallback, reason: "写到了不该知道的身份" };
    if (/看见你的脸|认出你|认出是你|是你干的|是你抢的|记得你的名字|你的名字/.test(s)) {
      return { ok: false, text: fallback, reason: "写到了不该知道的细节" };
    }
  }

  // 3) 与事实相反的“和解/没发生”类表述
  if (record.kind === "robbery" && /原谅|谢谢你|还给你|没被抢|笑着/.test(s)) {
    return { ok: false, text: fallback, reason: "与抢劫事实矛盾" };
  }
  if (record.kind === "assault" && /没受伤|毫发无伤|没事人/.test(s)) {
    return { ok: false, text: fallback, reason: "与袭击事实矛盾" };
  }
  return { ok: true, text: s };
}

/** 拼进 AI 请求 payload 的记忆摘要（最多 5 条，短） */
export function formatMemoriesForPrompt(memories: MemoryRecord[], limit = 5): string[] {
  return memories
    .slice()
    .sort((a, b) => b.importance - a.importance || b.minute - a.minute)
    .slice(0, limit)
    .map((m) => m.text);
}
