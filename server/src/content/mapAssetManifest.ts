/**
 * Wave 10 地图资产清单（生成文件，勿手改；由 map-assets/finalize.py 产出后同步）。
 * 图片二进制不入仓，进线上 blobs；本清单记录 key/version/校验和/尺寸/体积，
 * 供导入核对与单张回滚。预算：瓦片 ≤800KB、区图 ≤500KB、小图 ≤350KB。
 */
export interface MapAssetManifestEntry {
  key: string;
  version: number;
  sha256: string;
  width: number;
  height: number;
  bytes: number;
  mime: string;
  source: "relay" | "muse";
}

export const MAP_ASSET_MANIFEST: Record<string, MapAssetManifestEntry> = {
  "district_map:anping": {"key": "district_map:anping", "version": 1, "sha256": "30ff76472c3e8fb80a5c8e05c1f67f1e3ab9198b1131431515776767f50f2782", "width": 1600, "height": 1600, "bytes": 485790, "mime": "image/webp", "source": "relay"},
  "district_map:binjiang": {"key": "district_map:binjiang", "version": 1, "sha256": "3d32b2b6beb2e381c9c5b79f88ccfbb0d097728a4475829a3f843f88e4501588", "width": 1600, "height": 1600, "bytes": 473336, "mime": "image/webp", "source": "relay"},
  "district_map:downtown": {"key": "district_map:downtown", "version": 1, "sha256": "0e7189df023240451851d155b4d6a6afef3c8b03ee2d13868c0cd8e19a84aab2", "width": 1600, "height": 1600, "bytes": 475152, "mime": "image/webp", "source": "relay"},
  "district_map:linjiangtown": {"key": "district_map:linjiangtown", "version": 1, "sha256": "72fd5eca9fe7e430570df06a7272058fa34a610c6493f312c9cd2c6e4df1b4b5", "width": 1600, "height": 1600, "bytes": 468756, "mime": "image/webp", "source": "relay"},
  "district_map:liuxi": {"key": "district_map:liuxi", "version": 1, "sha256": "5c01890b8033a420b082726985458fc7377a405f2dea50e138fb8fba69e142bd", "width": 1600, "height": 1600, "bytes": 477982, "mime": "image/webp", "source": "relay"},
  "district_map:oldtown": {"key": "district_map:oldtown", "version": 1, "sha256": "7b23c4c68b9a3df8b70867ee5386f8bca909d941019e87ea4e71b5da21ecf47d", "width": 1600, "height": 1600, "bytes": 490976, "mime": "image/webp", "source": "relay"},
  "district_map:university": {"key": "district_map:university", "version": 1, "sha256": "625a3a4e3ac65518c2e0dd8f06a6aec2f7aa8fad8a36cd321ee2f75f15962b6d", "width": 1600, "height": 1600, "bytes": 474688, "mime": "image/webp", "source": "relay"},
  "map_overview": {"key": "map_overview", "version": 1, "sha256": "73c85c58d41e1e3b03d5fd9ccf7b6b9018651dd82850883b58224938469fe7f2", "width": 2048, "height": 2048, "bytes": 789982, "mime": "image/webp", "source": "relay"},
  "map_tile_1": {"key": "map_tile_1", "version": 1, "sha256": "5609e112e4b0facc1e56b697dacf58ed1fcb6d6ccd281184935fab55daf3d93e", "width": 2048, "height": 2048, "bytes": 734590, "mime": "image/webp", "source": "relay"},
  "map_tile_2": {"key": "map_tile_2", "version": 1, "sha256": "bfb18948d6550913c60706e5d3d0a4b952ce0a2725d5dc40be2b63ec9edffe75", "width": 2048, "height": 2048, "bytes": 756486, "mime": "image/webp", "source": "relay"},
  "map_tile_3": {"key": "map_tile_3", "version": 1, "sha256": "e6331363e126f3e08db43f1f6aea027059f6b4c8b6fd10484dd2235f2fe38637", "width": 2048, "height": 2048, "bytes": 789328, "mime": "image/webp", "source": "relay"},
  "map_tile_4": {"key": "map_tile_4", "version": 1, "sha256": "c5bf49a20f8581cbcef82416d445101a1e183e04c6d7536dc2e9fcb7f215537d", "width": 2048, "height": 2048, "bytes": 750636, "mime": "image/webp", "source": "relay"},
  "map_tile_5": {"key": "map_tile_5", "version": 1, "sha256": "c1164b2cecedba88ccd1e4198b9c56d362cbdebc1098768f3aa5e480fcebb5cb", "width": 2048, "height": 2048, "bytes": 754756, "mime": "image/webp", "source": "relay"},
  "map_tile_6": {"key": "map_tile_6", "version": 1, "sha256": "3ad328ec6562a625c7d01e0978fe50c679124fa79ab02f0aa07f2c5c72d3628f", "width": 2048, "height": 2048, "bytes": 678140, "mime": "image/webp", "source": "relay"},
  "map_tile_7": {"key": "map_tile_7", "version": 1, "sha256": "e3e328ec53dea850f46d90b20aea461b981c616520734d6825d4c56512259d5b", "width": 2048, "height": 2048, "bytes": 671480, "mime": "image/webp", "source": "relay"},
  "map_tile_8": {"key": "map_tile_8", "version": 1, "sha256": "74144b6e648eb238762f1c39c37cecad228cfd97bca72241280b2aed9dc75692", "width": 2048, "height": 2048, "bytes": 726992, "mime": "image/webp", "source": "relay"},
  "map_tile_9": {"key": "map_tile_9", "version": 1, "sha256": "db8f60e02e2f60ca251b10cdd5cb2af66c1c309c7d070f5c7e887db0ff7dc171", "width": 2048, "height": 2048, "bytes": 658996, "mime": "image/webp", "source": "relay"},
  "place_map:building": {"key": "place_map:building", "version": 1, "sha256": "1339fa9ce693f62bbc0849af9dfd0bb24a8355c1d7174b1c4ba9597844d8d504", "width": 1024, "height": 1024, "bytes": 245526, "mime": "image/webp", "source": "muse"},
  "place_map:campus": {"key": "place_map:campus", "version": 1, "sha256": "c45399e6420d96c2a5d419400cad10042670bbf1514b03217ab96b33f8c5a6ed", "width": 1024, "height": 1024, "bytes": 290876, "mime": "image/webp", "source": "muse"},
  "place_map:commercial_street": {"key": "place_map:commercial_street", "version": 1, "sha256": "0e4d5e159c6b85ff2df6843fb0ec360843084cdba7ceee107ad52046cbed227b", "width": 1024, "height": 1024, "bytes": 272824, "mime": "image/webp", "source": "muse"},
  "place_map:compound_county": {"key": "place_map:compound_county", "version": 1, "sha256": "c4486953007a4973573dc7d1bb6e09811a859980c218e724e1eac9a437c8bcd9", "width": 1024, "height": 1024, "bytes": 320460, "mime": "image/webp", "source": "muse"},
  "place_map:compound_luxury": {"key": "place_map:compound_luxury", "version": 1, "sha256": "2defaa9000215ad7e5359ad704ed57478cd8fac0f128bbcb04bf6ec38c5922cc", "width": 1024, "height": 1024, "bytes": 279662, "mime": "image/webp", "source": "muse"},
  "place_map:compound_modern": {"key": "place_map:compound_modern", "version": 1, "sha256": "dd9581a9fdf654a24c088a995fd4520a4be4e6099667aee5d52dd61f72a855eb", "width": 1024, "height": 1024, "bytes": 303336, "mime": "image/webp", "source": "muse"},
  "place_map:compound_old": {"key": "place_map:compound_old", "version": 1, "sha256": "047557bc501d1691db6400474dce45ff4ad79f8357aa92b6ac9d56beba43dd80", "width": 1024, "height": 1024, "bytes": 299994, "mime": "image/webp", "source": "muse"},
  "place_map:compound_township": {"key": "place_map:compound_township", "version": 1, "sha256": "582cce7d3a91fcb204052d4e85fb180a5bfd8552ad1f14a8fcd6922085570c4c", "width": 1024, "height": 1024, "bytes": 270156, "mime": "image/webp", "source": "muse"},
  "place_map:compound_village": {"key": "place_map:compound_village", "version": 1, "sha256": "4151a124f09dfa0ee1351c66273fafd45afeed8e8e0aacc0b0ff5488c88139ca", "width": 1024, "height": 1024, "bytes": 332304, "mime": "image/webp", "source": "muse"},
  "place_map:factory": {"key": "place_map:factory", "version": 1, "sha256": "6ac9d61dddc9dfffab4a0da42a0f00f959e503f58a45daa35f017a7fb15b837f", "width": 1024, "height": 1024, "bytes": 234148, "mime": "image/webp", "source": "muse"},
  "place_map:floor": {"key": "place_map:floor", "version": 1, "sha256": "9be2ab508a3fec7222df9c2bb8e6c605b94c7ca6f115a84eb929c3cc7b339cae", "width": 1024, "height": 1024, "bytes": 103896, "mime": "image/webp", "source": "muse"},
  "place_map:gov": {"key": "place_map:gov", "version": 1, "sha256": "86d3fc6a24d158ea90c4ede49c1f3738a1e77e9257c423c8737c3e5593a36cf0", "width": 1024, "height": 1024, "bytes": 267092, "mime": "image/webp", "source": "muse"},
  "place_map:hospital": {"key": "place_map:hospital", "version": 1, "sha256": "4862197bba5affa57c981c3a5ab492c7abe5461284be4392a7c4667fe4584a03", "width": 1024, "height": 1024, "bytes": 282600, "mime": "image/webp", "source": "muse"},
  "place_map:mall": {"key": "place_map:mall", "version": 1, "sha256": "e6e1be8cc0347f3956ff625fc9c9dc91e065da4286821e96631687373c676e3b", "width": 1024, "height": 1024, "bytes": 276300, "mime": "image/webp", "source": "muse"},
  "place_map:office": {"key": "place_map:office", "version": 1, "sha256": "386bb05f8c7c119200284a8ce1bb42deb8c3d6a5445b6df69166536035c7f5fb", "width": 1024, "height": 1024, "bytes": 266950, "mime": "image/webp", "source": "muse"},
  "place_map:park": {"key": "place_map:park", "version": 1, "sha256": "64156149d684c4c8b020d82807a7ea1bda700c8e892688547a00c71c64af2646", "width": 1024, "height": 1024, "bytes": 281256, "mime": "image/webp", "source": "muse"},
  "place_map:rural": {"key": "place_map:rural", "version": 1, "sha256": "f5cce3f22e9d63ef0739797052fde9591ca32989539bafeb942f70aec09ad591", "width": 1024, "height": 1024, "bytes": 319692, "mime": "image/webp", "source": "muse"},
  "place_map:school": {"key": "place_map:school", "version": 1, "sha256": "9989ca542d332307f8d86c63982c5b6cc50a4ec1344c35f5cee771a50c97c7b3", "width": 1024, "height": 1024, "bytes": 280056, "mime": "image/webp", "source": "muse"},
};
