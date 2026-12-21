/**
 * 人物卡背景图资产清单（Wave 20 追加，90 张已同步自 bg-assets/manifest.json）。
 * 键 bg_01…bg_90（文件 bg_01.webp…bg_90.webp），人物卡/立绘卡背景层按 NPC 种子
 * 从 90 种里确定性随机选一张（同一 NPC 固定不跳变）。图片二进制不入仓，进线上 assets；
 * 本清单供 importBgAsset 导入核对。缺图时前端回退现有渐变/场景图。
 */
export interface BgAssetManifestEntry {
  key: string;
  version: number;
  sha256: string;
  width: number;
  height: number;
  bytes: number;
  mime: string;
  source: "muse";
  /** 场景名（如「老小区楼道」「阳台」） */
  sceneName?: string;
}

export const BG_ASSET_MANIFEST: Record<string, BgAssetManifestEntry> = {
 "bg_01": {
  "key": "bg_01",
  "version": 1,
  "sha256": "f6c9834bce9084ff64b115b2dc50062400e0cd32b3d78612c7b861a7497789f1",
  "width": 720,
  "height": 1280,
  "bytes": 71570,
  "mime": "image/webp",
  "source": "muse",
  "sceneName": "老小区楼道"
 },
 "bg_02": {
  "key": "bg_02",
  "version": 1,
  "sha256": "e5345f036a3cde0fe70640ddd841ac3486fedd371b647520e178479554450043",
  "width": 720,
  "height": 1280,
  "bytes": 116288,
  "mime": "image/webp",
  "source": "muse",
  "sceneName": "阳台"
 },
 "bg_03": {
  "key": "bg_03",
  "version": 1,
  "sha256": "ec4bdaf17a50b61e7cf89065962ee92acbfc0276a40c7a4f3b42f5f9d3996833",
  "width": 720,
  "height": 1280,
  "bytes": 53336,
  "mime": "image/webp",
  "source": "muse",
  "sceneName": "出租屋客厅"
 },
 "bg_04": {
  "key": "bg_04",
  "version": 1,
  "sha256": "d36559643d52c95177e2e71fa6ef913a3ad46515bc0b520960cdbad2250a55c5",
  "width": 720,
  "height": 1280,
  "bytes": 73262,
  "mime": "image/webp",
  "source": "muse",
  "sceneName": "厨房"
 },
 "bg_05": {
  "key": "bg_05",
  "version": 1,
  "sha256": "2126f4459c8b509d8f2c5238a77175dd3584c46524e8d40e94d4941f17d00fbc",
  "width": 720,
  "height": 1280,
  "bytes": 62644,
  "mime": "image/webp",
  "source": "muse",
  "sceneName": "卧室"
 },
 "bg_06": {
  "key": "bg_06",
  "version": 1,
  "sha256": "b300ae6ecbf7367191f160f4abc79b438c579602469722f7e5b3e931e77b110d",
  "width": 720,
  "height": 1280,
  "bytes": 61594,
  "mime": "image/webp",
  "source": "muse",
  "sceneName": "书房"
 },
 "bg_07": {
  "key": "bg_07",
  "version": 1,
  "sha256": "1398d48741873d76e3665869af22a46b919150b5a0655f297c3af176ece5d5a7",
  "width": 720,
  "height": 1280,
  "bytes": 126088,
  "mime": "image/webp",
  "source": "muse",
  "sceneName": "老房子院子"
 },
 "bg_08": {
  "key": "bg_08",
  "version": 1,
  "sha256": "8b245d11b7663d541ac7a2dcad97240ebb4b7ae2025e689a118a90292ab13311",
  "width": 720,
  "height": 1280,
  "bytes": 120930,
  "mime": "image/webp",
  "source": "muse",
  "sceneName": "胡同"
 },
 "bg_09": {
  "key": "bg_09",
  "version": 1,
  "sha256": "253070fa3d9dd6e9b4c8a2df8b72214b2391636090e70fa00e2fd75471989221",
  "width": 720,
  "height": 1280,
  "bytes": 136354,
  "mime": "image/webp",
  "source": "muse",
  "sceneName": "四合院"
 },
 "bg_10": {
  "key": "bg_10",
  "version": 1,
  "sha256": "3bc1f145b8f48fddd71626e561a2c795a17c3179010ee339c6908274b21c42be",
  "width": 720,
  "height": 1280,
  "bytes": 156478,
  "mime": "image/webp",
  "source": "muse",
  "sceneName": "菜市场"
 },
 "bg_11": {
  "key": "bg_11",
  "version": 1,
  "sha256": "11f611a4f5187207d50ff4e78febacae6e8b4b1db415d77cf47adec4ea151a6c",
  "width": 720,
  "height": 1280,
  "bytes": 111652,
  "mime": "image/webp",
  "source": "muse",
  "sceneName": "便利店"
 },
 "bg_12": {
  "key": "bg_12",
  "version": 1,
  "sha256": "575d6b8bfc36d5cc22d05fa34d07df738a99063ed4677c392d5d75d32795892b",
  "width": 720,
  "height": 1280,
  "bytes": 100674,
  "mime": "image/webp",
  "source": "muse",
  "sceneName": "咖啡馆"
 },
 "bg_13": {
  "key": "bg_13",
  "version": 1,
  "sha256": "83fb6b4b4628ed15b209e7bd27d4f1ad8baf4488f7208c5f7415891105527851",
  "width": 720,
  "height": 1280,
  "bytes": 56020,
  "mime": "image/webp",
  "source": "muse",
  "sceneName": "奶茶店"
 },
 "bg_14": {
  "key": "bg_14",
  "version": 1,
  "sha256": "cc943d84c36485938d24ad2a260abcdb66929323544a17e903ab7fe0c9c3cda4",
  "width": 720,
  "height": 1280,
  "bytes": 107574,
  "mime": "image/webp",
  "source": "muse",
  "sceneName": "火锅店"
 },
 "bg_15": {
  "key": "bg_15",
  "version": 1,
  "sha256": "f846f4ed8301de538f54d7057289a084ee307f7b82258360c0d92c7cf49959ba",
  "width": 720,
  "height": 1280,
  "bytes": 119324,
  "mime": "image/webp",
  "source": "muse",
  "sceneName": "烧烤摊"
 },
 "bg_16": {
  "key": "bg_16",
  "version": 1,
  "sha256": "6d13f469b5cf1aa65a3d273c1c67077678da1acd95d90e6d83c9cb58ae262513",
  "width": 720,
  "height": 1280,
  "bytes": 71408,
  "mime": "image/webp",
  "source": "muse",
  "sceneName": "清晨早餐摊"
 },
 "bg_17": {
  "key": "bg_17",
  "version": 1,
  "sha256": "0b9e8b32a09685978597eed61014b66a1574b0794ecca162486abf1cfd3a41df",
  "width": 720,
  "height": 1280,
  "bytes": 120346,
  "mime": "image/webp",
  "source": "muse",
  "sceneName": "夜宵大排档"
 },
 "bg_18": {
  "key": "bg_18",
  "version": 1,
  "sha256": "b0dce3dffd6c4af2add98c9d12a88d387ce404d0c7eedea00773dc69519f509e",
  "width": 720,
  "height": 1280,
  "bytes": 73604,
  "mime": "image/webp",
  "source": "muse",
  "sceneName": "高档餐厅"
 },
 "bg_19": {
  "key": "bg_19",
  "version": 1,
  "sha256": "c7295f246396044af121876a78eebdc78d2d1e03951479746c6d0013415a5b4b",
  "width": 720,
  "height": 1280,
  "bytes": 62136,
  "mime": "image/webp",
  "source": "muse",
  "sceneName": "大学教室"
 },
 "bg_20": {
  "key": "bg_20",
  "version": 1,
  "sha256": "f89bb4fc7e843cb4a9138dd76db378a8c6ad2ec5f42a51777bff2715c0b768e9",
  "width": 720,
  "height": 1280,
  "bytes": 91528,
  "mime": "image/webp",
  "source": "muse",
  "sceneName": "图书馆"
 },
 "bg_21": {
  "key": "bg_21",
  "version": 1,
  "sha256": "d7e292ec798928fdf90ed3658d84afa57704c9f03c5e95e5cb0b544c2c6f6869",
  "width": 720,
  "height": 1280,
  "bytes": 85310,
  "mime": "image/webp",
  "source": "muse",
  "sceneName": "宿舍"
 },
 "bg_22": {
  "key": "bg_22",
  "version": 1,
  "sha256": "68853b437de3eed378556ae4c2b629e5b7442cab8092959c84a969486d0000c7",
  "width": 720,
  "height": 1280,
  "bytes": 80222,
  "mime": "image/webp",
  "source": "muse",
  "sceneName": "办公室"
 },
 "bg_23": {
  "key": "bg_23",
  "version": 1,
  "sha256": "64e898ee4c085e239fe3e0c3c627fa73f09f75876054cc7d9a56798de9fcb30e",
  "width": 720,
  "height": 1280,
  "bytes": 69216,
  "mime": "image/webp",
  "source": "muse",
  "sceneName": "会议室"
 },
 "bg_24": {
  "key": "bg_24",
  "version": 1,
  "sha256": "ad2f2409be8b494ba86373ac6043c71c921051412d56f8c200c43f4681946bd5",
  "width": 720,
  "height": 1280,
  "bytes": 87928,
  "mime": "image/webp",
  "source": "muse",
  "sceneName": "写字楼大堂"
 },
 "bg_25": {
  "key": "bg_25",
  "version": 1,
  "sha256": "ba2123669d695e52b077cdcce1af0c7727511c4b328a62e67426bf3e6d0645e6",
  "width": 720,
  "height": 1280,
  "bytes": 78290,
  "mime": "image/webp",
  "source": "muse",
  "sceneName": "学校操场"
 },
 "bg_26": {
  "key": "bg_26",
  "version": 1,
  "sha256": "f03d500a4b132d535027e334bb590c69a2e6ec39d087eaceeac7d080e0bc4bb1",
  "width": 720,
  "height": 1280,
  "bytes": 124308,
  "mime": "image/webp",
  "source": "muse",
  "sceneName": "篮球场"
 },
 "bg_27": {
  "key": "bg_27",
  "version": 1,
  "sha256": "1ad5e074ffb8fa24d2713c1bbde2e3dae184c7b17f4442c7b192a6171d088786",
  "width": 720,
  "height": 1280,
  "bytes": 109346,
  "mime": "image/webp",
  "source": "muse",
  "sceneName": "书店"
 },
 "bg_28": {
  "key": "bg_28",
  "version": 1,
  "sha256": "96bbe82c72d37845bd11064b94e5a925c66d61a8da463ce0ba51ad114893f3cb",
  "width": 720,
  "height": 1280,
  "bytes": 45632,
  "mime": "image/webp",
  "source": "muse",
  "sceneName": "医院走廊"
 },
 "bg_29": {
  "key": "bg_29",
  "version": 1,
  "sha256": "62ccb945ec3329d6e10199ea0c0f53be12864d05bec1ef7e7b14487c6a3f889d",
  "width": 720,
  "height": 1280,
  "bytes": 81576,
  "mime": "image/webp",
  "source": "muse",
  "sceneName": "药店"
 },
 "bg_30": {
  "key": "bg_30",
  "version": 1,
  "sha256": "3b3b013ac88024dbb6f523cde69654ae3b3a4e823cb0465ac2fae1aa56accec5",
  "width": 720,
  "height": 1280,
  "bytes": 72666,
  "mime": "image/webp",
  "source": "muse",
  "sceneName": "银行大厅"
 },
 "bg_31": {
  "key": "bg_31",
  "version": 1,
  "sha256": "c55154c71cfa917d21801b9f8f5bfc53f6b4fc1bfa0b364aab4710098b27c3f8",
  "width": 720,
  "height": 1280,
  "bytes": 92920,
  "mime": "image/webp",
  "source": "muse",
  "sceneName": "政务大厅"
 },
 "bg_32": {
  "key": "bg_32",
  "version": 1,
  "sha256": "f5ec7b1020e27cc1b3c4d2e23389f570ac6d5b0f169162c1f6fc9e1b55b3ca0b",
  "width": 720,
  "height": 1280,
  "bytes": 112626,
  "mime": "image/webp",
  "source": "muse",
  "sceneName": "派出所门口"
 },
 "bg_33": {
  "key": "bg_33",
  "version": 1,
  "sha256": "247e19d2bd185051b221c582c2930568c563fa359614c2abfd02fe5394ce5927",
  "width": 720,
  "height": 1280,
  "bytes": 65942,
  "mime": "image/webp",
  "source": "muse",
  "sceneName": "博物馆"
 },
 "bg_34": {
  "key": "bg_34",
  "version": 1,
  "sha256": "7662342bd97b6f982e98c74aa5b45731d39e48092e537fd910752c523fc21f87",
  "width": 720,
  "height": 1280,
  "bytes": 45304,
  "mime": "image/webp",
  "source": "muse",
  "sceneName": "美术馆"
 },
 "bg_35": {
  "key": "bg_35",
  "version": 1,
  "sha256": "410613b36c724ed254c7e7211cbe84b310d4cf596f72787483e8a573b8e1c093",
  "width": 720,
  "height": 1280,
  "bytes": 60682,
  "mime": "image/webp",
  "source": "muse",
  "sceneName": "剧院"
 },
 "bg_36": {
  "key": "bg_36",
  "version": 1,
  "sha256": "85eb3889ae01632c70e85599e07925100e7159401adf5a30bf09e94e811b05df",
  "width": 720,
  "height": 1280,
  "bytes": 158692,
  "mime": "image/webp",
  "source": "muse",
  "sceneName": "寺庙"
 },
 "bg_37": {
  "key": "bg_37",
  "version": 1,
  "sha256": "d39ee159602d4b21e7d984f28fddc507238c96a763004b6f4f67ca52da5e65af",
  "width": 720,
  "height": 1280,
  "bytes": 59780,
  "mime": "image/webp",
  "source": "muse",
  "sceneName": "地铁站"
 },
 "bg_38": {
  "key": "bg_38",
  "version": 1,
  "sha256": "3554b2238a11cd81856c36c784762b07653f754acee9e99f86976e9dbc92be84",
  "width": 720,
  "height": 1280,
  "bytes": 84542,
  "mime": "image/webp",
  "source": "muse",
  "sceneName": "公交车内"
 },
 "bg_39": {
  "key": "bg_39",
  "version": 1,
  "sha256": "441ac8abbfa046294e2ab7239a15133bc5e3b92450a43c247b96131207b33ec8",
  "width": 720,
  "height": 1280,
  "bytes": 99076,
  "mime": "image/webp",
  "source": "muse",
  "sceneName": "火车站"
 },
 "bg_40": {
  "key": "bg_40",
  "version": 1,
  "sha256": "139f587eca5ae47a2ffee464e65ef919df3bc3a91f47d3cbd22b5c1217250320",
  "width": 720,
  "height": 1280,
  "bytes": 90754,
  "mime": "image/webp",
  "source": "muse",
  "sceneName": "机场"
 },
 "bg_41": {
  "key": "bg_41",
  "version": 1,
  "sha256": "aa04f1fac9b2e7349ba234c9f109be7fb332374d5dd78ce66f47ad261ccfdb47",
  "width": 720,
  "height": 1280,
  "bytes": 121946,
  "mime": "image/webp",
  "source": "muse",
  "sceneName": "停车场"
 },
 "bg_42": {
  "key": "bg_42",
  "version": 1,
  "sha256": "bb6c1f3f17ee8a47e81e3ddf1a09e247d0ff8f58eaa147b8932776eed8928568",
  "width": 720,
  "height": 1280,
  "bytes": 49250,
  "mime": "image/webp",
  "source": "muse",
  "sceneName": "地下车库"
 },
 "bg_43": {
  "key": "bg_43",
  "version": 1,
  "sha256": "e41b5b4b0776867719a41e507cb61f78edebeac2f909d80da86dacddbcb5b87a",
  "width": 720,
  "height": 1280,
  "bytes": 52152,
  "mime": "image/webp",
  "source": "muse",
  "sceneName": "电梯间"
 },
 "bg_44": {
  "key": "bg_44",
  "version": 1,
  "sha256": "f8d0bb66e1d5b76e417a31d43e5c9a6bf2918388df6c6cdf7ae6905b45eb19f5",
  "width": 720,
  "height": 1280,
  "bytes": 137396,
  "mime": "image/webp",
  "source": "muse",
  "sceneName": "街道夜市"
 },
 "bg_45": {
  "key": "bg_45",
  "version": 1,
  "sha256": "da84c398c1ac5334ec2b46c648d37466530353a37508073d7dffba8eb70e444f",
  "width": 720,
  "height": 1280,
  "bytes": 128888,
  "mime": "image/webp",
  "source": "muse",
  "sceneName": "老街巷子"
 },
 "bg_46": {
  "key": "bg_46",
  "version": 1,
  "sha256": "3a74204d1cac88caa2e2582387975d43e84693c8c464c3044d3c6968ece219c6",
  "width": 720,
  "height": 1280,
  "bytes": 115974,
  "mime": "image/webp",
  "source": "muse",
  "sceneName": "健身房"
 },
 "bg_47": {
  "key": "bg_47",
  "version": 1,
  "sha256": "be3331a9ff576d719be8dd092172821194dffb371627169328dbaf553bf96f5b",
  "width": 720,
  "height": 1280,
  "bytes": 80864,
  "mime": "image/webp",
  "source": "muse",
  "sceneName": "理发店"
 },
 "bg_48": {
  "key": "bg_48",
  "version": 1,
  "sha256": "7ece0c6c8599982adfb78d25ec4b98013bb2c3562ce7f24a8c1f523a76fc2b25",
  "width": 720,
  "height": 1280,
  "bytes": 73288,
  "mime": "image/webp",
  "source": "muse",
  "sceneName": "美甲店"
 },
 "bg_49": {
  "key": "bg_49",
  "version": 1,
  "sha256": "c4d5e414e6ba41bc99997be574b9c22e6847ad318d8532dc308bdc8fab61ef99",
  "width": 720,
  "height": 1280,
  "bytes": 93968,
  "mime": "image/webp",
  "source": "muse",
  "sceneName": "服装店"
 },
 "bg_50": {
  "key": "bg_50",
  "version": 1,
  "sha256": "4d374aa317c10c1b5b31e3ff95ead36e53425785d61878094459156c5f65d3b1",
  "width": 720,
  "height": 1280,
  "bytes": 124904,
  "mime": "image/webp",
  "source": "muse",
  "sceneName": "超市"
 },
 "bg_51": {
  "key": "bg_51",
  "version": 1,
  "sha256": "b3edb4b2cbb801fb6343983acbc176f697ad6ffe4836dcb054c2ce35a16967bb",
  "width": 720,
  "height": 1280,
  "bytes": 78174,
  "mime": "image/webp",
  "source": "muse",
  "sceneName": "网吧"
 },
 "bg_52": {
  "key": "bg_52",
  "version": 1,
  "sha256": "941bf56fc73efa11e31cec864bb111b61cb978fcd37ce9df8281623b2c4f2c74",
  "width": 720,
  "height": 1280,
  "bytes": 83104,
  "mime": "image/webp",
  "source": "muse",
  "sceneName": "KTV"
 },
 "bg_53": {
  "key": "bg_53",
  "version": 1,
  "sha256": "185ed406b97c275d05303a5947b66208b98c77fe88dc4110e48e1797a7724c52",
  "width": 720,
  "height": 1280,
  "bytes": 38748,
  "mime": "image/webp",
  "source": "muse",
  "sceneName": "电影院"
 },
 "bg_54": {
  "key": "bg_54",
  "version": 1,
  "sha256": "0d5be76f399cbc0f130eed4e8654e9dc9fa7cccd2327c81700d5d54f55b05d61",
  "width": 720,
  "height": 1280,
  "bytes": 87266,
  "mime": "image/webp",
  "source": "muse",
  "sceneName": "棋牌室"
 },
 "bg_55": {
  "key": "bg_55",
  "version": 1,
  "sha256": "055ee5b8cac256ffe54a86fe0ee5fe7f7700106eb4c97f0a4c6c9810e827c1b9",
  "width": 720,
  "height": 1280,
  "bytes": 111920,
  "mime": "image/webp",
  "source": "muse",
  "sceneName": "酒店大堂"
 },
 "bg_56": {
  "key": "bg_56",
  "version": 1,
  "sha256": "adb1fc0a346369cf76c5c13b215516948e3e0c12958278f7186c4bc19a8544d2",
  "width": 720,
  "height": 1280,
  "bytes": 88470,
  "mime": "image/webp",
  "source": "muse",
  "sceneName": "民宿房间"
 },
 "bg_57": {
  "key": "bg_57",
  "version": 1,
  "sha256": "d01e7ffbc9ecb7edcc63323f12a0415139adcbb6af78cc36fb5370f40463d978",
  "width": 720,
  "height": 1280,
  "bytes": 89838,
  "mime": "image/webp",
  "source": "muse",
  "sceneName": "阳台夜景"
 },
 "bg_58": {
  "key": "bg_58",
  "version": 1,
  "sha256": "3a41b62e28d836d53495f824df459edaae1aa55cdf7ce6761fe72fb26d6e1b89",
  "width": 720,
  "height": 1280,
  "bytes": 104078,
  "mime": "image/webp",
  "source": "muse",
  "sceneName": "黄昏天台"
 },
 "bg_59": {
  "key": "bg_59",
  "version": 1,
  "sha256": "7ebe27c40a001f39b8c9d3f9a5a12111b35ba22a55d5ff402a738c2e3d6348a2",
  "width": 720,
  "height": 1280,
  "bytes": 97488,
  "mime": "image/webp",
  "source": "muse",
  "sceneName": "酒吧"
 },
 "bg_60": {
  "key": "bg_60",
  "version": 1,
  "sha256": "f9dc20bc7de7cee882709575e062b625a422bdaba65c683439d43ea06f162682",
  "width": 720,
  "height": 1280,
  "bytes": 62098,
  "mime": "image/webp",
  "source": "muse",
  "sceneName": "清吧"
 },
 "bg_61": {
  "key": "bg_61",
  "version": 1,
  "sha256": "9e119ba6414e8b6879a2b6a5bf431f42ac28dbece8cd67bce87831cc2db321da",
  "width": 720,
  "height": 1280,
  "bytes": 109768,
  "mime": "image/webp",
  "source": "muse",
  "sceneName": "茶馆"
 },
 "bg_62": {
  "key": "bg_62",
  "version": 1,
  "sha256": "d273723393e961aa51fecd697e4ca1e15173d070115a60d70dce323d2239457c",
  "width": 720,
  "height": 1280,
  "bytes": 68774,
  "mime": "image/webp",
  "source": "muse",
  "sceneName": "高层落地窗夜景"
 },
 "bg_63": {
  "key": "bg_63",
  "version": 1,
  "sha256": "f71edf996cba81c2083154247c39560a0bcb34c8af5a85f25333de4a6702f596",
  "width": 720,
  "height": 1280,
  "bytes": 83956,
  "mime": "image/webp",
  "source": "muse",
  "sceneName": "演唱会场馆外"
 },
 "bg_64": {
  "key": "bg_64",
  "version": 1,
  "sha256": "e076a941db5ad49b7f105cd6045910e16ee6dba07b4e4e51930184eeb12a7d0f",
  "width": 720,
  "height": 1280,
  "bytes": 177162,
  "mime": "image/webp",
  "source": "muse",
  "sceneName": "公园"
 },
 "bg_65": {
  "key": "bg_65",
  "version": 1,
  "sha256": "032244d60484daa3911ecea7aaa16a87a544910fc92a39beffb06cd90e230a2d",
  "width": 720,
  "height": 1280,
  "bytes": 125194,
  "mime": "image/webp",
  "source": "muse",
  "sceneName": "河边步道"
 },
 "bg_66": {
  "key": "bg_66",
  "version": 1,
  "sha256": "de86d75b4e8488f880f7379c0c618eb736080c552d6dbafc3ad14e6e9d97436c",
  "width": 720,
  "height": 1280,
  "bytes": 81108,
  "mime": "image/webp",
  "source": "muse",
  "sceneName": "广场"
 },
 "bg_67": {
  "key": "bg_67",
  "version": 1,
  "sha256": "3d39386a1d4a1ee0b2af099accf8e77508e6dde8c848e17f0cf76c08c32a312f",
  "width": 720,
  "height": 1280,
  "bytes": 124338,
  "mime": "image/webp",
  "source": "muse",
  "sceneName": "农田"
 },
 "bg_68": {
  "key": "bg_68",
  "version": 1,
  "sha256": "3cf5e780134bb21a94a402d10f855f5ccf0e30cb18967d476d48872799eee637",
  "width": 720,
  "height": 1280,
  "bytes": 157438,
  "mime": "image/webp",
  "source": "muse",
  "sceneName": "果园"
 },
 "bg_69": {
  "key": "bg_69",
  "version": 1,
  "sha256": "14079b2cdf6c3479f716d82cd7d7786caf2cb0be2fef7f1dc7685e9e5a18f4f8",
  "width": 720,
  "height": 1280,
  "bytes": 129130,
  "mime": "image/webp",
  "source": "muse",
  "sceneName": "渔村码头"
 },
 "bg_70": {
  "key": "bg_70",
  "version": 1,
  "sha256": "5947f20c57cfda7b6d175ca2006bce4b25ae57ba2055b1b78d934a7f065aebd9",
  "width": 720,
  "height": 1280,
  "bytes": 141054,
  "mime": "image/webp",
  "source": "muse",
  "sceneName": "山间民宿"
 },
 "bg_71": {
  "key": "bg_71",
  "version": 1,
  "sha256": "1f3b395797079f6dc9a71acab10ec88ca67f2551feae757ca6e271c0aef941c8",
  "width": 720,
  "height": 1280,
  "bytes": 123894,
  "mime": "image/webp",
  "source": "muse",
  "sceneName": "雪景街道"
 },
 "bg_72": {
  "key": "bg_72",
  "version": 1,
  "sha256": "2d075d2d910f1eab22e8b396987a34475819ba9b9e66a6b9a0ed8b9e4f15c01b",
  "width": 720,
  "height": 1280,
  "bytes": 144994,
  "mime": "image/webp",
  "source": "muse",
  "sceneName": "雨天街头"
 },
 "bg_73": {
  "key": "bg_73",
  "version": 1,
  "sha256": "cd3ba66ae6a84088090014d634047e78887dd0d46128a1fbb665076e2cd3157b",
  "width": 720,
  "height": 1280,
  "bytes": 75896,
  "mime": "image/webp",
  "source": "muse",
  "sceneName": "游泳馆"
 },
 "bg_74": {
  "key": "bg_74",
  "version": 1,
  "sha256": "3b1efd74960172b194578ff42d4f3fd3198057c6f5af1507b772f1da78c5061d",
  "width": 720,
  "height": 1280,
  "bytes": 102938,
  "mime": "image/webp",
  "source": "muse",
  "sceneName": "温泉"
 },
 "bg_75": {
  "key": "bg_75",
  "version": 1,
  "sha256": "0a1ebc9b05f4c545b94a0427106c9585b02ac16e4e481c42b33ed0340ebfe1f4",
  "width": 720,
  "height": 1280,
  "bytes": 85188,
  "mime": "image/webp",
  "source": "muse",
  "sceneName": "滑雪场"
 },
 "bg_76": {
  "key": "bg_76",
  "version": 1,
  "sha256": "b2bdea22e7564de3e960732b1660e0cbc2c3020098fcb1358234906421f31fd8",
  "width": 720,
  "height": 1280,
  "bytes": 82198,
  "mime": "image/webp",
  "source": "muse",
  "sceneName": "海边沙滩"
 },
 "bg_77": {
  "key": "bg_77",
  "version": 1,
  "sha256": "39773282f6494bdef0572d9f8483b0ffd081278f0083b8b04eea94872a955263",
  "width": 720,
  "height": 1280,
  "bytes": 101958,
  "mime": "image/webp",
  "source": "muse",
  "sceneName": "湖边"
 },
 "bg_78": {
  "key": "bg_78",
  "version": 1,
  "sha256": "a4939e6bfa7185d36dd4c512806f5e77d3aff2c16ba30f57e610db698bb5793c",
  "width": 720,
  "height": 1280,
  "bytes": 147782,
  "mime": "image/webp",
  "source": "muse",
  "sceneName": "古镇"
 },
 "bg_79": {
  "key": "bg_79",
  "version": 1,
  "sha256": "3ff476240f73370498180d6099870fbbf47e43b7973feeabbdc0f6b51dfff60e",
  "width": 720,
  "height": 1280,
  "bytes": 111076,
  "mime": "image/webp",
  "source": "muse",
  "sceneName": "江南水乡"
 },
 "bg_80": {
  "key": "bg_80",
  "version": 1,
  "sha256": "0e3d37641e4a9493ff99fa9686fe1b51f0755f915cf10e6d40c22322787f264c",
  "width": 720,
  "height": 1280,
  "bytes": 102772,
  "mime": "image/webp",
  "source": "muse",
  "sceneName": "露营地"
 },
 "bg_81": {
  "key": "bg_81",
  "version": 1,
  "sha256": "e39507ced74ae679f64649af8696e78628c0b3887847b79319ad9deaec55c701",
  "width": 720,
  "height": 1280,
  "bytes": 120168,
  "mime": "image/webp",
  "source": "muse",
  "sceneName": "别墅花园"
 },
 "bg_82": {
  "key": "bg_82",
  "version": 1,
  "sha256": "e571372579cf3e7c90d637ea0b67fcfab51010f3b44bc26682a773f1afcd0f82",
  "width": 720,
  "height": 1280,
  "bytes": 143696,
  "mime": "image/webp",
  "source": "muse",
  "sceneName": "城中村"
 },
 "bg_83": {
  "key": "bg_83",
  "version": 1,
  "sha256": "edaf679151f77e3e225093ba2b2bbdac4fac38777b6ae9b145bbcb71d5dee134",
  "width": 720,
  "height": 1280,
  "bytes": 75736,
  "mime": "image/webp",
  "source": "muse",
  "sceneName": "工业园区"
 },
 "bg_84": {
  "key": "bg_84",
  "version": 1,
  "sha256": "4ed70fe2e1a68ca2ba4c6ca725f0bfd28a3aed8f87f360a1e3428cf6afc4ab18",
  "width": 720,
  "height": 1280,
  "bytes": 98672,
  "mime": "image/webp",
  "source": "muse",
  "sceneName": "工厂车间"
 },
 "bg_85": {
  "key": "bg_85",
  "version": 1,
  "sha256": "3d4b6d32a46af926728f68732faf1088ac40a3829ebf6be1f30c8795dd7dd15c",
  "width": 720,
  "height": 1280,
  "bytes": 105426,
  "mime": "image/webp",
  "source": "muse",
  "sceneName": "仓库"
 },
 "bg_86": {
  "key": "bg_86",
  "version": 1,
  "sha256": "b5730c0f027119d415a8d9cfda8d354e5d4afe0367d1a7f9b1aa361de79fc00b",
  "width": 720,
  "height": 1280,
  "bytes": 118294,
  "mime": "image/webp",
  "source": "muse",
  "sceneName": "工地"
 },
 "bg_87": {
  "key": "bg_87",
  "version": 1,
  "sha256": "1537e26e15ee0a99b5aaaedf77a3c63fc8f956217928e7eb8e26828bc9cb3094",
  "width": 720,
  "height": 1280,
  "bytes": 51238,
  "mime": "image/webp",
  "source": "muse",
  "sceneName": "婚纱店"
 },
 "bg_88": {
  "key": "bg_88",
  "version": 1,
  "sha256": "8a27f1025df813ea2a83daf4031e13b3bd3a16000072a2efb85e3a800638569d",
  "width": 720,
  "height": 1280,
  "bytes": 145244,
  "mime": "image/webp",
  "source": "muse",
  "sceneName": "花店"
 },
 "bg_89": {
  "key": "bg_89",
  "version": 1,
  "sha256": "0a97a94168427489fb38c2390fded8742106b35922ab3743c4161893386af480",
  "width": 720,
  "height": 1280,
  "bytes": 96614,
  "mime": "image/webp",
  "source": "muse",
  "sceneName": "宠物店"
 },
 "bg_90": {
  "key": "bg_90",
  "version": 1,
  "sha256": "f6f71791bcb2622632d827bae1908d3f22951858273e44cbc2b1f0f5ed2a8e07",
  "width": 720,
  "height": 1280,
  "bytes": 45248,
  "mime": "image/webp",
  "source": "muse",
  "sceneName": "台球厅"
 }
};

/** 背景图总数（bg_01…bg_90）。 */
export const BG_ASSET_COUNT = 90;
