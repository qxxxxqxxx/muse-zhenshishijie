/**
 * 高容貌填充资产清单（Wave 23）：54 张 sprite30_<f|m>_<70|80|90>_<01..09> 透明立绘
 * （30 岁以上高容貌男女）+ 3 张 blankcard_<70|80|90> 空白卡（绿/蓝/金、无人物）。
 * 清单按 highscore-assets/final 57 张成品逐张校验（sha256/bytes/宽高）同步入仓。
 * 缺图时前端回退字母占位/彩光，不报错。
 */
export interface HighscoreAssetManifestEntry {
  key: string;
  version: number;
  sha256: string;
  width: number;
  height: number;
  bytes: number;
  mime: string;
  source: "muse";
  /** 档位说明（如「女·80档」/「蓝卡」） */
  label?: string;
}

export const HIGHSCORE_ASSET_MANIFEST: Record<string, HighscoreAssetManifestEntry> = {
 "blankcard_70": {
  "key": "blankcard_70",
  "version": 1,
  "sha256": "1a7fa83d47be317f3487e3b189168fc4b4617477836c407278e4247cdd43227f",
  "width": 720,
  "height": 1280,
  "bytes": 883681,
  "mime": "image/png",
  "source": "muse",
  "label": "绿卡"
 },
 "blankcard_80": {
  "key": "blankcard_80",
  "version": 1,
  "sha256": "8d29a9d60321b4cf7987fa64579f6edaf4d9956984a9f37025886d167e400d72",
  "width": 720,
  "height": 1280,
  "bytes": 1123438,
  "mime": "image/png",
  "source": "muse",
  "label": "蓝卡"
 },
 "blankcard_90": {
  "key": "blankcard_90",
  "version": 1,
  "sha256": "92cc29da7a021664fe0b3736fe77154837f31907262b1f8013d8e81f4bbcb200",
  "width": 720,
  "height": 1280,
  "bytes": 1263823,
  "mime": "image/png",
  "source": "muse",
  "label": "金卡"
 },
 "sprite30_f_70_01": {
  "key": "sprite30_f_70_01",
  "version": 1,
  "sha256": "d124a18bc0138bcec3fa7d1724dcf21a95bb54cbe180e7b4ab084f5cd52bef21",
  "width": 576,
  "height": 1024,
  "bytes": 635004,
  "mime": "image/png",
  "source": "muse",
  "label": "女·70档"
 },
 "sprite30_f_70_02": {
  "key": "sprite30_f_70_02",
  "version": 1,
  "sha256": "29242886fadc70f5e49156edad61f58807a11df0ba5d685456c39d26ac350160",
  "width": 576,
  "height": 1024,
  "bytes": 543240,
  "mime": "image/png",
  "source": "muse",
  "label": "女·70档"
 },
 "sprite30_f_70_03": {
  "key": "sprite30_f_70_03",
  "version": 1,
  "sha256": "cb390ce814d064a067e94c5ed2132aeb2b9fbc58fc2ad46293015235c668f9d3",
  "width": 576,
  "height": 1024,
  "bytes": 547980,
  "mime": "image/png",
  "source": "muse",
  "label": "女·70档"
 },
 "sprite30_f_70_04": {
  "key": "sprite30_f_70_04",
  "version": 1,
  "sha256": "96421820c576b721243adbaf53201767b02062342e60c7a513794ac25e10a401",
  "width": 576,
  "height": 1024,
  "bytes": 595051,
  "mime": "image/png",
  "source": "muse",
  "label": "女·70档"
 },
 "sprite30_f_70_05": {
  "key": "sprite30_f_70_05",
  "version": 1,
  "sha256": "0ec24e613e4ae07cd60e0033b5bfefc4d400933d222ec2d4a294b2b65c6854a6",
  "width": 576,
  "height": 1024,
  "bytes": 433647,
  "mime": "image/png",
  "source": "muse",
  "label": "女·70档"
 },
 "sprite30_f_70_06": {
  "key": "sprite30_f_70_06",
  "version": 1,
  "sha256": "5340229bb573d7be2d3784d8cdf4852f8f1e05d51b0e21d63f63c97cfa75e064",
  "width": 576,
  "height": 1024,
  "bytes": 707327,
  "mime": "image/png",
  "source": "muse",
  "label": "女·70档"
 },
 "sprite30_f_70_07": {
  "key": "sprite30_f_70_07",
  "version": 1,
  "sha256": "b2344681e4a8a50124bced3a90f3f4a3e6688e1fd9e61125de9bac058e2dc3ec",
  "width": 576,
  "height": 1024,
  "bytes": 748916,
  "mime": "image/png",
  "source": "muse",
  "label": "女·70档"
 },
 "sprite30_f_70_08": {
  "key": "sprite30_f_70_08",
  "version": 1,
  "sha256": "dfc5b3cc36409cf9c5477ff1d9f45668f5bd79e7d0e1e73c32debc71f4e0d097",
  "width": 576,
  "height": 1024,
  "bytes": 709321,
  "mime": "image/png",
  "source": "muse",
  "label": "女·70档"
 },
 "sprite30_f_70_09": {
  "key": "sprite30_f_70_09",
  "version": 1,
  "sha256": "b962fa2d9622d4af5408503585162ac7229370948e34b8ed5691d18f1b8f8706",
  "width": 576,
  "height": 1024,
  "bytes": 493076,
  "mime": "image/png",
  "source": "muse",
  "label": "女·70档"
 },
 "sprite30_f_80_01": {
  "key": "sprite30_f_80_01",
  "version": 1,
  "sha256": "aeefba0199a66b93bd7202c54c1f8e7763ab1161227d7ace99548bf67f7d12d1",
  "width": 576,
  "height": 1024,
  "bytes": 585275,
  "mime": "image/png",
  "source": "muse",
  "label": "女·80档"
 },
 "sprite30_f_80_02": {
  "key": "sprite30_f_80_02",
  "version": 1,
  "sha256": "76f8b3b68263a2c89ee360d05b812547cdceb69a4d4004f4d5735419e7cc7c39",
  "width": 576,
  "height": 1024,
  "bytes": 643990,
  "mime": "image/png",
  "source": "muse",
  "label": "女·80档"
 },
 "sprite30_f_80_03": {
  "key": "sprite30_f_80_03",
  "version": 1,
  "sha256": "312710d856c4674a61525f622164d67bc906c76e64712618f47650f9771feb8a",
  "width": 576,
  "height": 1024,
  "bytes": 410880,
  "mime": "image/png",
  "source": "muse",
  "label": "女·80档"
 },
 "sprite30_f_80_04": {
  "key": "sprite30_f_80_04",
  "version": 1,
  "sha256": "07e130787daa921836c284671b208256c58d1cf6ebc2c47120f227eefa0349bc",
  "width": 576,
  "height": 1024,
  "bytes": 599234,
  "mime": "image/png",
  "source": "muse",
  "label": "女·80档"
 },
 "sprite30_f_80_05": {
  "key": "sprite30_f_80_05",
  "version": 1,
  "sha256": "eebacd5ea954c482dc1be125f7225df1c952077e2a7ccba4cdb9d0f5ebfcc67a",
  "width": 576,
  "height": 1024,
  "bytes": 614355,
  "mime": "image/png",
  "source": "muse",
  "label": "女·80档"
 },
 "sprite30_f_80_06": {
  "key": "sprite30_f_80_06",
  "version": 1,
  "sha256": "cd42f2d968ffd209e174d85e016e6d497115090bc7ec292eaea97c88c3364389",
  "width": 576,
  "height": 1024,
  "bytes": 515845,
  "mime": "image/png",
  "source": "muse",
  "label": "女·80档"
 },
 "sprite30_f_80_07": {
  "key": "sprite30_f_80_07",
  "version": 1,
  "sha256": "bef9d36300fb689b74cf18c752b52ee7f21e9386180a39da023e2cd3741d3279",
  "width": 576,
  "height": 1024,
  "bytes": 763025,
  "mime": "image/png",
  "source": "muse",
  "label": "女·80档"
 },
 "sprite30_f_80_08": {
  "key": "sprite30_f_80_08",
  "version": 1,
  "sha256": "8aa20403c4f493750c316aaf8db245ed9bd5ca114a045101257aef83913716f2",
  "width": 576,
  "height": 1024,
  "bytes": 632617,
  "mime": "image/png",
  "source": "muse",
  "label": "女·80档"
 },
 "sprite30_f_80_09": {
  "key": "sprite30_f_80_09",
  "version": 1,
  "sha256": "a8ff31ab4a276e5e58bbea4ab2628a3fe11039ba7292bd42ab1643016c9bd307",
  "width": 576,
  "height": 1024,
  "bytes": 648939,
  "mime": "image/png",
  "source": "muse",
  "label": "女·80档"
 },
 "sprite30_f_90_01": {
  "key": "sprite30_f_90_01",
  "version": 1,
  "sha256": "f94ab57354612b4db97b95c4c568e3019b2dca62b599637ce242be351269f0a1",
  "width": 576,
  "height": 1024,
  "bytes": 685460,
  "mime": "image/png",
  "source": "muse",
  "label": "女·90档"
 },
 "sprite30_f_90_02": {
  "key": "sprite30_f_90_02",
  "version": 1,
  "sha256": "4ca733d9dc767652d37e5652559632bac393cfbd0d77e91cc1cf1741eaa05b08",
  "width": 576,
  "height": 1024,
  "bytes": 610192,
  "mime": "image/png",
  "source": "muse",
  "label": "女·90档"
 },
 "sprite30_f_90_03": {
  "key": "sprite30_f_90_03",
  "version": 1,
  "sha256": "2b2991c9e4762acf362b5e51f911b47ee805edfe2442713004b2ff399e2e7d4d",
  "width": 576,
  "height": 1024,
  "bytes": 400870,
  "mime": "image/png",
  "source": "muse",
  "label": "女·90档"
 },
 "sprite30_f_90_04": {
  "key": "sprite30_f_90_04",
  "version": 1,
  "sha256": "f2dd082ef3cb050867690269bc4e4a354471356e436ec3e139b4a4610d679eee",
  "width": 576,
  "height": 1024,
  "bytes": 689878,
  "mime": "image/png",
  "source": "muse",
  "label": "女·90档"
 },
 "sprite30_f_90_05": {
  "key": "sprite30_f_90_05",
  "version": 1,
  "sha256": "3de1382c6ea166db19bd0c548a3078ff37e2f55a77ab7ae07b9ce8711203a3a1",
  "width": 576,
  "height": 1024,
  "bytes": 538409,
  "mime": "image/png",
  "source": "muse",
  "label": "女·90档"
 },
 "sprite30_f_90_06": {
  "key": "sprite30_f_90_06",
  "version": 1,
  "sha256": "3dc1c0b9eefeb9438d3d0724e6f7424a1fc347c33ce57a2b14e6282b167dc8f7",
  "width": 576,
  "height": 1024,
  "bytes": 520766,
  "mime": "image/png",
  "source": "muse",
  "label": "女·90档"
 },
 "sprite30_f_90_07": {
  "key": "sprite30_f_90_07",
  "version": 1,
  "sha256": "d84ca6e85f0762da7a418ba332f4b9e3580591fd7dae29048f258d68d4107373",
  "width": 576,
  "height": 1024,
  "bytes": 729837,
  "mime": "image/png",
  "source": "muse",
  "label": "女·90档"
 },
 "sprite30_f_90_08": {
  "key": "sprite30_f_90_08",
  "version": 1,
  "sha256": "102eee6e6d88c874539cefdbfce06b21045beb58598c2a3cd4b25602df1b47b3",
  "width": 576,
  "height": 1024,
  "bytes": 621523,
  "mime": "image/png",
  "source": "muse",
  "label": "女·90档"
 },
 "sprite30_f_90_09": {
  "key": "sprite30_f_90_09",
  "version": 1,
  "sha256": "a7763a4c4c8f1b00a82d2c601a8e459840aa505543d162283e6476cfaeefdb80",
  "width": 576,
  "height": 1024,
  "bytes": 734933,
  "mime": "image/png",
  "source": "muse",
  "label": "女·90档"
 },
 "sprite30_m_70_01": {
  "key": "sprite30_m_70_01",
  "version": 1,
  "sha256": "abbc233ccef3366b0fc8f0b765082a3e3c271f50ddb8e005e58d849e55760353",
  "width": 576,
  "height": 1024,
  "bytes": 452958,
  "mime": "image/png",
  "source": "muse",
  "label": "男·70档"
 },
 "sprite30_m_70_02": {
  "key": "sprite30_m_70_02",
  "version": 1,
  "sha256": "2e6e1953ca6439fa86d623b7f722e64519640f67407700e7a728621afd2d3176",
  "width": 576,
  "height": 1024,
  "bytes": 601493,
  "mime": "image/png",
  "source": "muse",
  "label": "男·70档"
 },
 "sprite30_m_70_03": {
  "key": "sprite30_m_70_03",
  "version": 1,
  "sha256": "bc2ffd9f6ae4d373bcdd3ae632fdcafec4b63c27ba2ac68adf95af049d20042c",
  "width": 576,
  "height": 1024,
  "bytes": 687250,
  "mime": "image/png",
  "source": "muse",
  "label": "男·70档"
 },
 "sprite30_m_70_04": {
  "key": "sprite30_m_70_04",
  "version": 1,
  "sha256": "efe62fcba9b7b5b1d45efbfc10f1ca8072149063eabfa6f73329ceaf073c7f7d",
  "width": 576,
  "height": 1024,
  "bytes": 578410,
  "mime": "image/png",
  "source": "muse",
  "label": "男·70档"
 },
 "sprite30_m_70_05": {
  "key": "sprite30_m_70_05",
  "version": 1,
  "sha256": "3489286c9fa26409ca232a9dbfb06e42dc317941e6829b23fb13aa40171f50fa",
  "width": 576,
  "height": 1024,
  "bytes": 518437,
  "mime": "image/png",
  "source": "muse",
  "label": "男·70档"
 },
 "sprite30_m_70_06": {
  "key": "sprite30_m_70_06",
  "version": 1,
  "sha256": "cf0857548220211e92c9963b8da25f7c75af7f47a7addfbebb8a819a67e5836b",
  "width": 576,
  "height": 1024,
  "bytes": 704590,
  "mime": "image/png",
  "source": "muse",
  "label": "男·70档"
 },
 "sprite30_m_70_07": {
  "key": "sprite30_m_70_07",
  "version": 1,
  "sha256": "62e2b8bf50e8735b6a23fc5e457ebc891b0a0acc3c21a67da04efa5960a6f204",
  "width": 576,
  "height": 1024,
  "bytes": 579532,
  "mime": "image/png",
  "source": "muse",
  "label": "男·70档"
 },
 "sprite30_m_70_08": {
  "key": "sprite30_m_70_08",
  "version": 1,
  "sha256": "fddcfe4ee388c3e11677a9f71d937b0d1512ea36560ecc68d1913cc8e8485c64",
  "width": 576,
  "height": 1024,
  "bytes": 717822,
  "mime": "image/png",
  "source": "muse",
  "label": "男·70档"
 },
 "sprite30_m_70_09": {
  "key": "sprite30_m_70_09",
  "version": 1,
  "sha256": "da6b8c964c422b6bdab64ba5de34593351d81d56c08dccb250c2514872698f78",
  "width": 576,
  "height": 1024,
  "bytes": 609908,
  "mime": "image/png",
  "source": "muse",
  "label": "男·70档"
 },
 "sprite30_m_80_01": {
  "key": "sprite30_m_80_01",
  "version": 1,
  "sha256": "cfa3b0c4f286f73267b34d0cbf5c087d961954473f95c0709ea5c73cd095aeae",
  "width": 576,
  "height": 1024,
  "bytes": 503501,
  "mime": "image/png",
  "source": "muse",
  "label": "男·80档"
 },
 "sprite30_m_80_02": {
  "key": "sprite30_m_80_02",
  "version": 1,
  "sha256": "68104a5833bcef7dfba1f50631040355853d22daef0d6122251736d7ff34fc03",
  "width": 576,
  "height": 1024,
  "bytes": 561067,
  "mime": "image/png",
  "source": "muse",
  "label": "男·80档"
 },
 "sprite30_m_80_03": {
  "key": "sprite30_m_80_03",
  "version": 1,
  "sha256": "f5283723fd1bb6dc2a128c67da3ccb8557b816c044295dce3bce0f9b2cc90f3b",
  "width": 576,
  "height": 1024,
  "bytes": 608771,
  "mime": "image/png",
  "source": "muse",
  "label": "男·80档"
 },
 "sprite30_m_80_04": {
  "key": "sprite30_m_80_04",
  "version": 1,
  "sha256": "5c08f3e514da3ad71e4d0eee7008bb5e387e4447b6f5e4d794e4edc09468bfbc",
  "width": 576,
  "height": 1024,
  "bytes": 710446,
  "mime": "image/png",
  "source": "muse",
  "label": "男·80档"
 },
 "sprite30_m_80_05": {
  "key": "sprite30_m_80_05",
  "version": 1,
  "sha256": "a08643be2f7b0d3ee693164b186c7eba11e8d608d371b6de1363f880a988be08",
  "width": 576,
  "height": 1024,
  "bytes": 620972,
  "mime": "image/png",
  "source": "muse",
  "label": "男·80档"
 },
 "sprite30_m_80_06": {
  "key": "sprite30_m_80_06",
  "version": 1,
  "sha256": "215cf341f94e81ee8b25fe475fa1f4e8143a2e8e7b429aaeeb1e3aa62006b766",
  "width": 576,
  "height": 1024,
  "bytes": 529948,
  "mime": "image/png",
  "source": "muse",
  "label": "男·80档"
 },
 "sprite30_m_80_07": {
  "key": "sprite30_m_80_07",
  "version": 1,
  "sha256": "df72df71aa420905e7e9239d61d2943836db8f70d4ff04df47f9befb6e0f96ac",
  "width": 576,
  "height": 1024,
  "bytes": 597389,
  "mime": "image/png",
  "source": "muse",
  "label": "男·80档"
 },
 "sprite30_m_80_08": {
  "key": "sprite30_m_80_08",
  "version": 1,
  "sha256": "853d4b6f68b5e70d59d6b9af4b898775efcf0a02f4c9c48d86776f2007507f48",
  "width": 576,
  "height": 1024,
  "bytes": 926977,
  "mime": "image/png",
  "source": "muse",
  "label": "男·80档"
 },
 "sprite30_m_80_09": {
  "key": "sprite30_m_80_09",
  "version": 1,
  "sha256": "5c8768a27c2ccd2af9f398d635803006f28fdbfc6e76de1a829dd23aa1659edb",
  "width": 576,
  "height": 1024,
  "bytes": 710982,
  "mime": "image/png",
  "source": "muse",
  "label": "男·80档"
 },
 "sprite30_m_90_01": {
  "key": "sprite30_m_90_01",
  "version": 1,
  "sha256": "b45878910934349b9ba10973f495650bce09f63a08bc7fd0c1e255b483e0c9f0",
  "width": 576,
  "height": 1024,
  "bytes": 507920,
  "mime": "image/png",
  "source": "muse",
  "label": "男·90档"
 },
 "sprite30_m_90_02": {
  "key": "sprite30_m_90_02",
  "version": 1,
  "sha256": "6d0399483117d8338fa644af0ff209a49b106572361adf7b5af033b5889a4be3",
  "width": 576,
  "height": 1024,
  "bytes": 562437,
  "mime": "image/png",
  "source": "muse",
  "label": "男·90档"
 },
 "sprite30_m_90_03": {
  "key": "sprite30_m_90_03",
  "version": 1,
  "sha256": "caf36fbe9a15b6629d7142025067693dca469aee007a341e00dc5dee54c5bfc6",
  "width": 576,
  "height": 1024,
  "bytes": 634719,
  "mime": "image/png",
  "source": "muse",
  "label": "男·90档"
 },
 "sprite30_m_90_04": {
  "key": "sprite30_m_90_04",
  "version": 1,
  "sha256": "1bfc2ef288e9270e4dfb4cd6a0a707aa44057ea3477158eea45662ea28554fb1",
  "width": 576,
  "height": 1024,
  "bytes": 692758,
  "mime": "image/png",
  "source": "muse",
  "label": "男·90档"
 },
 "sprite30_m_90_05": {
  "key": "sprite30_m_90_05",
  "version": 1,
  "sha256": "da3fe940fad8c4bd8f8e2616f42378d430abb75696814e664d24037f301e81b0",
  "width": 576,
  "height": 1024,
  "bytes": 573023,
  "mime": "image/png",
  "source": "muse",
  "label": "男·90档"
 },
 "sprite30_m_90_06": {
  "key": "sprite30_m_90_06",
  "version": 1,
  "sha256": "8274b393a8851dc2fb202cd56a744fef77479ac84754b908888edbd050b81592",
  "width": 576,
  "height": 1024,
  "bytes": 710006,
  "mime": "image/png",
  "source": "muse",
  "label": "男·90档"
 },
 "sprite30_m_90_07": {
  "key": "sprite30_m_90_07",
  "version": 1,
  "sha256": "11100fd5de5ca36664550088f811997bd387b7f85e7cc421bd35f5bd9e2dfbfb",
  "width": 576,
  "height": 1024,
  "bytes": 513285,
  "mime": "image/png",
  "source": "muse",
  "label": "男·90档"
 },
 "sprite30_m_90_08": {
  "key": "sprite30_m_90_08",
  "version": 1,
  "sha256": "38843f06376c7887c1702769131f68fefce55702ace3d6d50f1a175d28cb3ef5",
  "width": 576,
  "height": 1024,
  "bytes": 663923,
  "mime": "image/png",
  "source": "muse",
  "label": "男·90档"
 },
 "sprite30_m_90_09": {
  "key": "sprite30_m_90_09",
  "version": 1,
  "sha256": "93f6dbb5ef867843d6f763e55d747d328316637b8bf4fb833048a8207b9e806b",
  "width": 576,
  "height": 1024,
  "bytes": 767719,
  "mime": "image/png",
  "source": "muse",
  "label": "男·90档"
 }
};

export const HIGHSCORE_ASSET_COUNT = Object.keys(HIGHSCORE_ASSET_MANIFEST).length;

/** 预期键全集（54 立绘 + 3 空白卡），与 HIGHSCORE_ASSET_MANIFEST 键集一致。 */
export const HIGHSCORE_EXPECTED_KEYS: string[] = [
  ...(["f", "m"] as const).flatMap((g) =>
    ([70, 80, 90] as const).flatMap((tier) =>
      Array.from({ length: 9 }, (_, i) => `sprite30_${g}_${tier}_${String(i + 1).padStart(2, "0")}`),
    ),
  ),
  "blankcard_70",
  "blankcard_80",
  "blankcard_90",
];
