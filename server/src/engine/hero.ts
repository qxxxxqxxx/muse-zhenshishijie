/**
 * 主角形象（Wave 22）：10 种透明立绘 + 90 背景，存玩家 flags
 * heroSpriteId/heroBgId。新档/旧档未设置一律默认普通人 + 种子随机背景，不留空。
 */
import { DEFAULT_HERO_SPRITE_ID, HERO_LOOKS } from "../content/heroManifest.ts";
import { bgIdOf } from "./npc/profile.ts";

export interface HeroLook {
  heroSpriteId: string;
  heroBgId: string;
  heroLabel: string;
}

export function isHeroSpriteId(id: unknown): id is string {
  return typeof id === "string" && HERO_LOOKS.some((h) => h.id === id);
}

export function isHeroBgId(id: unknown): id is string {
  return typeof id === "string" && /^bg_(0[1-9]|[1-8][0-9]|90)$/.test(id);
}

/** 读 flags 形象，非法/缺失回退默认（普通人 + 种子随机背景，同一存档固定） */
export function heroLookOf(flags: Record<string, unknown>, seed: string): HeroLook {
  const heroSpriteId = isHeroSpriteId(flags.heroSpriteId) ? flags.heroSpriteId : DEFAULT_HERO_SPRITE_ID;
  const heroBgId = isHeroBgId(flags.heroBgId) ? flags.heroBgId : bgIdOf(seed, "hero");
  const heroLabel = HERO_LOOKS.find((h) => h.id === heroSpriteId)?.label ?? "普通人";
  return { heroSpriteId, heroBgId, heroLabel };
}

/** 新档默认 flags 片段 */
export function defaultHeroFlags(seed: string): { heroSpriteId: string; heroBgId: string } {
  return { heroSpriteId: DEFAULT_HERO_SPRITE_ID, heroBgId: bgIdOf(seed, "hero") };
}
