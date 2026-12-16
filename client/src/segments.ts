/** 解析 AI 返回的 Galgame 分段剧本：每段可带说话人前缀 【她】/【她·情绪】/【你】/【旁白】 */

export interface StorySegment {
  speaker: "npc" | "player" | "narrator";
  emotion?: string;
  text: string;
}

const SEGMENT_RE = /^【([^】]{1,16})】\s*([\s\S]+)$/;

export function parseSegment(raw: string, npcName: string): StorySegment {
  const page = raw.trim();
  const m = SEGMENT_RE.exec(page);
  if (!m) return { speaker: "narrator", text: page };
  const label = (m[1] ?? "").trim();
  const text = (m[2] ?? "").trim();
  const parts = label.split(/[·|｜:：]/);
  const who = (parts[0] ?? "").trim();
  const emotion = parts.slice(1).join(" ").trim() || undefined;

  let speaker: StorySegment["speaker"] | null = null;
  if (who === "她" || who === "他" || who === "NPC" || who === npcName) speaker = "npc";
  else if (who === "你" || who === "玩家") speaker = "player";
  else if (who === "旁白") speaker = "narrator";
  if (!speaker) return { speaker: "narrator", text: page };
  if (!text) return { speaker, text: "……" };
  return emotion ? { speaker, emotion, text } : { speaker, text };
}

export function parseSegments(pages: string[], npcName: string): StorySegment[] {
  const out: StorySegment[] = [];
  for (const page of pages) {
    if (typeof page !== "string" || !page.trim()) continue;
    out.push(parseSegment(page, npcName));
  }
  if (out.length === 0) out.push({ speaker: "narrator", text: "……" });
  return out;
}

export function buildTurnSegments(playerText: string, pages: string[], npcName: string): StorySegment[] {
  const out: StorySegment[] = [];
  if (playerText.trim()) out.push({ speaker: "player", text: playerText.trim() });
  out.push(...parseSegments(pages, npcName));
  return out;
}
