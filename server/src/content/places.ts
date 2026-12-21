/**
 * Wave 9 嵌套地图层级：L0 大世界 → L1 区 → L2 大地点 → L3 内部 →
 * L4 楼栋/楼层 → L5 房门。数据由 server/scripts/generate-places.ts
 * 确定性生成（places.generated.ts，含布局 JSON 与校验和）；
 * 布局 JSON 是 Wave 10 地图草稿与热点坐标的单一数据源。
 */
import {
  INTERIOR_SCENES,
  PLACE_LAYOUTS,
  PLACE_NODES,
  PLACES_CHECKSUM,
  type InteriorSceneTuple,
  type PlaceLayout,
} from "./places.generated.ts";

export { INTERIOR_SCENES, PLACES_CHECKSUM };
export type { InteriorSceneTuple, PlaceLayout };

export interface PlaceNode {
  id: string;
  parentId: string;
  name: string;
  type: string;
  level: number;
  districtId: string;
  x: number;
  y: number;
  sceneId: string | null;
}

export const PLACE_NODE_BY_ID: Record<string, PlaceNode> = {};
const CHILDREN: Record<string, PlaceNode[]> = {};
const NODE_OF_SCENE: Record<string, string> = {};

for (const [id, parentId, name, type, level, districtId, x, y, sceneId] of PLACE_NODES) {
  const node: PlaceNode = { id, parentId, name, type, level, districtId, x, y, sceneId };
  PLACE_NODE_BY_ID[id] = node;
  if (parentId) (CHILDREN[parentId] ??= []).push(node);
  if (sceneId) NODE_OF_SCENE[sceneId] = id;
}

/**
 * Wave 25 小建筑合并：超市/酒店/图书馆只有 3 个子场景（本体/分区/收银等），
 * 地图上合并为单场景节点（不再下钻三点）；子场景节点与 sceneId 全部保留
 * （NODE_OF_SCENE 不动），旧存档站在子场景/工作地点/出行目标均不失效，
 * 只是地图 children 不再列出子场景，主节点 sceneId 指向本体场景。
 */
export const MERGED_SMALL_TYPES: ReadonlySet<string> = new Set(["supermarket", "hotel", "library"]);
export const MERGED_PLACE_COUNT = ((): number => {
  let merged = 0;
  for (const node of Object.values(PLACE_NODE_BY_ID)) {
    if (node.level !== 2 || !MERGED_SMALL_TYPES.has(node.type)) continue;
    const kids = CHILDREN[node.id] ?? [];
    if (kids.length === 0) continue;
    const main = kids.find((k) => k.name === node.name && k.sceneId) ?? kids.find((k) => k.sceneId);
    if (!main?.sceneId) continue;
    node.sceneId = main.sceneId;
    CHILDREN[node.id] = [];
    merged += 1;
  }
  return merged;
})();

export const WORLD_NODE_ID = "place_world";
export const districtNodeId = (districtId: string): string => `place_district_${districtId}`;

export function placeNode(nodeId: string): PlaceNode | null {
  return PLACE_NODE_BY_ID[nodeId] ?? null;
}

export function placeChildren(nodeId: string): PlaceNode[] {
  return CHILDREN[nodeId] ?? [];
}

export function nodeOfScene(sceneId: string): PlaceNode | null {
  const id = NODE_OF_SCENE[sceneId];
  return id ? (PLACE_NODE_BY_ID[id] ?? null) : null;
}

/** 从大世界到该节点的面包屑链（含自身） */
export function breadcrumbOf(nodeId: string): PlaceNode[] {
  const chain: PlaceNode[] = [];
  let cur = PLACE_NODE_BY_ID[nodeId];
  const guard = new Set<string>();
  while (cur && !guard.has(cur.id)) {
    guard.add(cur.id);
    chain.unshift(cur);
    cur = cur.parentId ? PLACE_NODE_BY_ID[cur.parentId] : undefined;
  }
  return chain;
}

/** 节点布局（地形/道路/建筑块）；楼层等未生成布局的节点按子热点合成 */
export function layoutOf(nodeId: string): PlaceLayout {
  const layout = PLACE_LAYOUTS[nodeId];
  if (layout) return layout;
  const kids = placeChildren(nodeId);
  return {
    terrain: "indoor",
    roads: [[0.08, 0.5, 0.92, 0.5, 0.06]],
    blocks: kids.map((k) => [k.x - 0.06, k.y - 0.05, 0.12, 0.1, k.type] as [number, number, number, number, string]),
  };
}

/** 两个节点最近公共祖先的层级（同节点返回自身层级）；无公共祖先返回 -1 */
export function commonAncestorLevel(aId: string, bId: string): number {
  const aChain = breadcrumbOf(aId);
  const bIds = new Set(breadcrumbOf(bId).map((n) => n.id));
  for (let i = aChain.length - 1; i >= 0; i -= 1) {
    if (bIds.has(aChain[i]!.id)) return aChain[i]!.level;
  }
  return -1;
}

/** 场景所属大地点（L2 祖先）id；直挂片区的场景返回片区节点 id */
export function placeAncestorId(sceneId: string): string | null {
  const node = nodeOfScene(sceneId);
  if (!node) return null;
  const chain = breadcrumbOf(node.id);
  const l2 = chain.find((n) => n.level === 2);
  return l2?.id ?? chain[1]?.id ?? null;
}

export const INTERIOR_SCENE_IDS: ReadonlySet<string> = new Set(INTERIOR_SCENES.map((t) => t[0]));
export const isInteriorScene = (sceneId: string): boolean => INTERIOR_SCENE_IDS.has(sceneId);
