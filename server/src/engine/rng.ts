/**
 * 确定性随机工具。
 * 世界生成 / 日程 / 场景人数等用「种子哈希」保持可复现；
 * 玩家驱动的剧情判定由服务端掷骰后把结果写进 story_turns，同样可复盘。
 * 不依赖任何第三方库。
 */

/** FNV-1a 32-bit 字符串哈希 */
export function hash32(input: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** 把任意段 key 混成一个 32-bit 整数（同输入必同输出） */
export function mix32(seed: string | number, ...parts: Array<string | number>): number {
  // 与旧版 join("|") 后 FNV-1a 完全同输出，但不分配中间数组/字符串（索引构建热路径）。
  let h = 2166136261 >>> 0;
  const seedStr = String(seed);
  for (let i = 0; i < seedStr.length; i += 1) {
    h ^= seedStr.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  for (const part of parts) {
    h ^= 124; // "|"
    h = Math.imul(h, 16777619);
    const partStr = String(part);
    for (let i = 0; i < partStr.length; i += 1) {
      h ^= partStr.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
  }
  h = h >>> 0;
  h ^= h >>> 16;
  h = Math.imul(h, 0x7feb352d);
  h ^= h >>> 15;
  h = Math.imul(h, 0x846ca68b);
  h ^= h >>> 16;
  return h >>> 0;
}

/** 0 <= x < 1 的确定性随机数 */
export function seededRandom(seed: string | number, ...parts: Array<string | number>): number {
  return mix32(seed, ...parts) / 4294967296;
}

/**
 * Mulberry32 序列随机数发生器（用于一次剧情回合里的多处小随机）。
 * 状态可由 seed + cursor 复现，便于把掷骰写进回合日志后回放。
 */
export class Rng {
  readonly seed: number;
  private state: number;
  cursor = 0;

  constructor(seed: string | number = 1) {
    this.seed = typeof seed === "number" ? seed >>> 0 : hash32(seed);
    this.state = this.seed || 0x9e3779b9;
  }

  /** 0 <= x < 1 */
  next(): number {
    this.cursor += 1;
    let t = (this.state += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  /** 闭区间 [min, max] 整数 */
  int(min: number, max: number): number {
    if (max < min) return min;
    return min + Math.floor(this.next() * (max - min + 1));
  }

  /** 1..100 的 d100 */
  d100(): number {
    return this.int(1, 100);
  }

  chance(p: number): boolean {
    return this.next() < p;
  }

  pick<T>(items: readonly T[]): T {
    if (items.length === 0) throw new Error("Rng.pick: empty list");
    return items[Math.floor(this.next() * items.length)] as T;
  }
}

export function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

/** 配置表校验和：FNV-1a 链式哈希（生成器与运行时复算一致，Wave 45 名单用） */
export function checksumOf(text: string): string {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < text.length; i += 1) {
    h ^= text.charCodeAt(i) & 0xff;
    h = Math.imul(h, 16777619);
    h ^= text.charCodeAt(i) >> 8;
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(16).padStart(8, "0");
}
