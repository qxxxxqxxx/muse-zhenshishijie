/**
 * 种子资产（Wave 4）：开发机侧（中转站）产出后以本文件形式推送，
 * 服务端 getAssetUrl 命中 key 时落 ctx.blobs 并 upsert assets 表（source=relay）。
 * 初始为空对象——没有资产时头像/地图/场景图全部走现有占位与兜底，游戏照常可玩。
 *
 * key 约定：
 * - 头像 `av_<f|m>_<band>_<01..36>`（band：0_11,12_14,15_17,18_22,23_29,30_39,40_49,50_59,60plus，共 648 张；容貌 <70 用该池，70+ 走 Wave23 高容貌填充）
 * - 地图 `map_tile_1..9`、`map_overview`、`district_map:<districtId>`、`place_map:<template>`（Wave 10 清单见 mapAssetManifest.ts，图片在 map-assets/final/ 由父流程导入 blobs）
 * - 场景模板 `scene_template:<templateId>`（如 scene_template:convenience）
 */
export interface SeedAsset {
  mime: string;
  width: number;
  height: number;
  dataBase64: string;
}

export const SEED_ASSETS: Record<string, SeedAsset> = {};
