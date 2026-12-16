/**
 * 回合制战斗引擎（Wave 13）：纯函数、种子确定性、可序列化落库回放。
 * 数值全代码结算：攻击=派生攻击-对方防御（保底 1）再乘伤害系数；
 * AI 只负责事后演出文本，永不改战斗数值。
 */
import { clamp, hash32 } from "./rng.ts";
import { derivedOf, type FiveStats } from "./stats.ts";

export type CombatKind = "assault" | "robbery" | "defense";
export type CombatActionKind =
  | "attack"
  | "heavy"
  | "block"
  | "dodge"
  | "intimidate"
  | "disarm"
  | "flee";
export type CombatOutcome =
  | "ongoing"
  | "victory"
  | "defeat"
  | "fled"
  | "enemy_fled"
  | "draw";

export const COMBAT_SKILLS: Array<{
  kind: CombatActionKind;
  label: string;
  energyCost: number;
  desc: string;
}> = [
  { kind: "attack", label: "普通攻击", energyCost: 5, desc: "稳扎稳打的一击" },
  { kind: "heavy", label: "重击", energyCost: 18, desc: "高伤低命中，可能眩晕" },
  { kind: "block", label: "格挡", energyCost: 0, desc: "本回合减伤并回精力" },
  { kind: "dodge", label: "闪避", energyCost: 8, desc: "本回合对方命中大降" },
  { kind: "intimidate", label: "威慑", energyCost: 6, desc: "魅力判定，可能吓退对方" },
  { kind: "disarm", label: "夺械", energyCost: 12, desc: "缴下对方武器" },
  { kind: "flee", label: "逃跑", energyCost: 8, desc: "敏捷判定脱离战斗" },
];

export const SKILL_ENERGY: Record<CombatActionKind, number> = Object.fromEntries(
  COMBAT_SKILLS.map((s) => [s.kind, s.energyCost]),
) as Record<CombatActionKind, number>;

/** 伤害系数：基础伤害 max(1, 攻击-防御) 乘此系数，避免十几回合拉锯 */
export const DAMAGE_FACTOR = 1.5;
export const MAX_ENEMIES = 3;
export const MAX_ROUNDS = 30;

export interface CombatantInput {
  id: string;
  name: string;
  isPlayer?: boolean;
  age?: number;
  title?: string;
  avatarId?: string;
  glow?: "green" | "blue" | "gold" | null;
  stats: FiveStats;
  weaponAttack?: number;
  armorDefense?: number;
  weaponName?: string;
  contrabandWeapon?: boolean;
  /** 玩家当前精力 0–100；NPC 不传按体质派生 */
  energy?: number;
  /** brave 强硬 / normal 普通 / coward 胆小，影响 NPC AI */
  personality?: "brave" | "normal" | "coward";
  cash?: number;
}

export interface Combatant {
  id: string;
  name: string;
  isPlayer: boolean;
  age: number;
  title: string;
  avatarId: string;
  glow: "green" | "blue" | "gold" | null;
  stats: FiveStats;
  attack: number;
  defense: number;
  weaponAttack: number;
  weaponName: string;
  contrabandWeapon: boolean;
  maxHp: number;
  hp: number;
  maxEnergy: number;
  energy: number;
  personality: "brave" | "normal" | "coward";
  cash: number;
  stunTurns: number;
  bleedTurns: number;
  blocking: boolean;
  dodging: boolean;
  disarmed: boolean;
  fled: boolean;
  unconscious: boolean;
  damageDealt: number;
  damageTaken: number;
}

export interface CombatLogEntry {
  round: number;
  actorId: string;
  actorName: string;
  action: CombatActionKind | "bleed" | "stun" | "system";
  targetId: string;
  targetName: string;
  hit: boolean;
  crit: boolean;
  damage: number;
  text: string;
}

export interface CombatState {
  id: string;
  kind: CombatKind;
  sceneId: string;
  sceneName: string;
  districtId: string;
  startedMinute: number;
  seed: string;
  rngState: number;
  round: number;
  phase: "active" | "finished";
  outcome: CombatOutcome;
  combatants: Combatant[];
  /** 按敏捷降序的行动顺序（combatant id） */
  turnOrder: string[];
  log: CombatLogEntry[];
  /** 抢劫胜利结算的现金（结算时由 actions 写入，引擎只算 lootCash 候选） */
  lootCash: number;
  settled: boolean;
  settlementText: string;
  policeNote: string;
  injuryLabel: string;
}

function nextRandom(state: CombatState): number {
  // mulberry32 单步，状态存 state.rngState，可落库续打/回放
  let t = (state.rngState = (state.rngState + 0x6d2b79f5) >>> 0);
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

function makeCombatant(input: CombatantInput): Combatant {
  const weaponAttack = Math.max(0, input.weaponAttack ?? 0);
  const derived = derivedOf(input.stats, weaponAttack, input.armorDefense ?? 0);
  // 战斗生命：派生上限的约六成，控制回合数在 4–8 回合
  const maxHp = Math.round(derived.maxHp * 0.6);
  const maxEnergy = 100;
  return {
    id: input.id,
    name: input.name,
    isPlayer: input.isPlayer === true,
    age: input.age ?? 30,
    title: input.title ?? "",
    avatarId: input.avatarId ?? "",
    glow: input.glow ?? null,
    stats: { ...input.stats },
    attack: derived.attack,
    defense: derived.defense,
    weaponAttack,
    weaponName: input.weaponName ?? "",
    contrabandWeapon: input.contrabandWeapon === true,
    maxHp,
    hp: maxHp,
    maxEnergy,
    energy: clamp(Math.round(input.energy ?? 55 + input.stats.constitution * 0.45), 10, 100),
    personality: input.personality ?? "normal",
    cash: Math.max(0, Math.round(input.cash ?? 0)),
    stunTurns: 0,
    bleedTurns: 0,
    blocking: false,
    dodging: false,
    disarmed: false,
    fled: false,
    unconscious: false,
    damageDealt: 0,
    damageTaken: 0,
  };
}

export interface CreateCombatInput {
  id: string;
  kind: CombatKind;
  sceneId: string;
  sceneName: string;
  districtId: string;
  startedMinute: number;
  seed: string;
  player: CombatantInput;
  enemies: CombatantInput[];
}

export function createCombat(input: CreateCombatInput): CombatState {
  const enemies = input.enemies.slice(0, MAX_ENEMIES);
  if (enemies.length === 0) throw new Error("战斗至少需要一个对手。");
  for (const e of enemies) {
    if ((e.age ?? 30) < 18) throw new Error("不能对未成年人动手。");
  }
  const combatants = [makeCombatant({ ...input.player, isPlayer: true }), ...enemies.map(makeCombatant)];
  const turnOrder = [...combatants]
    .sort((a, b) => b.stats.agility - a.stats.agility || (a.isPlayer ? -1 : b.isPlayer ? 1 : a.id.localeCompare(b.id)))
    .map((c) => c.id);
  const kindText = input.kind === "robbery" ? "抢劫" : input.kind === "defense" ? "自卫反击" : "冲突";
  return {
    id: input.id,
    kind: input.kind,
    sceneId: input.sceneId,
    sceneName: input.sceneName,
    districtId: input.districtId,
    startedMinute: input.startedMinute,
    seed: input.seed,
    rngState: hash32(input.seed) || 0x9e3779b9,
    round: 1,
    phase: "active",
    outcome: "ongoing",
    combatants,
    turnOrder,
    log: [
      {
        round: 1,
        actorId: "system",
        actorName: "",
        action: "system",
        targetId: "",
        targetName: "",
        hit: false,
        crit: false,
        damage: 0,
        text: `${kindText}爆发：${combatants[0]!.name} 对上 ${enemies.map((e) => e.name).join("、")}。先手顺序：${turnOrder
          .map((id) => combatants.find((c) => c.id === id)!.name)
          .join(" → ")}。`,
      },
    ],
    lootCash: 0,
    settled: false,
    settlementText: "",
    policeNote: "",
    injuryLabel: "",
  };
}

export function playerOf(state: CombatState): Combatant {
  return state.combatants.find((c) => c.isPlayer)!;
}

export function aliveEnemies(state: CombatState): Combatant[] {
  return state.combatants.filter((c) => !c.isPlayer && !c.unconscious && !c.fled && c.hp > 0);
}

function isDown(c: Combatant): boolean {
  return c.unconscious || c.fled || c.hp <= 0;
}

function checkEnd(state: CombatState): boolean {
  const player = playerOf(state);
  if (player.fled) {
    state.phase = "finished";
    state.outcome = "fled";
    return true;
  }
  if (player.unconscious || player.hp <= 0) {
    state.phase = "finished";
    state.outcome = "defeat";
    return true;
  }
  const enemies = state.combatants.filter((c) => !c.isPlayer);
  if (enemies.every((c) => c.unconscious || c.hp <= 0)) {
    state.phase = "finished";
    state.outcome = "victory";
    state.lootCash = state.kind === "robbery" ? enemies.reduce((s, c) => s + c.cash, 0) : 0;
    return true;
  }
  if (enemies.every((c) => isDown(c))) {
    state.phase = "finished";
    state.outcome = "enemy_fled";
    // 抢劫时对方吓跑/逃走，慌乱中掉下部分现金
    state.lootCash =
      state.kind === "robbery" ? Math.floor(enemies.reduce((s, c) => s + c.cash, 0) * 0.4) : 0;
    return true;
  }
  if (state.round > MAX_ROUNDS) {
    state.phase = "finished";
    state.outcome = "draw";
    return true;
  }
  return false;
}

function log(state: CombatState, entry: Omit<CombatLogEntry, "round">) {
  state.log.push({ round: state.round, ...entry });
}

function applyDamage(state: CombatState, attacker: Combatant, target: Combatant, raw: number): number {
  let dmg = Math.max(1, Math.round(raw));
  if (target.blocking) dmg = Math.max(1, Math.round(dmg * 0.45));
  target.hp = Math.max(0, target.hp - dmg);
  target.damageTaken += dmg;
  attacker.damageDealt += dmg;
  if (target.hp <= 0) target.unconscious = true;
  void state;
  return dmg;
}

function strike(
  state: CombatState,
  actor: Combatant,
  target: Combatant,
  heavy: boolean,
): void {
  const agiDiff = actor.stats.agility - target.stats.agility;
  let hitChance = clamp(0.78 + agiDiff * 0.004, 0.45, 0.95);
  if (heavy) hitChance -= 0.18;
  if (target.dodging) hitChance -= 0.35;
  hitChance = clamp(hitChance, 0.1, 0.97);
  const label = heavy ? "重击" : "攻击";
  if (nextRandom(state) >= hitChance) {
    log(state, {
      actorId: actor.id, actorName: actor.name, action: heavy ? "heavy" : "attack",
      targetId: target.id, targetName: target.name, hit: false, crit: false, damage: 0,
      text: `${actor.name}${heavy ? "抡圆了重击" : "出手攻击"}，被${target.name}躲开了。`,
    });
    return;
  }
  const critChance = clamp(0.08 + agiDiff * 0.001, 0.03, 0.2);
  const crit = nextRandom(state) < critChance;
  const base = Math.max(1, actor.attack - target.defense);
  const variance = 0.85 + nextRandom(state) * 0.3;
  let raw = base * DAMAGE_FACTOR * variance * (heavy ? 1.7 : 1) * (crit ? 1.6 : 1);
  const dmg = applyDamage(state, actor, target, raw);
  let extra = "";
  if (target.unconscious) extra = `，${target.name}倒下了`;
  else if (heavy && (crit || nextRandom(state) < 0.3)) {
    target.stunTurns = Math.max(target.stunTurns, 1);
    extra = `，${target.name}被打懵了（眩晕）`;
  } else if (actor.weaponAttack >= 9 && nextRandom(state) < 0.25) {
    target.bleedTurns = Math.max(target.bleedTurns, 3);
    extra = `，${target.name}伤口在流血`;
  }
  log(state, {
    actorId: actor.id, actorName: actor.name, action: heavy ? "heavy" : "attack",
    targetId: target.id, targetName: target.name, hit: true, crit, damage: dmg,
    text: `${actor.name}${actor.weaponName && !actor.disarmed ? `挥着${actor.weaponName}` : ""}${label}${target.name}${crit ? "（暴击！）" : ""}，造成 ${dmg} 点伤害${target.blocking ? "（被格挡削减）" : ""}${extra}。`,
  });
  void raw;
}

function performAction(
  state: CombatState,
  actor: Combatant,
  action: CombatActionKind,
  target: Combatant | null,
): void {
  const cost = SKILL_ENERGY[action];
  if (actor.energy < cost) {
    // 精力不足自动降级为普通攻击（普通攻击也付不起则格挡喘息）
    action = actor.energy >= SKILL_ENERGY.attack ? "attack" : "block";
  }
  actor.energy = clamp(actor.energy - SKILL_ENERGY[action], 0, actor.maxEnergy);

  if (action === "block") {
    actor.blocking = true;
    actor.energy = clamp(actor.energy + 10, 0, actor.maxEnergy);
    log(state, {
      actorId: actor.id, actorName: actor.name, action, targetId: actor.id, targetName: actor.name,
      hit: false, crit: false, damage: 0,
      text: `${actor.name}架起格挡，喘了口气（精力恢复）。`,
    });
    return;
  }
  if (action === "dodge") {
    actor.dodging = true;
    log(state, {
      actorId: actor.id, actorName: actor.name, action, targetId: actor.id, targetName: actor.name,
      hit: false, crit: false, damage: 0,
      text: `${actor.name}压低重心游走，盯着对方的动作。`,
    });
    return;
  }
  if (action === "flee") {
    const opponents = state.combatants.filter((c) => c.isPlayer !== actor.isPlayer && !isDown(c));
    const fastest = Math.max(0, ...opponents.map((c) => c.stats.agility));
    const chance = clamp(0.45 + (actor.stats.agility - fastest) * 0.008 + (actor.hp / actor.maxHp < 0.3 ? 0.1 : 0), 0.15, 0.9);
    if (nextRandom(state) < chance) {
      actor.fled = true;
      log(state, {
        actorId: actor.id, actorName: actor.name, action, targetId: "", targetName: "",
        hit: true, crit: false, damage: 0,
        text: `${actor.name}虚晃一招，掉头跑掉了。`,
      });
    } else {
      log(state, {
        actorId: actor.id, actorName: actor.name, action, targetId: "", targetName: "",
        hit: false, crit: false, damage: 0,
        text: `${actor.name}想跑，被堵了回来。`,
      });
    }
    return;
  }
  if (!target || isDown(target)) return;

  if (action === "attack" || action === "heavy") {
    strike(state, actor, target, action === "heavy");
    return;
  }
  if (action === "intimidate") {
    const hpFactor = 1 - target.hp / target.maxHp;
    const chance = clamp(
      0.22 + (actor.stats.charm - target.stats.constitution) * 0.006 + hpFactor * 0.35 +
        (actor.weaponAttack >= 9 ? 0.12 : 0) - (target.personality === "brave" ? 0.2 : target.personality === "coward" ? -0.15 : 0),
      0.05,
      0.85,
    );
    if (nextRandom(state) < chance) {
      target.fled = true;
      log(state, {
        actorId: actor.id, actorName: actor.name, action, targetId: target.id, targetName: target.name,
        hit: true, crit: false, damage: 0,
        text: `${actor.name}厉声威慑，${target.name}脸色发白，扭头跑了。`,
      });
    } else {
      log(state, {
        actorId: actor.id, actorName: actor.name, action, targetId: target.id, targetName: target.name,
        hit: false, crit: false, damage: 0,
        text: `${actor.name}出言威慑，${target.name}咬着牙没退。`,
      });
    }
    return;
  }
  if (action === "disarm") {
    if (target.weaponAttack <= 0 || target.disarmed) {
      log(state, {
        actorId: actor.id, actorName: actor.name, action, targetId: target.id, targetName: target.name,
        hit: false, crit: false, damage: 0,
        text: `${actor.name}想夺械，可${target.name}手里没家伙。`,
      });
      return;
    }
    const chance = clamp(0.42 + (actor.stats.agility - target.stats.agility) * 0.006 + (actor.stats.strength - target.stats.strength) * 0.003, 0.15, 0.85);
    if (nextRandom(state) < chance) {
      const weaponName = target.weaponName || "武器";
      target.attack = Math.max(1, target.attack - target.weaponAttack);
      target.weaponAttack = 0;
      target.disarmed = true;
      log(state, {
        actorId: actor.id, actorName: actor.name, action, targetId: target.id, targetName: target.name,
        hit: true, crit: false, damage: 0,
        text: `${actor.name}扣住手腕一拧，${target.name}的${weaponName}脱手飞了出去。`,
      });
    } else {
      log(state, {
        actorId: actor.id, actorName: actor.name, action, targetId: target.id, targetName: target.name,
        hit: false, crit: false, damage: 0,
        text: `${actor.name}伸手夺械，被${target.name}挣开了。`,
      });
    }
  }
}

/** NPC AI：弱势逃跑、优势重击、低血格挡、偶尔夺械/威慑。 */
export function npcChooseAction(state: CombatState, npc: Combatant): { action: CombatActionKind; targetId: string } {
  const player = playerOf(state);
  const hpRatio = npc.hp / npc.maxHp;
  const allies = aliveEnemies(state).length;
  const roll = nextRandom(state);
  if (hpRatio < 0.25 && npc.personality !== "brave" && roll < (npc.personality === "coward" ? 0.75 : 0.45)) {
    return { action: "flee", targetId: player.id };
  }
  if (hpRatio < 0.35 && roll < 0.25) return { action: "block", targetId: npc.id };
  if (player.weaponAttack >= 9 && !player.disarmed && roll < 0.14 && npc.energy >= SKILL_ENERGY.disarm) {
    return { action: "disarm", targetId: player.id };
  }
  const advantage = npc.attack + allies * 6 - player.defense;
  if (npc.energy >= SKILL_ENERGY.heavy && (advantage > 14 || player.blocking) && roll < 0.45) {
    return { action: "heavy", targetId: player.id };
  }
  if (roll > 0.93 && npc.stats.charm > player.stats.constitution) {
    return { action: "intimidate", targetId: player.id };
  }
  if (roll > 0.86) return { action: "dodge", targetId: npc.id };
  return { action: "attack", targetId: player.id };
}

export interface PlayerCombatChoice {
  action: CombatActionKind;
  targetId?: string;
}

/**
 * 推进一回合：全体按先手顺序行动（玩家用所选技能，NPC 走 AI），
 * 回合开始结算流血，眩晕跳过行动。返回新状态（不改入参）。
 */
export function combatRound(prev: CombatState, choice: PlayerCombatChoice): CombatState {
  const state: CombatState = JSON.parse(JSON.stringify(prev)) as CombatState;
  if (state.phase !== "active") return state;

  // 回合开始：清上一回合的格挡/闪避姿态，结算流血
  for (const c of state.combatants) {
    c.blocking = false;
    c.dodging = false;
  }
  for (const c of state.combatants) {
    if (isDown(c) || c.bleedTurns <= 0) continue;
    c.bleedTurns -= 1;
    const dmg = 4;
    c.hp = Math.max(0, c.hp - dmg);
    c.damageTaken += dmg;
    if (c.hp <= 0) c.unconscious = true;
    log(state, {
      actorId: c.id, actorName: c.name, action: "bleed", targetId: c.id, targetName: c.name,
      hit: true, crit: false, damage: dmg,
      text: `${c.name}伤口流血，损失 ${dmg} 点生命${c.unconscious ? "，撑不住倒下了" : ""}。`,
    });
  }
  if (checkEnd(state)) return state;

  for (const id of state.turnOrder) {
    const actor = state.combatants.find((c) => c.id === id)!;
    if (isDown(actor)) continue;
    if (checkEnd(state)) break;
    if (actor.stunTurns > 0) {
      actor.stunTurns -= 1;
      log(state, {
        actorId: actor.id, actorName: actor.name, action: "stun", targetId: actor.id, targetName: actor.name,
        hit: false, crit: false, damage: 0,
        text: `${actor.name}头晕目眩，这一回合动不了。`,
      });
      continue;
    }
    if (actor.isPlayer) {
      const enemies = aliveEnemies(state);
      const target =
        enemies.find((c) => c.id === choice.targetId) ?? enemies[0] ?? null;
      performAction(state, actor, choice.action, target);
    } else {
      const npcChoice = npcChooseAction(state, actor);
      const target = state.combatants.find((c) => c.id === npcChoice.targetId) ?? playerOf(state);
      performAction(state, actor, npcChoice.action, target);
    }
    if (checkEnd(state)) break;
  }

  if (state.phase === "active") {
    state.round += 1;
    checkEnd(state);
  }
  return state;
}

/** 归一化落库的战斗状态；坏数据返回 null（旧存档无 combat 字段同样 null）。 */
export function normalizeCombatState(raw: unknown): CombatState | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const s = raw as Partial<CombatState>;
  if (typeof s.id !== "string" || !Array.isArray(s.combatants) || s.combatants.length < 2) return null;
  if (!s.combatants.some((c) => c && c.isPlayer)) return null;
  return s as CombatState;
}

// ---------------------------------------------------------------------------
// 伤势（战斗后果）：轻伤/重伤/骨折，影响工作效率/移动耗时/精力恢复
// ---------------------------------------------------------------------------

export type InjuryGrade = "none" | "light" | "serious" | "fracture";

export interface InjuryState {
  grade: Exclude<InjuryGrade, "none">;
  label: string;
  sinceDay: number;
  /** 自然恢复到的 dayIndex（跨过该日 0 点痊愈） */
  recoverDay: number;
  workFactor: number;
  moveFactor: number;
  energyRecoveryFactor: number;
  treatCost: number;
  treatMinutes: number;
}

export const INJURY_TABLE: Record<
  Exclude<InjuryGrade, "none">,
  { label: string; days: number; workFactor: number; moveFactor: number; energyRecoveryFactor: number; treatCost: number; treatMinutes: number }
> = {
  light: { label: "轻伤", days: 2, workFactor: 0.85, moveFactor: 1.1, energyRecoveryFactor: 0.9, treatCost: 120, treatMinutes: 45 },
  serious: { label: "重伤", days: 5, workFactor: 0.6, moveFactor: 1.3, energyRecoveryFactor: 0.7, treatCost: 650, treatMinutes: 150 },
  fracture: { label: "骨折", days: 10, workFactor: 0.4, moveFactor: 1.6, energyRecoveryFactor: 0.55, treatCost: 1800, treatMinutes: 300 },
};

/** 按战斗后剩余生命比例+承受伤害定伤级（确定性，不掷骰）。 */
export function injuryGradeOf(hpRatio: number, damageTaken: number, defeated: boolean): InjuryGrade {
  if (defeated || hpRatio <= 0.12) return damageTaken >= 70 ? "fracture" : "serious";
  if (hpRatio <= 0.3 || damageTaken >= 55) return "serious";
  if (hpRatio <= 0.62 || damageTaken >= 25) return "light";
  return "none";
}

export function makeInjury(grade: Exclude<InjuryGrade, "none">, sinceDay: number): InjuryState {
  const t = INJURY_TABLE[grade];
  return {
    grade,
    label: t.label,
    sinceDay,
    recoverDay: sinceDay + t.days,
    workFactor: t.workFactor,
    moveFactor: t.moveFactor,
    energyRecoveryFactor: t.energyRecoveryFactor,
    treatCost: t.treatCost,
    treatMinutes: t.treatMinutes,
  };
}

const GRADE_RANK: Record<InjuryGrade, number> = { none: 0, light: 1, serious: 2, fracture: 3 };

/** 新伤与旧伤取重者，恢复日取晚者。 */
export function mergeInjury(oldInjury: InjuryState | null, next: InjuryState): InjuryState {
  if (!oldInjury) return next;
  const heavier = GRADE_RANK[next.grade] >= GRADE_RANK[oldInjury.grade] ? next : oldInjury;
  return { ...heavier, recoverDay: Math.max(oldInjury.recoverDay, next.recoverDay) };
}

export function normalizeInjury(raw: unknown): InjuryState | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const o = raw as Record<string, unknown>;
  const grade = o.grade;
  if (grade !== "light" && grade !== "serious" && grade !== "fracture") return null;
  const sinceDay = typeof o.sinceDay === "number" ? o.sinceDay : 0;
  const base = makeInjury(grade, sinceDay);
  return {
    ...base,
    recoverDay: typeof o.recoverDay === "number" ? o.recoverDay : base.recoverDay,
  };
}

/** 跨天自然恢复：dayIndex >= recoverDay 则痊愈返回 null。 */
export function injuryAfterDay(injury: InjuryState | null, day: number): InjuryState | null {
  if (!injury) return null;
  return day >= injury.recoverDay ? null : injury;
}

export function isHospitalSceneType(sceneType: string): boolean {
  return sceneType === "hospital";
}
