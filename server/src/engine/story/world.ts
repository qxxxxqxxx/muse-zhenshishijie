/**
 * 剧情现场构建器：由真实世界配置（场景锚点 / 物件 / 居民档案）生成 StoryState，
 * 取代写死的 demo 现场。退出剧情时按锚点 sceneId 落回最近的真实地图场景。
 */
import {
  ANCHORS,
  ANCHOR_OBJECTS,
  SCENES,
  reachableAreas,
  type AnchorDef,
} from "../../content/world.ts";
import { ITEMS, inventoryObjectId } from "../../content/items.ts";
import type { NpcProfile } from "../npc/profile.ts";
import type {
  NpcRuntime,
  PlayerRuntime,
  StoryAnchor,
  StoryState,
  WorldObject,
} from "./types.ts";

export interface PlayerSeed {
  name: string;
  money: number;
  inventory: string[];
  stats: PlayerRuntime["stats"];
  injuries?: string[];
}

export interface BuildStoryInput {
  seed: string;
  minute: number;
  districtId: string;
  player: PlayerSeed;
  startAnchorId: string;
  target: NpcProfile;
  others?: NpcProfile[];
}

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

/** 场景 → 起始锚点（显式指定则校验属于该场景，否则取默认锚点） */
export function resolveStartAnchor(sceneId: string, anchorId?: string): string | null {
  if (anchorId && ANCHORS[anchorId]?.sceneId === sceneId) return anchorId;
  const scene = SCENES[sceneId];
  if (scene && ANCHORS[scene.defaultAnchorId]) return scene.defaultAnchorId;
  const found = Object.values(ANCHORS).find((a) => a.sceneId === sceneId);
  return found ? found.id : null;
}

export function sceneName(sceneId: string): string {
  return SCENES[sceneId]?.name ?? sceneId;
}

export function anchorName(anchorId: string): string {
  return ANCHORS[anchorId]?.name ?? anchorId;
}

function toStoryAnchor(def: AnchorDef): StoryAnchor {
  const anchor: StoryAnchor = {
    id: def.id,
    name: def.name,
    sceneId: def.sceneId,
    areaId: def.areaId,
    tags: [...def.tags],
    indoor: def.indoor,
    private: def.private,
    lighting: def.lighting,
  };
  if (def.aliases) anchor.aliases = [...def.aliases];
  if (def.parentId) anchor.parentId = def.parentId;
  return anchor;
}

function toNpcRuntime(profile: NpcProfile, loc: string, routeTo: string | null): NpcRuntime {
  return {
    id: profile.id,
    name: profile.name,
    age: profile.age,
    gender: profile.gender,
    title: profile.title,
    tags: [...profile.tags],
    stats: { ...profile.stats },
    cash: profile.cash,
    loc,
    condition: {
      conscious: true,
      restrained: false,
      hidden: false,
      carriedBy: null,
      wakeAtMinute: null,
    },
    routeTo,
    appearanceScore: profile.appearanceScore,
  };
}

function buildInventoryObjects(itemIds: string[]): { objects: WorldObject[]; ids: string[] } {
  const objects: WorldObject[] = [];
  const ids: string[] = [];
  for (const itemId of itemIds) {
    const id = inventoryObjectId(itemId);
    if (ids.includes(id)) continue;
    const def = ITEMS[itemId];
    const obj: WorldObject = def
      ? {
          id,
          name: def.name,
          type: def.type,
          tags: [...def.tags],
          state: {},
          carriedBy: "player",
        }
      : { id, name: itemId, type: "misc", tags: ["可拿"], state: {}, carriedBy: "player" };
    if (def?.aliases) obj.aliases = [...def.aliases];
    objects.push(obj);
    ids.push(id);
  }
  return { objects, ids };
}

/**
 * 构建一次剧情会话的现场。
 * - 包含起始锚点所在街区（areaId）以及可步行互达街区的全部锚点与物件；
 * - 玩家携带的背包物品映射成可交互物件（如折叠刀 → 武器标签）；
 * - 目标 NPC 站在起始锚点；其余人员（同场景路人）可选参与。
 */
export function buildStoryState(input: BuildStoryInput): StoryState {
  const startDef = ANCHORS[input.startAnchorId];
  if (!startDef) throw new Error(`buildStoryState: 未知锚点 ${input.startAnchorId}`);

  const areas = new Set(reachableAreas(startDef.areaId));
  const anchors: Record<string, StoryAnchor> = {};
  for (const def of Object.values(ANCHORS)) {
    if (areas.has(def.areaId)) anchors[def.id] = toStoryAnchor(def);
  }
  if (!anchors[input.startAnchorId]) anchors[input.startAnchorId] = toStoryAnchor(startDef);

  const objects: Record<string, WorldObject> = {};
  for (const anchorId of Object.keys(anchors)) {
    const defs = ANCHOR_OBJECTS[anchorId];
    if (!defs) continue;
    for (const obj of defs) {
      objects[obj.id] = clone(obj);
    }
  }
  const inv = buildInventoryObjects(input.player.inventory);
  for (const obj of inv.objects) objects[obj.id] = obj;

  const npcs: Record<string, NpcRuntime> = {};
  const targetRoute = input.target.homeAnchorId && anchors[input.target.homeAnchorId] ? input.target.homeAnchorId : null;
  npcs[input.target.id] = toNpcRuntime(input.target, input.startAnchorId, targetRoute);
  for (const other of input.others ?? []) {
    if (npcs[other.id]) continue;
    const route = other.homeAnchorId && anchors[other.homeAnchorId] ? other.homeAnchorId : null;
    npcs[other.id] = toNpcRuntime(other, input.startAnchorId, route);
  }

  const player: PlayerRuntime = {
    name: input.player.name,
    money: input.player.money,
    loc: input.startAnchorId,
    stats: { ...input.player.stats },
    inventory: inv.ids,
    injuries: [...(input.player.injuries ?? [])],
  };

  return {
    version: 1,
    seed: input.seed,
    districtId: input.districtId,
    minute: input.minute,
    anchors,
    objects,
    npcs,
    player,
    flags: {},
    memories: [],
    crimes: [],
  };
}
