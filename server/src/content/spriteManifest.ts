/**
 * galgame 立绘资产清单（Wave 20，648 条已同步自 sprite-assets/manifest.json）。
 * 648 张 = 2 性别 × 9 年龄档 × 36 槽位，九宫格纯色底人像抠图去底的透明 PNG，
 * 键 sprite_<f|m>_<band>_<01..36>，与头像池同槽位（同一 NPC 头像与立绘同人）。
 * 容貌分档：01-12=60-69 普通、13-24=40-59、25-36=<40，缺陷随分数降低递增。
 * 图片二进制不入仓，进线上 assets；本清单供 importSpriteAsset 导入核对。
 * 立绘缺失时前端回退头像/字母占位。
 */
export interface SpriteAssetManifestEntry {
  key: string;
  version: number;
  sha256: string;
  width: number;
  height: number;
  bytes: number;
  mime: string;
  source: "muse";
}

export const SPRITE_ASSET_MANIFEST: Record<string, SpriteAssetManifestEntry> = {
 "sprite_f_0_11_01": {
  "key": "sprite_f_0_11_01",
  "version": 1,
  "sha256": "16770ab8fc429759d93da4beddf12fc54e8fbc6f71d659c349118c3633914b62",
  "width": 576,
  "height": 1024,
  "bytes": 78434,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_0_11_02": {
  "key": "sprite_f_0_11_02",
  "version": 1,
  "sha256": "2e52b381a68b67147d4b1d01f7453f8cb4d71bf05b40bbfd6b03a2cde43a40dd",
  "width": 576,
  "height": 1024,
  "bytes": 70409,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_0_11_03": {
  "key": "sprite_f_0_11_03",
  "version": 1,
  "sha256": "d364e8722363211a1ef36ebdc7173425b6493a3d18efd1cee601b300f1d5bf14",
  "width": 576,
  "height": 1024,
  "bytes": 105964,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_0_11_04": {
  "key": "sprite_f_0_11_04",
  "version": 1,
  "sha256": "c627e812367bce9b51e2420e1f977b320f578abb141c37369b2df3f69ca81102",
  "width": 576,
  "height": 1024,
  "bytes": 93008,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_0_11_05": {
  "key": "sprite_f_0_11_05",
  "version": 1,
  "sha256": "c0634baa27f215f899a2736f8ac639c258bdc025c5789395ac52a162140edf08",
  "width": 576,
  "height": 1024,
  "bytes": 77383,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_0_11_06": {
  "key": "sprite_f_0_11_06",
  "version": 1,
  "sha256": "4428bab1ce0814ea8578a83aae46b66a211ca274895f6b4616b7021ab1b04540",
  "width": 576,
  "height": 1024,
  "bytes": 92807,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_0_11_07": {
  "key": "sprite_f_0_11_07",
  "version": 1,
  "sha256": "faa7904866466140fa0786ca438e9f69e2e057f138043604c87babb4154a1ac6",
  "width": 576,
  "height": 1024,
  "bytes": 126048,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_0_11_08": {
  "key": "sprite_f_0_11_08",
  "version": 1,
  "sha256": "31800c477fe03720fbf006275184dfeaeb5c3708a1be54683f8472fc1a4fa33b",
  "width": 576,
  "height": 1024,
  "bytes": 86941,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_0_11_09": {
  "key": "sprite_f_0_11_09",
  "version": 1,
  "sha256": "e8618c521b7c3b1dd235a6b659c6c05a702964d9bc15a5b2e1d83f900d2aed96",
  "width": 576,
  "height": 1024,
  "bytes": 154147,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_0_11_10": {
  "key": "sprite_f_0_11_10",
  "version": 1,
  "sha256": "5a0fa6d30dcb3d9807cb2056caa803991554040d26e923c013e7e1fe257f6a9c",
  "width": 576,
  "height": 1024,
  "bytes": 87488,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_0_11_11": {
  "key": "sprite_f_0_11_11",
  "version": 1,
  "sha256": "30d48d56f7642246efac01ad9f6b5fe45f4a3edc600b860b21ed8ef023434d57",
  "width": 576,
  "height": 1024,
  "bytes": 76724,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_0_11_12": {
  "key": "sprite_f_0_11_12",
  "version": 1,
  "sha256": "b80cd8bb4fe3f0369b79e7c47d1b233965842ef2e64f988dcb949a247839cf27",
  "width": 576,
  "height": 1024,
  "bytes": 77407,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_0_11_13": {
  "key": "sprite_f_0_11_13",
  "version": 1,
  "sha256": "782ad677f1df37a97c23fd413ca632f6476307b28b7b2e623d73c45ddf177fe5",
  "width": 576,
  "height": 1024,
  "bytes": 98068,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_0_11_14": {
  "key": "sprite_f_0_11_14",
  "version": 1,
  "sha256": "f419edf8f55ecf1913b78042f6cad82eb297cb48090e815542a1421939471702",
  "width": 576,
  "height": 1024,
  "bytes": 110933,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_0_11_15": {
  "key": "sprite_f_0_11_15",
  "version": 1,
  "sha256": "647d2dedf43269e6a223cde877adaf84cc49abcbe2e1e0ab937df24536237105",
  "width": 576,
  "height": 1024,
  "bytes": 86232,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_0_11_16": {
  "key": "sprite_f_0_11_16",
  "version": 1,
  "sha256": "fdf54b53e81c20930fe4390e4815cb44d16734a43e9566908d57cf609a6fcd03",
  "width": 576,
  "height": 1024,
  "bytes": 88538,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_0_11_17": {
  "key": "sprite_f_0_11_17",
  "version": 1,
  "sha256": "2e9f419fe7e236f72405fd980edcbf6ec579c3a96ac6e1dd82b83178d6c4585e",
  "width": 576,
  "height": 1024,
  "bytes": 133118,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_0_11_18": {
  "key": "sprite_f_0_11_18",
  "version": 1,
  "sha256": "dc66f246ac8ea43e8edcb7066417d8733d2f399aa44f9757492280c9ed6af7b1",
  "width": 576,
  "height": 1024,
  "bytes": 108963,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_0_11_19": {
  "key": "sprite_f_0_11_19",
  "version": 1,
  "sha256": "31570e99b4bea0ea231c15267868394d14d6befe40005e9ced5cb4e8c7a1e61c",
  "width": 576,
  "height": 1024,
  "bytes": 108228,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_0_11_20": {
  "key": "sprite_f_0_11_20",
  "version": 1,
  "sha256": "56ed4cbb870d3cdc9007c46ea5d8ec75bf70e65c423a0b7c23e524abd4ca6aa2",
  "width": 576,
  "height": 1024,
  "bytes": 145507,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_0_11_21": {
  "key": "sprite_f_0_11_21",
  "version": 1,
  "sha256": "e0ba2dc4172ad8a116b1fea040c833de39bdce8e76d31b1ace5746b17fa93fe5",
  "width": 576,
  "height": 1024,
  "bytes": 121684,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_0_11_22": {
  "key": "sprite_f_0_11_22",
  "version": 1,
  "sha256": "050774cf6426057b963abca907300b6cfedc78d5a24367058fc25c6d26d009c2",
  "width": 576,
  "height": 1024,
  "bytes": 107427,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_0_11_23": {
  "key": "sprite_f_0_11_23",
  "version": 1,
  "sha256": "b4bdcfeb8eda96042fa717c597be77953698cf766b8d9309843a1e50d8564a60",
  "width": 576,
  "height": 1024,
  "bytes": 141958,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_0_11_24": {
  "key": "sprite_f_0_11_24",
  "version": 1,
  "sha256": "462f95306bc092f5e87a6e8002736f5f4777e69f2fc5a36b0df33ce135456bb7",
  "width": 576,
  "height": 1024,
  "bytes": 106656,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_0_11_25": {
  "key": "sprite_f_0_11_25",
  "version": 1,
  "sha256": "0251b1dd7022dae4da6f8cf1143adf05aec430c7d5f00602b026a778b97af247",
  "width": 576,
  "height": 1024,
  "bytes": 157270,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_0_11_26": {
  "key": "sprite_f_0_11_26",
  "version": 1,
  "sha256": "c0831e8d3468d7fd98638180c5a9d67272da255ce03740a5af46248738996baf",
  "width": 576,
  "height": 1024,
  "bytes": 106582,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_0_11_27": {
  "key": "sprite_f_0_11_27",
  "version": 1,
  "sha256": "20bc6eb11205821bed58b45ba93957f7349995712f8e4f70ccd072f57dbcd91d",
  "width": 576,
  "height": 1024,
  "bytes": 134733,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_0_11_28": {
  "key": "sprite_f_0_11_28",
  "version": 1,
  "sha256": "9c36664b848adef9581b7fcaf2091b3736621dd72925a0195b83aa2544079cf4",
  "width": 576,
  "height": 1024,
  "bytes": 88062,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_0_11_29": {
  "key": "sprite_f_0_11_29",
  "version": 1,
  "sha256": "09f3b960f22886af361f7064507886c4fc1571d742dec62fce6ea4a1ce8dad42",
  "width": 576,
  "height": 1024,
  "bytes": 148119,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_0_11_30": {
  "key": "sprite_f_0_11_30",
  "version": 1,
  "sha256": "ca328e9f74b50b9e2211697e46728ed245e63ae7ec2b187425c8270defcee21d",
  "width": 576,
  "height": 1024,
  "bytes": 83489,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_0_11_31": {
  "key": "sprite_f_0_11_31",
  "version": 1,
  "sha256": "a9488371b763136e6cf4a2614eba6aa3f514f140a997c41f7b4db91d40633637",
  "width": 576,
  "height": 1024,
  "bytes": 98183,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_0_11_32": {
  "key": "sprite_f_0_11_32",
  "version": 1,
  "sha256": "9b820a8fb26a3b288ed2d63100791b418a55643990fb2ed6c18c1ff91d8d8636",
  "width": 576,
  "height": 1024,
  "bytes": 101846,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_0_11_33": {
  "key": "sprite_f_0_11_33",
  "version": 1,
  "sha256": "7914f1060337fcd72fcbbecb77a9882fa93d54694ecc2513037a710eeda768fe",
  "width": 576,
  "height": 1024,
  "bytes": 169542,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_0_11_34": {
  "key": "sprite_f_0_11_34",
  "version": 1,
  "sha256": "986ed51c3687c1ff19c9df109e3d3d7ef470a982e911816a47d8c694beeebe4f",
  "width": 576,
  "height": 1024,
  "bytes": 131329,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_0_11_35": {
  "key": "sprite_f_0_11_35",
  "version": 1,
  "sha256": "74bce59aa080615258ca506fa8df7dbdea6431c94d435533ce2734e16e8592c0",
  "width": 576,
  "height": 1024,
  "bytes": 85910,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_0_11_36": {
  "key": "sprite_f_0_11_36",
  "version": 1,
  "sha256": "e8a835402f9d647d2ba83a680dc05788ef61df4d2d7241505774265f9296c8e8",
  "width": 576,
  "height": 1024,
  "bytes": 120443,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_12_14_01": {
  "key": "sprite_f_12_14_01",
  "version": 1,
  "sha256": "1193c280463acc2c557fb6a1789f5bb1ce4a191fef7c9b4416505c45ae7f51c3",
  "width": 576,
  "height": 1024,
  "bytes": 60403,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_12_14_02": {
  "key": "sprite_f_12_14_02",
  "version": 1,
  "sha256": "9d332fc308eb71eb64b9f887918cc2019b971a232fa96527707b78788eff7fac",
  "width": 576,
  "height": 1024,
  "bytes": 80226,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_12_14_03": {
  "key": "sprite_f_12_14_03",
  "version": 1,
  "sha256": "b6c0e15d63f038c6dc2d9077292abc65542bc70d5d6d866eb4479ff544a45b78",
  "width": 576,
  "height": 1024,
  "bytes": 100509,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_12_14_04": {
  "key": "sprite_f_12_14_04",
  "version": 1,
  "sha256": "33d693700f5decbd9806f79059cc7fb6bed1f4ee09304c53bc09624e095f8267",
  "width": 576,
  "height": 1024,
  "bytes": 78040,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_12_14_05": {
  "key": "sprite_f_12_14_05",
  "version": 1,
  "sha256": "f42f493680d54a719dd886bae3c8a12e10bde05be15c642300ea2eff7a203e23",
  "width": 576,
  "height": 1024,
  "bytes": 90377,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_12_14_06": {
  "key": "sprite_f_12_14_06",
  "version": 1,
  "sha256": "c2d15f135a334ffed40728ec70761463978dd7fceaeb6beb1309854ce6772bb7",
  "width": 576,
  "height": 1024,
  "bytes": 73108,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_12_14_07": {
  "key": "sprite_f_12_14_07",
  "version": 1,
  "sha256": "02ca91114199252850273d6e0a2ba957091d1d2650ddb74a3b137efb5f8da914",
  "width": 576,
  "height": 1024,
  "bytes": 117547,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_12_14_08": {
  "key": "sprite_f_12_14_08",
  "version": 1,
  "sha256": "1a9d0280886fe63eb6d476f1043020541da4e07ee78e2ecc17cf651fa6180c25",
  "width": 576,
  "height": 1024,
  "bytes": 143716,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_12_14_09": {
  "key": "sprite_f_12_14_09",
  "version": 1,
  "sha256": "82d9a2dc24cbf14535eeccd9731e5333caa34d2316a44daf1e6c0f26abbf626a",
  "width": 576,
  "height": 1024,
  "bytes": 107510,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_12_14_10": {
  "key": "sprite_f_12_14_10",
  "version": 1,
  "sha256": "f34e4c90d13dbf91bad18036abcda0349df75173678173b9b9ab4d642e509cc3",
  "width": 576,
  "height": 1024,
  "bytes": 66080,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_12_14_11": {
  "key": "sprite_f_12_14_11",
  "version": 1,
  "sha256": "9a48575fe4ac738cc7f3eafb20b6ddfbac26a28d167e15daa8e6a48105fc81bb",
  "width": 576,
  "height": 1024,
  "bytes": 76237,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_12_14_12": {
  "key": "sprite_f_12_14_12",
  "version": 1,
  "sha256": "3b7713490e8efd7a7ca2f91e6fb7cb4ec8b8ab898a2ab1520312d9d74ef37013",
  "width": 576,
  "height": 1024,
  "bytes": 76807,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_12_14_13": {
  "key": "sprite_f_12_14_13",
  "version": 1,
  "sha256": "8b75261eeb49b1d4c69bbf02a38cacc59d475c68824eb394811c047605f552d8",
  "width": 576,
  "height": 1024,
  "bytes": 91024,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_12_14_14": {
  "key": "sprite_f_12_14_14",
  "version": 1,
  "sha256": "0aaf9671a6ae63024de5a7945a7d80e14d516999f42da964e6d39fbf7c319b98",
  "width": 576,
  "height": 1024,
  "bytes": 109596,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_12_14_15": {
  "key": "sprite_f_12_14_15",
  "version": 1,
  "sha256": "6e99ad1289c2e8ac04b0e5b3a9cde13b0ea29b8cc0a27cd05e534371d716fd81",
  "width": 576,
  "height": 1024,
  "bytes": 92221,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_12_14_16": {
  "key": "sprite_f_12_14_16",
  "version": 1,
  "sha256": "bf20372e26a49269798229bddc2c1e38addfa562d9fdc89aaaf760b62532041e",
  "width": 576,
  "height": 1024,
  "bytes": 90058,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_12_14_17": {
  "key": "sprite_f_12_14_17",
  "version": 1,
  "sha256": "98133eb613e65c8ee94fad83c98ff9bbe153566b8ea03eec1f9cec2524bfbdc2",
  "width": 576,
  "height": 1024,
  "bytes": 131089,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_12_14_18": {
  "key": "sprite_f_12_14_18",
  "version": 1,
  "sha256": "5740a8b1aec7b1102f3ab9882dddef7ff5a1d37653bf86cbb4d0d48e212afcc2",
  "width": 576,
  "height": 1024,
  "bytes": 95048,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_12_14_19": {
  "key": "sprite_f_12_14_19",
  "version": 1,
  "sha256": "79489450ccd2662abf097cbcfab7d132c5b2cde0c8c4bd9a0e264afc9f8392c3",
  "width": 576,
  "height": 1024,
  "bytes": 109578,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_12_14_20": {
  "key": "sprite_f_12_14_20",
  "version": 1,
  "sha256": "d55ab31773c8eeedf3c52a36eb9f9060056b41d350ea4b6a4e2f1a6822cfab07",
  "width": 576,
  "height": 1024,
  "bytes": 146752,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_12_14_21": {
  "key": "sprite_f_12_14_21",
  "version": 1,
  "sha256": "ec642180f1358f01eb616d288fdb4d7994595b50dfc6837cd8fc59ee55e21eb7",
  "width": 576,
  "height": 1024,
  "bytes": 99122,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_12_14_22": {
  "key": "sprite_f_12_14_22",
  "version": 1,
  "sha256": "7ac4c574366d809dec16da5ae81aad8e0f2f5a394b65d36f1ccc00506649c743",
  "width": 576,
  "height": 1024,
  "bytes": 111937,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_12_14_23": {
  "key": "sprite_f_12_14_23",
  "version": 1,
  "sha256": "8640b9df3609c4a5b1e7b1ff07a015332039d381008aa1b799895ea54d440292",
  "width": 576,
  "height": 1024,
  "bytes": 129043,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_12_14_24": {
  "key": "sprite_f_12_14_24",
  "version": 1,
  "sha256": "f417c89652f5351a65365ed64c9be2d1fb78224e36ed70880ed916768b3f4b2f",
  "width": 576,
  "height": 1024,
  "bytes": 98149,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_12_14_25": {
  "key": "sprite_f_12_14_25",
  "version": 1,
  "sha256": "a5bff7cee1e2cf676dbc45b75851a597f4ae45bb0c48eab91e113ced669c32a4",
  "width": 576,
  "height": 1024,
  "bytes": 103562,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_12_14_26": {
  "key": "sprite_f_12_14_26",
  "version": 1,
  "sha256": "36a792a062cacf54d6c578b46c4f53fea349a19781e44a96236f0c0e79e21ae3",
  "width": 576,
  "height": 1024,
  "bytes": 136411,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_12_14_27": {
  "key": "sprite_f_12_14_27",
  "version": 1,
  "sha256": "e6e22576e0f05467f99165f8739c4429cd71701e22d1f50cc3a2d8e6359334b3",
  "width": 576,
  "height": 1024,
  "bytes": 142114,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_12_14_28": {
  "key": "sprite_f_12_14_28",
  "version": 1,
  "sha256": "c04401f8f9ff4c2624c7e9782c412206c8e46a0914e10b680f130b8ac02a046a",
  "width": 576,
  "height": 1024,
  "bytes": 93243,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_12_14_29": {
  "key": "sprite_f_12_14_29",
  "version": 1,
  "sha256": "7521e4d6aa951b103343a4da1e04e04bd4e34d3d535f29fe31a2e784f041b9b1",
  "width": 576,
  "height": 1024,
  "bytes": 123242,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_12_14_30": {
  "key": "sprite_f_12_14_30",
  "version": 1,
  "sha256": "0cc471ef28a8a3f38276ff344e687c22246578d37bad4a47b803601b5923ff66",
  "width": 576,
  "height": 1024,
  "bytes": 106406,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_12_14_31": {
  "key": "sprite_f_12_14_31",
  "version": 1,
  "sha256": "f87356c65c0c49e3dfb2b896e4c5e18e9b22cfdd7083b9db2bf20902bdf2f7d6",
  "width": 576,
  "height": 1024,
  "bytes": 134605,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_12_14_32": {
  "key": "sprite_f_12_14_32",
  "version": 1,
  "sha256": "5c06dfa54b44d18d1c36f27e061ea34d08bd7532ac4319b18e9167ec2100d78c",
  "width": 576,
  "height": 1024,
  "bytes": 135657,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_12_14_33": {
  "key": "sprite_f_12_14_33",
  "version": 1,
  "sha256": "700d49264528959d908edc1739989d013c48806861d6a01b398e64b74dd18d1f",
  "width": 576,
  "height": 1024,
  "bytes": 127125,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_12_14_34": {
  "key": "sprite_f_12_14_34",
  "version": 1,
  "sha256": "d6024ab39aef78dd1070a19eb2d64682d5ab025f33a99c800ccbde9eb7a8da97",
  "width": 576,
  "height": 1024,
  "bytes": 87117,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_12_14_35": {
  "key": "sprite_f_12_14_35",
  "version": 1,
  "sha256": "a21c1e5fd9770c78ccd9b2f109935e157bf7b6baae5d648b7a1803f720cb38f6",
  "width": 576,
  "height": 1024,
  "bytes": 119336,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_12_14_36": {
  "key": "sprite_f_12_14_36",
  "version": 1,
  "sha256": "abdf2a0c6937684b1cfc864a737b3f46c6a8f310056305ba865b040f84ed30f9",
  "width": 576,
  "height": 1024,
  "bytes": 92788,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_15_17_01": {
  "key": "sprite_f_15_17_01",
  "version": 1,
  "sha256": "77f508481d327fd9a12a7cfb52a43e4fc2634d5933b301bf79eebff4697517cd",
  "width": 576,
  "height": 1024,
  "bytes": 62621,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_15_17_02": {
  "key": "sprite_f_15_17_02",
  "version": 1,
  "sha256": "1593ffcc17c92d477862a66d6e4be82f90c735cb92ad17c2784d5a008c34a0c6",
  "width": 576,
  "height": 1024,
  "bytes": 76454,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_15_17_03": {
  "key": "sprite_f_15_17_03",
  "version": 1,
  "sha256": "417e0105993c3411ee37ffa9bf999c69846bf3dd98a83b458aa42d01ac0184bf",
  "width": 576,
  "height": 1024,
  "bytes": 103887,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_15_17_04": {
  "key": "sprite_f_15_17_04",
  "version": 1,
  "sha256": "937b826a11f82ab7b90cbb100da60346806ff7ce6d78b125f6222258f9c1762c",
  "width": 576,
  "height": 1024,
  "bytes": 65851,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_15_17_05": {
  "key": "sprite_f_15_17_05",
  "version": 1,
  "sha256": "0a9afe3eb532863a433bd01058f4df67969c5f9b00b555261140140ba81369c2",
  "width": 576,
  "height": 1024,
  "bytes": 76513,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_15_17_06": {
  "key": "sprite_f_15_17_06",
  "version": 1,
  "sha256": "fd7a8dc8cf4b6f2aa7221ad574d3b09664dc030240102158215ec4ef87d4d702",
  "width": 576,
  "height": 1024,
  "bytes": 100833,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_15_17_07": {
  "key": "sprite_f_15_17_07",
  "version": 1,
  "sha256": "1c8abec414c132fc7e7714959c77a363c93c26a984a1e621906c626e4b35ec11",
  "width": 576,
  "height": 1024,
  "bytes": 102637,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_15_17_08": {
  "key": "sprite_f_15_17_08",
  "version": 1,
  "sha256": "5e32e26823c81ed4bd130e0a1c73dd960869aa569c118c8b2762a7f75684849a",
  "width": 576,
  "height": 1024,
  "bytes": 131872,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_15_17_09": {
  "key": "sprite_f_15_17_09",
  "version": 1,
  "sha256": "a18b9c35dfa0404a9bb58ba9e44162dc5e14432c81d1be45b1bf73a668c7ba40",
  "width": 576,
  "height": 1024,
  "bytes": 68017,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_15_17_10": {
  "key": "sprite_f_15_17_10",
  "version": 1,
  "sha256": "de7849d4293c2f2f6bcabb8c4efcfb581e6915ab78672754da8318ed7405130d",
  "width": 576,
  "height": 1024,
  "bytes": 68146,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_15_17_11": {
  "key": "sprite_f_15_17_11",
  "version": 1,
  "sha256": "9cc1b05d61f2b311dc5260a8973641b2d4f80b6c051ae590463b7a307e20e32b",
  "width": 576,
  "height": 1024,
  "bytes": 84888,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_15_17_12": {
  "key": "sprite_f_15_17_12",
  "version": 1,
  "sha256": "d2de619bfc0da374d14b0aeb62da516f3cc2d7fe061d0076e6e672b461dd33a2",
  "width": 576,
  "height": 1024,
  "bytes": 87632,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_15_17_13": {
  "key": "sprite_f_15_17_13",
  "version": 1,
  "sha256": "7adb5587ca832329158fb932d9b06fa1de09de759cfff565658aad2b0844f39d",
  "width": 576,
  "height": 1024,
  "bytes": 97950,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_15_17_14": {
  "key": "sprite_f_15_17_14",
  "version": 1,
  "sha256": "855ed8eee3b3e9aaa14610662ba70548dd7ce55add69dc4a72a9f1ae2c1fe25c",
  "width": 576,
  "height": 1024,
  "bytes": 121647,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_15_17_15": {
  "key": "sprite_f_15_17_15",
  "version": 1,
  "sha256": "4a973501de7746ffddaacb689528b9f3098117d778c8621e7b631955a4ef790d",
  "width": 576,
  "height": 1024,
  "bytes": 97985,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_15_17_16": {
  "key": "sprite_f_15_17_16",
  "version": 1,
  "sha256": "bf9305dad7315fabb33b521713b624d38f7a4c8cc097ba158b8e7862267a39a3",
  "width": 576,
  "height": 1024,
  "bytes": 80504,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_15_17_17": {
  "key": "sprite_f_15_17_17",
  "version": 1,
  "sha256": "88cd7f791742b91d36f2b5e8694011b831ca5c5b024bacf75ff302fdad6088bb",
  "width": 576,
  "height": 1024,
  "bytes": 111359,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_15_17_18": {
  "key": "sprite_f_15_17_18",
  "version": 1,
  "sha256": "46e60db0ee2c32dde23316640893f8a1726fed9f2462fddca695461a72764990",
  "width": 576,
  "height": 1024,
  "bytes": 101926,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_15_17_19": {
  "key": "sprite_f_15_17_19",
  "version": 1,
  "sha256": "8958a8cd8ff3126209fb7fe2da253daa19dd20f8d593d7d68f1b99352feea414",
  "width": 576,
  "height": 1024,
  "bytes": 98193,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_15_17_20": {
  "key": "sprite_f_15_17_20",
  "version": 1,
  "sha256": "50d1edf3535e6942a38f983a0b65ab1b4ce77b7858e784daa6538686f02438ed",
  "width": 576,
  "height": 1024,
  "bytes": 138665,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_15_17_21": {
  "key": "sprite_f_15_17_21",
  "version": 1,
  "sha256": "cf12976098d40ac8d7814a1bb1c749ae28da03385a89e14269baf18451d924cf",
  "width": 576,
  "height": 1024,
  "bytes": 94462,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_15_17_22": {
  "key": "sprite_f_15_17_22",
  "version": 1,
  "sha256": "25e34a41cefebbff16f69f8c45621373a6576f532eb1d7ba27195590f84f52bd",
  "width": 576,
  "height": 1024,
  "bytes": 116742,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_15_17_23": {
  "key": "sprite_f_15_17_23",
  "version": 1,
  "sha256": "6643c5160bffc76e67880f2295f29486b891477b30be478570b273d125715222",
  "width": 576,
  "height": 1024,
  "bytes": 133173,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_15_17_24": {
  "key": "sprite_f_15_17_24",
  "version": 1,
  "sha256": "b9550a4f3bc03d625925608c834963265eb87a35db2a67f2985521a5dab733ee",
  "width": 576,
  "height": 1024,
  "bytes": 105756,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_15_17_25": {
  "key": "sprite_f_15_17_25",
  "version": 1,
  "sha256": "2b18e093ec4293e3bbeebcb820b4aee65b21338bb4a23d0d7bef3b9bdf2408df",
  "width": 576,
  "height": 1024,
  "bytes": 101354,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_15_17_26": {
  "key": "sprite_f_15_17_26",
  "version": 1,
  "sha256": "6fea0163b904fa00a54af87801823c1d2c01c989691a149a19e7120f0705188c",
  "width": 576,
  "height": 1024,
  "bytes": 133809,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_15_17_27": {
  "key": "sprite_f_15_17_27",
  "version": 1,
  "sha256": "6036de11d3d25de941ef3caffd45840d7b99d7b2f47a0f8a8763c3b116e046f2",
  "width": 576,
  "height": 1024,
  "bytes": 145467,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_15_17_28": {
  "key": "sprite_f_15_17_28",
  "version": 1,
  "sha256": "15989d891b89c068bf4faac363a074cc64bc5ef5c7ed9a421a8d2c22ec83a5bf",
  "width": 576,
  "height": 1024,
  "bytes": 86031,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_15_17_29": {
  "key": "sprite_f_15_17_29",
  "version": 1,
  "sha256": "45f4758ef21d0e1a600145601080cb9b71d3e9dade8d24b1478710d3efcfe6f7",
  "width": 576,
  "height": 1024,
  "bytes": 118417,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_15_17_30": {
  "key": "sprite_f_15_17_30",
  "version": 1,
  "sha256": "d0b8d846f19006c88927ac54f2d212a45bc5860f00fd58eb5e9907d1554cb4e5",
  "width": 576,
  "height": 1024,
  "bytes": 88028,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_15_17_31": {
  "key": "sprite_f_15_17_31",
  "version": 1,
  "sha256": "484fb1472d6b5fda0e000cb639fcfda2786da107df084a8325398d537417e312",
  "width": 576,
  "height": 1024,
  "bytes": 123208,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_15_17_32": {
  "key": "sprite_f_15_17_32",
  "version": 1,
  "sha256": "7359d164d089f500fe9e2d58bd0a8274c2b0e924660b357aebcedda477030804",
  "width": 576,
  "height": 1024,
  "bytes": 117101,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_15_17_33": {
  "key": "sprite_f_15_17_33",
  "version": 1,
  "sha256": "0291a5a577c688796d7ed8f56067e0502fb1aa3dfa64a877f898c818d2f61bec",
  "width": 576,
  "height": 1024,
  "bytes": 106460,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_15_17_34": {
  "key": "sprite_f_15_17_34",
  "version": 1,
  "sha256": "020ed89dcdca5d38a4dfc6ca99c17a29ef147b15c2f40072685c8b7dc7809ede",
  "width": 576,
  "height": 1024,
  "bytes": 83487,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_15_17_35": {
  "key": "sprite_f_15_17_35",
  "version": 1,
  "sha256": "0bf341b6510aeda7786013132f50dd70d0fe946023cf3be5eb15240b5d190ffb",
  "width": 576,
  "height": 1024,
  "bytes": 113237,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_15_17_36": {
  "key": "sprite_f_15_17_36",
  "version": 1,
  "sha256": "afa43ab7d8dcb22ece1ec16e7cf636cda33bc8c7083c242c0bce81b0ba2622c2",
  "width": 576,
  "height": 1024,
  "bytes": 78968,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_18_22_01": {
  "key": "sprite_f_18_22_01",
  "version": 1,
  "sha256": "4f5834427b5e2ef35f5f8f6f3fca8b4d84bd14a4d2a68dc6d2de9ac6805ffa06",
  "width": 576,
  "height": 1024,
  "bytes": 120478,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_18_22_02": {
  "key": "sprite_f_18_22_02",
  "version": 1,
  "sha256": "131746388a38aa708ce6b652512867bf87029bf26eb42b3fbac798d62ac6b8d9",
  "width": 576,
  "height": 1024,
  "bytes": 141409,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_18_22_03": {
  "key": "sprite_f_18_22_03",
  "version": 1,
  "sha256": "32f52296a429760e76ed88ac4313ff63da69cd06d7c266ca9f5c65e3bfefb5a3",
  "width": 576,
  "height": 1024,
  "bytes": 101082,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_18_22_04": {
  "key": "sprite_f_18_22_04",
  "version": 1,
  "sha256": "5f17e888da0fc670219849f8761b2a2b13c1166703bedd5c28b26416d1eb990b",
  "width": 576,
  "height": 1024,
  "bytes": 138881,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_18_22_05": {
  "key": "sprite_f_18_22_05",
  "version": 1,
  "sha256": "d9738038514993b713ea251a322f7fee77add1a0f7730782da491d0dff12bec5",
  "width": 576,
  "height": 1024,
  "bytes": 79415,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_18_22_06": {
  "key": "sprite_f_18_22_06",
  "version": 1,
  "sha256": "2d72fffa5ac03f5f9b8d38b569e4b1d50a49bc08a34108c47c5426f91e2ae71e",
  "width": 576,
  "height": 1024,
  "bytes": 146821,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_18_22_07": {
  "key": "sprite_f_18_22_07",
  "version": 1,
  "sha256": "5bb4fab1362a05704026ebc671bfc38414630290a692e88ee2f16f651b808da0",
  "width": 576,
  "height": 1024,
  "bytes": 147163,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_18_22_08": {
  "key": "sprite_f_18_22_08",
  "version": 1,
  "sha256": "6f4099d75889f9098123e10c1b0b8385ca7db6f522bf224b0d5c10925cb8caa3",
  "width": 576,
  "height": 1024,
  "bytes": 116664,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_18_22_09": {
  "key": "sprite_f_18_22_09",
  "version": 1,
  "sha256": "fa3cecaddcb33222b3ca8d3db82779674107d09c762242f6fdd1c842670a7b8f",
  "width": 576,
  "height": 1024,
  "bytes": 137175,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_18_22_10": {
  "key": "sprite_f_18_22_10",
  "version": 1,
  "sha256": "df7691a6b2d98baf84c9abb3d39a5b65c7a3e260d9de039e5b1eebd4d6cffe4e",
  "width": 576,
  "height": 1024,
  "bytes": 74928,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_18_22_11": {
  "key": "sprite_f_18_22_11",
  "version": 1,
  "sha256": "0da9b050ea7375b4dd440e87c09e1e3422dd7a4c52744b90ed99425b3298a1fa",
  "width": 576,
  "height": 1024,
  "bytes": 150071,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_18_22_12": {
  "key": "sprite_f_18_22_12",
  "version": 1,
  "sha256": "e4e746799db9da03e5b30b4d18461915c57583d9eb9b662807dbed1327aa8c7f",
  "width": 576,
  "height": 1024,
  "bytes": 81261,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_18_22_13": {
  "key": "sprite_f_18_22_13",
  "version": 1,
  "sha256": "4e259bb104bc95ee3196e7b14de09ec7b5f553beb3710731829918511119c0e7",
  "width": 576,
  "height": 1024,
  "bytes": 107674,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_18_22_14": {
  "key": "sprite_f_18_22_14",
  "version": 1,
  "sha256": "07c4b2742cb1de152f458811686d613bd6e4dddaad47a2e7d4acde23d587d837",
  "width": 576,
  "height": 1024,
  "bytes": 142618,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_18_22_15": {
  "key": "sprite_f_18_22_15",
  "version": 1,
  "sha256": "f03bb76b5b33a11e48d396b1adb926c0f64f31f15553993b5567c56d9b07b085",
  "width": 576,
  "height": 1024,
  "bytes": 132097,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_18_22_16": {
  "key": "sprite_f_18_22_16",
  "version": 1,
  "sha256": "03676a92544b93125fcd58be19d9010167f9cee24b94fcec672654f6f445bc4c",
  "width": 576,
  "height": 1024,
  "bytes": 73638,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_18_22_17": {
  "key": "sprite_f_18_22_17",
  "version": 1,
  "sha256": "c2eca3f5345ece800b798f045e0a63b642722b916b34b1cd31931bc18416ca6d",
  "width": 576,
  "height": 1024,
  "bytes": 105473,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_18_22_18": {
  "key": "sprite_f_18_22_18",
  "version": 1,
  "sha256": "2535e693d28feb54a0ecd6fec9b7f78eb940daf0ba1e87f061809198b6139a10",
  "width": 576,
  "height": 1024,
  "bytes": 72345,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_18_22_19": {
  "key": "sprite_f_18_22_19",
  "version": 1,
  "sha256": "11cabadd39f0a691232fc9a60177f1946d1540f81343ae0685fb439e569db232",
  "width": 576,
  "height": 1024,
  "bytes": 113864,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_18_22_20": {
  "key": "sprite_f_18_22_20",
  "version": 1,
  "sha256": "15a2c978b552aa5d4ecc71b7538abcccf8a8031d71c05a727c1209d9427ed8c9",
  "width": 576,
  "height": 1024,
  "bytes": 97710,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_18_22_21": {
  "key": "sprite_f_18_22_21",
  "version": 1,
  "sha256": "44c8820575f6eb8b546c3b1d7e7ed76bc1f95e2c4f72141f98ea4c962d889e9c",
  "width": 576,
  "height": 1024,
  "bytes": 92650,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_18_22_22": {
  "key": "sprite_f_18_22_22",
  "version": 1,
  "sha256": "0a604a417c803d1111568e1aa4b5f671bb9c9f5cf8d9e7c1dd1ec3385d433806",
  "width": 576,
  "height": 1024,
  "bytes": 104435,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_18_22_23": {
  "key": "sprite_f_18_22_23",
  "version": 1,
  "sha256": "5b94e5ba8c0f214ce4b874c3d79bba389f2d448ceb48d1369e9d3a50ec140829",
  "width": 576,
  "height": 1024,
  "bytes": 125411,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_18_22_24": {
  "key": "sprite_f_18_22_24",
  "version": 1,
  "sha256": "449325c59f70e1ef393302bb2d3021ef63844a98caad5c9925c7fabf87255864",
  "width": 576,
  "height": 1024,
  "bytes": 109915,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_18_22_25": {
  "key": "sprite_f_18_22_25",
  "version": 1,
  "sha256": "c71f7e6f86187c0b0e16e30e3f62ba6f4d23cc53a7e672b593705e2e31c14463",
  "width": 576,
  "height": 1024,
  "bytes": 124327,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_18_22_26": {
  "key": "sprite_f_18_22_26",
  "version": 1,
  "sha256": "f2e09df968474e903d1306eac2657e3e511afdbfe3595e3da853fe5b00aa4d31",
  "width": 576,
  "height": 1024,
  "bytes": 125692,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_18_22_27": {
  "key": "sprite_f_18_22_27",
  "version": 1,
  "sha256": "32cc5fa2e2dce585113836a561ec15dbde79193e5c300976c8f668c82009f1f7",
  "width": 576,
  "height": 1024,
  "bytes": 151608,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_18_22_28": {
  "key": "sprite_f_18_22_28",
  "version": 1,
  "sha256": "456d04fddbd80b7155e1fb6f872efe7ed3bbf0c4606f0aebf97482d2303c32f9",
  "width": 576,
  "height": 1024,
  "bytes": 128518,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_18_22_29": {
  "key": "sprite_f_18_22_29",
  "version": 1,
  "sha256": "37369c030b52ef41f51a5d698647106a762593ee08d1410bd614039d7838ab72",
  "width": 576,
  "height": 1024,
  "bytes": 120228,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_18_22_30": {
  "key": "sprite_f_18_22_30",
  "version": 1,
  "sha256": "33711079ad5b070357b9f4fdbae43dc383da2eaa9cd2785eaef5ef5366709b04",
  "width": 576,
  "height": 1024,
  "bytes": 65893,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_18_22_31": {
  "key": "sprite_f_18_22_31",
  "version": 1,
  "sha256": "25751daa5ac21ab1491d5e1d361ba3503d4f79633b57d53a6f614f57ae56e1bd",
  "width": 576,
  "height": 1024,
  "bytes": 121855,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_18_22_32": {
  "key": "sprite_f_18_22_32",
  "version": 1,
  "sha256": "c824f286f4f42f270bccb12bad32fa7fce75ebb40b748ac3d6adec1bbe494198",
  "width": 576,
  "height": 1024,
  "bytes": 121405,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_18_22_33": {
  "key": "sprite_f_18_22_33",
  "version": 1,
  "sha256": "57786ac35d54bb33df2b6745c80cc2d73a43c2ee0df25ec35e228ee77fb003f5",
  "width": 576,
  "height": 1024,
  "bytes": 114047,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_18_22_34": {
  "key": "sprite_f_18_22_34",
  "version": 1,
  "sha256": "7f3f14f4be0b33549a1df4f0c6d67b488b1fcd5c076eed37f48531aae3d079e4",
  "width": 576,
  "height": 1024,
  "bytes": 134254,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_18_22_35": {
  "key": "sprite_f_18_22_35",
  "version": 1,
  "sha256": "6d685030ef3ec9101feb4547181e28761f1fec07689cb397adb33e476913cb9b",
  "width": 576,
  "height": 1024,
  "bytes": 139204,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_18_22_36": {
  "key": "sprite_f_18_22_36",
  "version": 1,
  "sha256": "2a112ded913a08e1cb7bc35a645c911dce88b55a5d0ab73eee460affdb28a7a2",
  "width": 576,
  "height": 1024,
  "bytes": 132227,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_23_29_01": {
  "key": "sprite_f_23_29_01",
  "version": 1,
  "sha256": "ba1a2169d7fbc2b335e4a7d577a5822c31a2d1002cc70200a273a03b37f9647e",
  "width": 576,
  "height": 1024,
  "bytes": 73321,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_23_29_02": {
  "key": "sprite_f_23_29_02",
  "version": 1,
  "sha256": "a438848d173f800b9532fe80654d054dff589cc0b96a8bb71154981e3be8d2cd",
  "width": 576,
  "height": 1024,
  "bytes": 84425,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_23_29_03": {
  "key": "sprite_f_23_29_03",
  "version": 1,
  "sha256": "50850e450c8f6e1acac9be9f381a08972486019e02bf88085deaafdbce6db1d2",
  "width": 576,
  "height": 1024,
  "bytes": 119493,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_23_29_04": {
  "key": "sprite_f_23_29_04",
  "version": 1,
  "sha256": "da561dc252360b95960a82cf957827f387712ea9c5d09bb94adac5d67090f078",
  "width": 576,
  "height": 1024,
  "bytes": 101406,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_23_29_05": {
  "key": "sprite_f_23_29_05",
  "version": 1,
  "sha256": "2f4a9ba0097b61ee6d11eedf0139157d267b36d4bc647e7bbf3ade095ec2788a",
  "width": 576,
  "height": 1024,
  "bytes": 141010,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_23_29_06": {
  "key": "sprite_f_23_29_06",
  "version": 1,
  "sha256": "6f80a5934f3f0f66991a6d5d745969e7121b438b025abaae6f306337449e311e",
  "width": 576,
  "height": 1024,
  "bytes": 114222,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_23_29_07": {
  "key": "sprite_f_23_29_07",
  "version": 1,
  "sha256": "2528772da0695d974c41c954d8d3bf1ce935982bd28efa2baaaea5a64e0dd180",
  "width": 576,
  "height": 1024,
  "bytes": 101657,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_23_29_08": {
  "key": "sprite_f_23_29_08",
  "version": 1,
  "sha256": "9a5a7973fa97120371eae513ca4774a6c0e3c20aeec153402f386c7b429bb4ea",
  "width": 576,
  "height": 1024,
  "bytes": 62376,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_23_29_09": {
  "key": "sprite_f_23_29_09",
  "version": 1,
  "sha256": "1201b0132287ec853b6f433e12e81ab35b95f67eb7b8e4ecf70262961999937c",
  "width": 576,
  "height": 1024,
  "bytes": 79831,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_23_29_10": {
  "key": "sprite_f_23_29_10",
  "version": 1,
  "sha256": "c9cb0168e0354b6544f1e1e38ae03b5d509bbd4470e2e5088e6dbd504af6bd7b",
  "width": 576,
  "height": 1024,
  "bytes": 149152,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_23_29_11": {
  "key": "sprite_f_23_29_11",
  "version": 1,
  "sha256": "8c89716aef53af4ff4fcbf1e76e40e4fc8ca3f0ab5c039f797b277e2d62327d0",
  "width": 576,
  "height": 1024,
  "bytes": 124006,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_23_29_12": {
  "key": "sprite_f_23_29_12",
  "version": 1,
  "sha256": "f5dc852372a3406666177e12891d2090f83e4eca1924cb2091ea55b23794d2d3",
  "width": 576,
  "height": 1024,
  "bytes": 106983,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_23_29_13": {
  "key": "sprite_f_23_29_13",
  "version": 1,
  "sha256": "1ac2b502d1d5a936a0830858132c43b5c0e6f51911ae04094fb1953c677a5d22",
  "width": 576,
  "height": 1024,
  "bytes": 117679,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_23_29_14": {
  "key": "sprite_f_23_29_14",
  "version": 1,
  "sha256": "9d536b5b7caf4acdd125e713f1d3a9b735c7cba3ef43c99ee6843bfc664985fd",
  "width": 576,
  "height": 1024,
  "bytes": 104128,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_23_29_15": {
  "key": "sprite_f_23_29_15",
  "version": 1,
  "sha256": "fc5af692f85e493765d79e80a0e967f15354619e75c90e0e8c16c8b6bdf6c6cf",
  "width": 576,
  "height": 1024,
  "bytes": 92119,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_23_29_16": {
  "key": "sprite_f_23_29_16",
  "version": 1,
  "sha256": "114fb2781673bb17985414f360d39584881a1ea1bcf7501cb0c9c7109b1f06f4",
  "width": 576,
  "height": 1024,
  "bytes": 156457,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_23_29_17": {
  "key": "sprite_f_23_29_17",
  "version": 1,
  "sha256": "c956145ef6d103730aaa93a57a3326a293d1887e4ca1150f580e4f129698ca92",
  "width": 576,
  "height": 1024,
  "bytes": 143335,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_23_29_18": {
  "key": "sprite_f_23_29_18",
  "version": 1,
  "sha256": "66beb85eedf8f07b278ae01cbaad24398c6256378290a43082a3d3675a0b868b",
  "width": 576,
  "height": 1024,
  "bytes": 107570,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_23_29_19": {
  "key": "sprite_f_23_29_19",
  "version": 1,
  "sha256": "a4d0cd395801d0a8064b8754825a5b9618b4e6ff66f1c7ed50938b7e8dec9e5e",
  "width": 576,
  "height": 1024,
  "bytes": 113101,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_23_29_20": {
  "key": "sprite_f_23_29_20",
  "version": 1,
  "sha256": "ea97204f0deb151209120bf3ecef286cc17e702a0c985b12f2d4393fa3263f39",
  "width": 576,
  "height": 1024,
  "bytes": 92069,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_23_29_21": {
  "key": "sprite_f_23_29_21",
  "version": 1,
  "sha256": "7e010b98bf9ae41ac6a982c07d7753302eb740218bcdc788748fcc75c70f21c0",
  "width": 576,
  "height": 1024,
  "bytes": 99130,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_23_29_22": {
  "key": "sprite_f_23_29_22",
  "version": 1,
  "sha256": "5aa6f3496a39d0ae384efbeb27762c6ab48dba392311e5fd50373cd0a3a1847f",
  "width": 576,
  "height": 1024,
  "bytes": 111247,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_23_29_23": {
  "key": "sprite_f_23_29_23",
  "version": 1,
  "sha256": "738bee986d1d7ba54f3898ac3a31b666647a292d1963c5237f140a5269cfc797",
  "width": 576,
  "height": 1024,
  "bytes": 93234,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_23_29_24": {
  "key": "sprite_f_23_29_24",
  "version": 1,
  "sha256": "e368c71f13bb0041c9bafb016a32ddec71bb868166e6d4da26a341af32af2ec6",
  "width": 576,
  "height": 1024,
  "bytes": 57432,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_23_29_25": {
  "key": "sprite_f_23_29_25",
  "version": 1,
  "sha256": "325ddb965f998a8538c990fa1917235c0bc55adf792814f8ad22cae6e2ddec51",
  "width": 576,
  "height": 1024,
  "bytes": 118235,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_23_29_26": {
  "key": "sprite_f_23_29_26",
  "version": 1,
  "sha256": "f8a7b5fce624362a06a31a06c5a3ff1b85f3d011b5e98aa83f374b88deaa9f62",
  "width": 576,
  "height": 1024,
  "bytes": 143767,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_23_29_27": {
  "key": "sprite_f_23_29_27",
  "version": 1,
  "sha256": "abdb8d0f32d3baca367b3ea49f16c2a8d1be9485044ac51234e32f99a0ab5649",
  "width": 576,
  "height": 1024,
  "bytes": 73858,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_23_29_28": {
  "key": "sprite_f_23_29_28",
  "version": 1,
  "sha256": "f3d2858407bc231deea128886635372e3bd8b2ecb3f1cdccb6560020d8251ec4",
  "width": 576,
  "height": 1024,
  "bytes": 118796,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_23_29_29": {
  "key": "sprite_f_23_29_29",
  "version": 1,
  "sha256": "9d606ff7a3461eb641e1cb3b8e9dcb07b8884ccc5b9c693c9e448115ef31a976",
  "width": 576,
  "height": 1024,
  "bytes": 119086,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_23_29_30": {
  "key": "sprite_f_23_29_30",
  "version": 1,
  "sha256": "86d3ed0d99b9a5e2c21d14ecc66576aa142ea3ce88889ce8399c6a4e36342bf6",
  "width": 576,
  "height": 1024,
  "bytes": 123908,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_23_29_31": {
  "key": "sprite_f_23_29_31",
  "version": 1,
  "sha256": "1a120cfe4962c3aced9e69f2edef7a2a4e316ee810706f7166516d4b01ffcb4c",
  "width": 576,
  "height": 1024,
  "bytes": 112713,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_23_29_32": {
  "key": "sprite_f_23_29_32",
  "version": 1,
  "sha256": "2df604a362de6aaf436eb056fa24ad2fd51df03eea812d2eb46f8b472c3c3acc",
  "width": 576,
  "height": 1024,
  "bytes": 159692,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_23_29_33": {
  "key": "sprite_f_23_29_33",
  "version": 1,
  "sha256": "223e77eff9c6955f23800f0cd3577484e58f98cb83f5ba860bca5394f783e735",
  "width": 576,
  "height": 1024,
  "bytes": 134123,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_23_29_34": {
  "key": "sprite_f_23_29_34",
  "version": 1,
  "sha256": "346b9e4544c7adfa034a705c8d28183b6d77913cbcf2ae035a2e0cbf76de4c17",
  "width": 576,
  "height": 1024,
  "bytes": 127022,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_23_29_35": {
  "key": "sprite_f_23_29_35",
  "version": 1,
  "sha256": "5956ddaa7f1f6e2f8ddda7bc341498541adc80e711de454f20120243acea4dfc",
  "width": 576,
  "height": 1024,
  "bytes": 156958,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_23_29_36": {
  "key": "sprite_f_23_29_36",
  "version": 1,
  "sha256": "fdf6df45ed3d22e493227388b5c1b475f5799f5a3889abc47fbbab4522da4007",
  "width": 576,
  "height": 1024,
  "bytes": 104083,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_30_39_01": {
  "key": "sprite_f_30_39_01",
  "version": 1,
  "sha256": "3db9c7a00cbb0c810c431306c891aaed09b29343ae336e1941a62a5c2366ec4a",
  "width": 576,
  "height": 1024,
  "bytes": 80911,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_30_39_02": {
  "key": "sprite_f_30_39_02",
  "version": 1,
  "sha256": "53850fd5cf89d2542c9f6e91017e7db6bd58ddab9702531a546e6e2706bd08cb",
  "width": 576,
  "height": 1024,
  "bytes": 120272,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_30_39_03": {
  "key": "sprite_f_30_39_03",
  "version": 1,
  "sha256": "8ed3c7b12faf17f92320023d7f24269bd6b25b0ec9f77fd90c09c457e86c1686",
  "width": 576,
  "height": 1024,
  "bytes": 121580,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_30_39_04": {
  "key": "sprite_f_30_39_04",
  "version": 1,
  "sha256": "e1c405f2aafce12a9b3c8cb3e9636acf7fac63164ce08bd81e4237db6235156b",
  "width": 576,
  "height": 1024,
  "bytes": 102692,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_30_39_05": {
  "key": "sprite_f_30_39_05",
  "version": 1,
  "sha256": "23669a1fbb9c8a196a1f003eb604be49d7ff16b259be2e50ba46f43ccb6068cc",
  "width": 576,
  "height": 1024,
  "bytes": 107570,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_30_39_06": {
  "key": "sprite_f_30_39_06",
  "version": 1,
  "sha256": "5616b2ae8524431eb816b0c04f3f2bf5d454cf4841eefd447f968342b73c4fbc",
  "width": 576,
  "height": 1024,
  "bytes": 104676,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_30_39_07": {
  "key": "sprite_f_30_39_07",
  "version": 1,
  "sha256": "890410ef1d726ddf832306dc7d32e435a5c9476e7014e09e65c1ca0286e3800e",
  "width": 576,
  "height": 1024,
  "bytes": 97204,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_30_39_08": {
  "key": "sprite_f_30_39_08",
  "version": 1,
  "sha256": "8a62dea55b8df6bab7af0b35932910502993b876635c71f2c9dd8ca4e3d61d88",
  "width": 576,
  "height": 1024,
  "bytes": 88950,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_30_39_09": {
  "key": "sprite_f_30_39_09",
  "version": 1,
  "sha256": "6ff2e2cb572b42fa230b67d8709f55027317de8ce597715a734dc70525a320ad",
  "width": 576,
  "height": 1024,
  "bytes": 86464,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_30_39_10": {
  "key": "sprite_f_30_39_10",
  "version": 1,
  "sha256": "d9d92090206aa00f776e53559f25f2f8bf1efe80185a7d8e5f21142e3020c0dd",
  "width": 576,
  "height": 1024,
  "bytes": 111109,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_30_39_11": {
  "key": "sprite_f_30_39_11",
  "version": 1,
  "sha256": "1486d457f582aad09dc942670c9d11b918c36b3c14b41123b2089ae62a4cc376",
  "width": 576,
  "height": 1024,
  "bytes": 68688,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_30_39_12": {
  "key": "sprite_f_30_39_12",
  "version": 1,
  "sha256": "478bd9b3f8fad245d99abc72edc0a49c55b7211b41daf82adb9d7b6d1a0700e7",
  "width": 576,
  "height": 1024,
  "bytes": 96822,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_30_39_13": {
  "key": "sprite_f_30_39_13",
  "version": 1,
  "sha256": "21f4013a19e6ad2ef05a5db1c494abe00f2279f55dd6eb658f223cd700766680",
  "width": 576,
  "height": 1024,
  "bytes": 107034,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_30_39_14": {
  "key": "sprite_f_30_39_14",
  "version": 1,
  "sha256": "6264ad7844afbc5d4aaadd8229cd3553b89b1a3770df1f880cba6469ae9c84d3",
  "width": 576,
  "height": 1024,
  "bytes": 105202,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_30_39_15": {
  "key": "sprite_f_30_39_15",
  "version": 1,
  "sha256": "05a0f99dfa92dfd61be3c212edd918ab2b5f0d3cc40257b1e4a29bf45bb2ee0b",
  "width": 576,
  "height": 1024,
  "bytes": 102902,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_30_39_16": {
  "key": "sprite_f_30_39_16",
  "version": 1,
  "sha256": "1fb4129c9f1b1f5fbe8e5b1ffa43ce13f37db14970c0c794b8bf47b9d6928e2e",
  "width": 576,
  "height": 1024,
  "bytes": 115929,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_30_39_17": {
  "key": "sprite_f_30_39_17",
  "version": 1,
  "sha256": "819c434f23c668d328f7b7771bc2027ef3414442836b827903a4678d818a75f5",
  "width": 576,
  "height": 1024,
  "bytes": 108170,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_30_39_18": {
  "key": "sprite_f_30_39_18",
  "version": 1,
  "sha256": "96f7a4c4f4599596311e1675b5f18fd7a17f75df0f5050d3ef0153ec7771aadd",
  "width": 576,
  "height": 1024,
  "bytes": 90633,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_30_39_19": {
  "key": "sprite_f_30_39_19",
  "version": 1,
  "sha256": "d0cf2b98431815a7d5604a86d1173d6f50112eeb593772200114008a375013d8",
  "width": 576,
  "height": 1024,
  "bytes": 66570,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_30_39_20": {
  "key": "sprite_f_30_39_20",
  "version": 1,
  "sha256": "986bfa7bf4305b83119eba1f1489bb9452342d203b548f47e07a66aa1dc5229b",
  "width": 576,
  "height": 1024,
  "bytes": 93984,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_30_39_21": {
  "key": "sprite_f_30_39_21",
  "version": 1,
  "sha256": "feb8ab7c2598596566fe72d496e490c22048bdbf3146db8d43db4a3f72ef6948",
  "width": 576,
  "height": 1024,
  "bytes": 85659,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_30_39_22": {
  "key": "sprite_f_30_39_22",
  "version": 1,
  "sha256": "0cdfc0e82706eea6da27e7c6278859f2ad95c6fce0046a207d4a49dd5fc40bfa",
  "width": 576,
  "height": 1024,
  "bytes": 97212,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_30_39_23": {
  "key": "sprite_f_30_39_23",
  "version": 1,
  "sha256": "406beb54e7679a8bdc8dd2859ee82b4f2768d589e74ab691fb6905b23583c8a1",
  "width": 576,
  "height": 1024,
  "bytes": 96753,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_30_39_24": {
  "key": "sprite_f_30_39_24",
  "version": 1,
  "sha256": "14746ec974e32c7868bf7b06b45ea6a49fcb14e5e847461affe905bc0191b128",
  "width": 576,
  "height": 1024,
  "bytes": 88088,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_30_39_25": {
  "key": "sprite_f_30_39_25",
  "version": 1,
  "sha256": "7253eae5b6f1ea46ad9d3bdf4ab4e48d32af1eb6aa9c23b9666b2dfac8b89a80",
  "width": 576,
  "height": 1024,
  "bytes": 108096,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_30_39_26": {
  "key": "sprite_f_30_39_26",
  "version": 1,
  "sha256": "1942e041dcf958a17e247704ef42aaaf2103b6b9f2e363e03e8adafc55a6c8db",
  "width": 576,
  "height": 1024,
  "bytes": 64484,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_30_39_27": {
  "key": "sprite_f_30_39_27",
  "version": 1,
  "sha256": "210000375c080f07c9c907dfe1bffad7479a38f1c022eac89f6482b1e04451ad",
  "width": 576,
  "height": 1024,
  "bytes": 93721,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_30_39_28": {
  "key": "sprite_f_30_39_28",
  "version": 1,
  "sha256": "f606559bf3fa511dddc8f6638b48f968535f5e7bcd4152a40a7b382acaefa18e",
  "width": 576,
  "height": 1024,
  "bytes": 91352,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_30_39_29": {
  "key": "sprite_f_30_39_29",
  "version": 1,
  "sha256": "bb0352e65ae6fa3473f6bc2c5cb693bfcf41546de4a561a05638fcf6040021fa",
  "width": 576,
  "height": 1024,
  "bytes": 108118,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_30_39_30": {
  "key": "sprite_f_30_39_30",
  "version": 1,
  "sha256": "e0a442eb2754cf1b03953e89a21cc138bbff91160aebd8d21eb2ba3211e4ffe5",
  "width": 576,
  "height": 1024,
  "bytes": 86734,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_30_39_31": {
  "key": "sprite_f_30_39_31",
  "version": 1,
  "sha256": "7b85a4b266e2d10df09eeb16680dcfb5d73c944b113689af7ee75db6cda1b0bb",
  "width": 576,
  "height": 1024,
  "bytes": 124415,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_30_39_32": {
  "key": "sprite_f_30_39_32",
  "version": 1,
  "sha256": "589ef92975a72589add7c850e4df62392df09ed95642895261514c4d1b6c7268",
  "width": 576,
  "height": 1024,
  "bytes": 96788,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_30_39_33": {
  "key": "sprite_f_30_39_33",
  "version": 1,
  "sha256": "d32fc952b24ac5cc7cf6cf99dc6ec3b3d207c5e89ac73f110e29720b2a6dc6d0",
  "width": 576,
  "height": 1024,
  "bytes": 108610,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_30_39_34": {
  "key": "sprite_f_30_39_34",
  "version": 1,
  "sha256": "2134691b5ffaef8a77d631e27670a402e38c938c05df4cc7a77116fcc8cd17a0",
  "width": 576,
  "height": 1024,
  "bytes": 109315,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_30_39_35": {
  "key": "sprite_f_30_39_35",
  "version": 1,
  "sha256": "8fa0813e3177990c12cdbf7e4b50286e55659f2d9d5cc2616f07e1a98721a7e5",
  "width": 576,
  "height": 1024,
  "bytes": 82960,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_30_39_36": {
  "key": "sprite_f_30_39_36",
  "version": 1,
  "sha256": "7d18bab8515a06fcb982c895271732859478ab8fad9aa8dd154e8dfbbd0dd30e",
  "width": 576,
  "height": 1024,
  "bytes": 97259,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_40_49_01": {
  "key": "sprite_f_40_49_01",
  "version": 1,
  "sha256": "a63d07c0b3822a306a4dcf96d169b740d7a352f5001952636ade1e0610e6612e",
  "width": 576,
  "height": 1024,
  "bytes": 66426,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_40_49_02": {
  "key": "sprite_f_40_49_02",
  "version": 1,
  "sha256": "dea47da24e2c4c82fb864e9aa2aab9c1c14c23b65b780f9d366cee956ffb9045",
  "width": 576,
  "height": 1024,
  "bytes": 65207,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_40_49_03": {
  "key": "sprite_f_40_49_03",
  "version": 1,
  "sha256": "d03885b402a7dc3d5b9adf49452949f0d7183eb3eb76e4fee72ca76d293e9656",
  "width": 576,
  "height": 1024,
  "bytes": 114236,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_40_49_04": {
  "key": "sprite_f_40_49_04",
  "version": 1,
  "sha256": "367c57346f21e348980e80eb3e2836fd1d88d3eabb9f0c7f693d267400d01050",
  "width": 576,
  "height": 1024,
  "bytes": 107977,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_40_49_05": {
  "key": "sprite_f_40_49_05",
  "version": 1,
  "sha256": "4ee2c0b335ce368fdff0aea69972552873722a693c5ae12036bfa89443d0b164",
  "width": 576,
  "height": 1024,
  "bytes": 124006,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_40_49_06": {
  "key": "sprite_f_40_49_06",
  "version": 1,
  "sha256": "a462f91b23b54dad2cc6b90ede548a3068c5ddabb7bfe6b2cf96de03ce3b029b",
  "width": 576,
  "height": 1024,
  "bytes": 114690,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_40_49_07": {
  "key": "sprite_f_40_49_07",
  "version": 1,
  "sha256": "83ee5dac123620caa4c1e3de6bef47979f4f66fb48b0a045fdbcd2c2b439f700",
  "width": 576,
  "height": 1024,
  "bytes": 88693,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_40_49_08": {
  "key": "sprite_f_40_49_08",
  "version": 1,
  "sha256": "596dbdc468236f97588c10515c3d02c968910e71ad09d389ccc11f5007574033",
  "width": 576,
  "height": 1024,
  "bytes": 106645,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_40_49_09": {
  "key": "sprite_f_40_49_09",
  "version": 1,
  "sha256": "1aa3c300575b536e0baa6ae9dc060ec13785c1a78139843bddb7d79fdd623700",
  "width": 576,
  "height": 1024,
  "bytes": 102409,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_40_49_10": {
  "key": "sprite_f_40_49_10",
  "version": 1,
  "sha256": "2c58fa5de8ba378c9ac2addec9b2856d0cf8d67c937c2b313ff58f4206714819",
  "width": 576,
  "height": 1024,
  "bytes": 70556,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_40_49_11": {
  "key": "sprite_f_40_49_11",
  "version": 1,
  "sha256": "ef9228d735072372b1be1ac6fdfc0ab594bfea17e41e17133e055722dd194cfe",
  "width": 576,
  "height": 1024,
  "bytes": 69294,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_40_49_12": {
  "key": "sprite_f_40_49_12",
  "version": 1,
  "sha256": "bdd659c2b9d4a592506bb2ce6f521aa4911c8e24d7fed8d297fa806393a8e431",
  "width": 576,
  "height": 1024,
  "bytes": 96768,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_40_49_13": {
  "key": "sprite_f_40_49_13",
  "version": 1,
  "sha256": "1dee393256e3800d7c8cf242da130bdf937bafbf9ccc402d2ad33e06c5836e04",
  "width": 576,
  "height": 1024,
  "bytes": 102258,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_40_49_14": {
  "key": "sprite_f_40_49_14",
  "version": 1,
  "sha256": "5138a70b9b42f71bf3cd1d98efff2d2352a9752e6695dc2b9ec49466b0e6e041",
  "width": 576,
  "height": 1024,
  "bytes": 129946,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_40_49_15": {
  "key": "sprite_f_40_49_15",
  "version": 1,
  "sha256": "0ac2c2bbaa070ea7bdc65cccebc7e5c9a03c6721d8db764a79ba8c59631776f5",
  "width": 576,
  "height": 1024,
  "bytes": 116622,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_40_49_16": {
  "key": "sprite_f_40_49_16",
  "version": 1,
  "sha256": "38704290468da5f572b395f5d60409ae8f159d77659ca9d3f37c8734487cae53",
  "width": 576,
  "height": 1024,
  "bytes": 99658,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_40_49_17": {
  "key": "sprite_f_40_49_17",
  "version": 1,
  "sha256": "6dcd1d2e8d7e80f69074ddfdc4f349c1fcb52ef710f8dd3454f56242deb3b252",
  "width": 576,
  "height": 1024,
  "bytes": 130314,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_40_49_18": {
  "key": "sprite_f_40_49_18",
  "version": 1,
  "sha256": "729beba61586310700fd87c433ba798c06b0ce2d174101f89f376449b891e44c",
  "width": 576,
  "height": 1024,
  "bytes": 109138,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_40_49_19": {
  "key": "sprite_f_40_49_19",
  "version": 1,
  "sha256": "0e66b9e1285ab2d5ff3bfc3f3501bb9f1aac90832f1980a6ccc5fd47a4e9c5b7",
  "width": 576,
  "height": 1024,
  "bytes": 109212,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_40_49_20": {
  "key": "sprite_f_40_49_20",
  "version": 1,
  "sha256": "d30695be6afb04a8cdf9881605d41ca3bd7f6a7520285e9e1822a7b4f8bb3c63",
  "width": 576,
  "height": 1024,
  "bytes": 78019,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_40_49_21": {
  "key": "sprite_f_40_49_21",
  "version": 1,
  "sha256": "a020f30ae86f7dba001dd32882a25df8fe5e91acf19fe40bf4042f098dfa66f8",
  "width": 576,
  "height": 1024,
  "bytes": 97292,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_40_49_22": {
  "key": "sprite_f_40_49_22",
  "version": 1,
  "sha256": "bf52537b656ca6e95748b4fb851dd87ded65bcb9d1794d38421fc1a616396f3c",
  "width": 576,
  "height": 1024,
  "bytes": 76434,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_40_49_23": {
  "key": "sprite_f_40_49_23",
  "version": 1,
  "sha256": "d9d2b201b4aa5680dcc5f1442443aec43b7a77212eb93cfc74e8a250baeb8282",
  "width": 576,
  "height": 1024,
  "bytes": 91210,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_40_49_24": {
  "key": "sprite_f_40_49_24",
  "version": 1,
  "sha256": "2da0026e7647cd06a7485d699245cff5712a0dc7038d58fbdee9e6ea51efcc02",
  "width": 576,
  "height": 1024,
  "bytes": 92706,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_40_49_25": {
  "key": "sprite_f_40_49_25",
  "version": 1,
  "sha256": "b2f77e680b100a91a2ecc7f52cd3314ccc78567f650625d122654db5a5b6d98b",
  "width": 576,
  "height": 1024,
  "bytes": 96871,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_40_49_26": {
  "key": "sprite_f_40_49_26",
  "version": 1,
  "sha256": "27c824f2ce26bd1da92a1acc9863b589b34707f4ce9899b71f9c0bc47cd61478",
  "width": 576,
  "height": 1024,
  "bytes": 104115,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_40_49_27": {
  "key": "sprite_f_40_49_27",
  "version": 1,
  "sha256": "8ba1daf231d06888683a4cc05e081c68fe49c6d2c201b6bda611c81e248d9ded",
  "width": 576,
  "height": 1024,
  "bytes": 116415,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_40_49_28": {
  "key": "sprite_f_40_49_28",
  "version": 1,
  "sha256": "a57bff3d35b026af93a11c78e78dfabe92c707e0d9e41b2fe9fa6748b266e286",
  "width": 576,
  "height": 1024,
  "bytes": 109155,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_40_49_29": {
  "key": "sprite_f_40_49_29",
  "version": 1,
  "sha256": "74205928baeae8ecaf664a0048a1401cf7a0529de0f51462822474bba730b266",
  "width": 576,
  "height": 1024,
  "bytes": 115952,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_40_49_30": {
  "key": "sprite_f_40_49_30",
  "version": 1,
  "sha256": "9abb363206942af5e1c77825401457e62ac9f157bf8db71a037be28ece4fa302",
  "width": 576,
  "height": 1024,
  "bytes": 112582,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_40_49_31": {
  "key": "sprite_f_40_49_31",
  "version": 1,
  "sha256": "d0f397feb6be01bd6cf3dd947daf6c0a7954b229b8b5b9411a2b0571e3e8cf99",
  "width": 576,
  "height": 1024,
  "bytes": 113409,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_40_49_32": {
  "key": "sprite_f_40_49_32",
  "version": 1,
  "sha256": "74163253762e3fc3be844587175d5ca37c31bd2f77bbbac747afcd735dcab264",
  "width": 576,
  "height": 1024,
  "bytes": 97273,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_40_49_33": {
  "key": "sprite_f_40_49_33",
  "version": 1,
  "sha256": "4a0677f9ea7c7f2683ccd9292293acc336d8c4977b07c75876c8abeadb3953ac",
  "width": 576,
  "height": 1024,
  "bytes": 127356,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_40_49_34": {
  "key": "sprite_f_40_49_34",
  "version": 1,
  "sha256": "0e18f7c8efc6eee41edd10ca268be3b15b0f39b5f0fd97b5e40c7b40efc8b2c6",
  "width": 576,
  "height": 1024,
  "bytes": 126067,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_40_49_35": {
  "key": "sprite_f_40_49_35",
  "version": 1,
  "sha256": "2a0083d385cb83d48b475807220d8768d737868799c1ab4e978c941df4456714",
  "width": 576,
  "height": 1024,
  "bytes": 106941,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_40_49_36": {
  "key": "sprite_f_40_49_36",
  "version": 1,
  "sha256": "d05cabd97015a6dcbef5e44d66302be0cc9491115574e93753af7a2a4ce7a160",
  "width": 576,
  "height": 1024,
  "bytes": 111383,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_50_59_01": {
  "key": "sprite_f_50_59_01",
  "version": 1,
  "sha256": "9056ad4ed48557984b7bd96633bcfb5283a5f77374750b7f00cbaeb4327685ad",
  "width": 576,
  "height": 1024,
  "bytes": 140033,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_50_59_02": {
  "key": "sprite_f_50_59_02",
  "version": 1,
  "sha256": "af731066d204d7bbc75d53c70dd842091d7cf7fc9171c37fb7413cd445dc8efc",
  "width": 576,
  "height": 1024,
  "bytes": 124362,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_50_59_03": {
  "key": "sprite_f_50_59_03",
  "version": 1,
  "sha256": "716de97f41937d73774628f50bf7e951b4c6b913e28bc390bb44b1881e05e2bc",
  "width": 576,
  "height": 1024,
  "bytes": 133028,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_50_59_04": {
  "key": "sprite_f_50_59_04",
  "version": 1,
  "sha256": "e1d9d9b2ad44a02321416300daa052ee8bbbc7af0cec2c281e6ae540ff48c76e",
  "width": 576,
  "height": 1024,
  "bytes": 167452,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_50_59_05": {
  "key": "sprite_f_50_59_05",
  "version": 1,
  "sha256": "543d700df8d91106bd5de74a45a6c1954281018579492beb85ea9d5c0daecfbf",
  "width": 576,
  "height": 1024,
  "bytes": 121096,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_50_59_06": {
  "key": "sprite_f_50_59_06",
  "version": 1,
  "sha256": "a48e56f682a2cced06a1dd0a487672969aa98202143ea269b02500af88549b42",
  "width": 576,
  "height": 1024,
  "bytes": 156114,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_50_59_07": {
  "key": "sprite_f_50_59_07",
  "version": 1,
  "sha256": "f26e04aa0be9e1c8064b46c1632f70a224a7deaeed0e9e684cc1dd646f838875",
  "width": 576,
  "height": 1024,
  "bytes": 184596,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_50_59_08": {
  "key": "sprite_f_50_59_08",
  "version": 1,
  "sha256": "b26905f0d173c770a0ffa4249188de4023a78588bfe353cbcc0ab029bf02d063",
  "width": 576,
  "height": 1024,
  "bytes": 110837,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_50_59_09": {
  "key": "sprite_f_50_59_09",
  "version": 1,
  "sha256": "d8c955045d9c026ea94c28cb78d81dd38c95a3f74a44e8a4c6b324cad7dc47b6",
  "width": 576,
  "height": 1024,
  "bytes": 109691,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_50_59_10": {
  "key": "sprite_f_50_59_10",
  "version": 1,
  "sha256": "53fa6697dcc70a7b3f1a5a3d7481fc35c9db0f2240a418b8cfb9b9d04f5e4631",
  "width": 576,
  "height": 1024,
  "bytes": 113777,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_50_59_11": {
  "key": "sprite_f_50_59_11",
  "version": 1,
  "sha256": "91d5778233668fa26f0ed3c71424f705607d79f09cf789f86143139799b18e2c",
  "width": 576,
  "height": 1024,
  "bytes": 110409,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_50_59_12": {
  "key": "sprite_f_50_59_12",
  "version": 1,
  "sha256": "41d76b294fad8cb916af47a38f9dc234b09de84d8c5e8d9ab0c68ae316ce18d1",
  "width": 576,
  "height": 1024,
  "bytes": 115696,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_50_59_13": {
  "key": "sprite_f_50_59_13",
  "version": 1,
  "sha256": "e3b4511587bd749f221b606d1980fe5db563114f9072ee4ded82e5dc8593710f",
  "width": 576,
  "height": 1024,
  "bytes": 176404,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_50_59_14": {
  "key": "sprite_f_50_59_14",
  "version": 1,
  "sha256": "411d649b914abc65dde812fe4af51ed9d8f56596adca9d9449d7af17acbc4236",
  "width": 576,
  "height": 1024,
  "bytes": 111623,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_50_59_15": {
  "key": "sprite_f_50_59_15",
  "version": 1,
  "sha256": "41229178dc177ae91d75dcf269c3a6274cd1ef5b6ea6e136e4d3018c96d6fbeb",
  "width": 576,
  "height": 1024,
  "bytes": 161199,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_50_59_16": {
  "key": "sprite_f_50_59_16",
  "version": 1,
  "sha256": "94e6e8c44015df2689187db581f2390401ca638d9f9645aad13a9b0768e31427",
  "width": 576,
  "height": 1024,
  "bytes": 159907,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_50_59_17": {
  "key": "sprite_f_50_59_17",
  "version": 1,
  "sha256": "a1eab448947ed2843dbc434c5ee6a9e4b07c94e42ef6d14133eedea85e5cfcef",
  "width": 576,
  "height": 1024,
  "bytes": 103563,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_50_59_18": {
  "key": "sprite_f_50_59_18",
  "version": 1,
  "sha256": "c50c85008a9f923ba42d836284be5c0537cf17d9d039c8666a8f7d09ff64b2ec",
  "width": 576,
  "height": 1024,
  "bytes": 109485,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_50_59_19": {
  "key": "sprite_f_50_59_19",
  "version": 1,
  "sha256": "bdcb177c444797b53f2380e4ac618c8f276bbee0e4f2b9e5ec504e42b5c628f7",
  "width": 576,
  "height": 1024,
  "bytes": 133423,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_50_59_20": {
  "key": "sprite_f_50_59_20",
  "version": 1,
  "sha256": "8928e1f861592031c37f893e736a6b018d8344c86c9a658e37ff2b69f1c63c31",
  "width": 576,
  "height": 1024,
  "bytes": 135624,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_50_59_21": {
  "key": "sprite_f_50_59_21",
  "version": 1,
  "sha256": "38c5cc076da3f847a7d0a661a6971c3a9c2e5a345a36daaa885598b8908c8f47",
  "width": 576,
  "height": 1024,
  "bytes": 109794,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_50_59_22": {
  "key": "sprite_f_50_59_22",
  "version": 1,
  "sha256": "268702d068a0b476057b7215cac4b05e6a0ee5e5301cb2c63622f592c3953372",
  "width": 576,
  "height": 1024,
  "bytes": 126135,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_50_59_23": {
  "key": "sprite_f_50_59_23",
  "version": 1,
  "sha256": "f57c65c9398eb662bd027ce639d20a9982bf4a7dba6530a60d42eae8176b73ba",
  "width": 576,
  "height": 1024,
  "bytes": 89088,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_50_59_24": {
  "key": "sprite_f_50_59_24",
  "version": 1,
  "sha256": "0fbce0f1a01cd44db81cfa8f3079c52734337582892322e84e187b25158e890f",
  "width": 576,
  "height": 1024,
  "bytes": 91621,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_50_59_25": {
  "key": "sprite_f_50_59_25",
  "version": 1,
  "sha256": "ac38b398606538927f18a573971420d9403cced0acbb91da6180bd077de670d2",
  "width": 576,
  "height": 1024,
  "bytes": 128353,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_50_59_26": {
  "key": "sprite_f_50_59_26",
  "version": 1,
  "sha256": "8498cf6e0eb7699c3e50bf687d4716f8554650faf490f3dfcdf03f1dde76547e",
  "width": 576,
  "height": 1024,
  "bytes": 125356,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_50_59_27": {
  "key": "sprite_f_50_59_27",
  "version": 1,
  "sha256": "1e0eaa373b9fe209ad65a94d29a430a50a32090ed8ae8bff47aabb3b6bfe5255",
  "width": 576,
  "height": 1024,
  "bytes": 135719,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_50_59_28": {
  "key": "sprite_f_50_59_28",
  "version": 1,
  "sha256": "df23ecca4c39ff6eba415298c0350c7989b964132752b063ad8f7de91ba80029",
  "width": 576,
  "height": 1024,
  "bytes": 114700,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_50_59_29": {
  "key": "sprite_f_50_59_29",
  "version": 1,
  "sha256": "1608c0149672079598e6d348a703bac953121879db978339fa165a5078dfd221",
  "width": 576,
  "height": 1024,
  "bytes": 128584,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_50_59_30": {
  "key": "sprite_f_50_59_30",
  "version": 1,
  "sha256": "c9531e301ea2351fb109148c258172e573707854dcce42468c78298a1fd734e1",
  "width": 576,
  "height": 1024,
  "bytes": 117246,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_50_59_31": {
  "key": "sprite_f_50_59_31",
  "version": 1,
  "sha256": "cd34be984be9b5728690fe8a29beb4c87bdecf59f08356c028831b9df05bcae0",
  "width": 576,
  "height": 1024,
  "bytes": 139383,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_50_59_32": {
  "key": "sprite_f_50_59_32",
  "version": 1,
  "sha256": "59c18c31ea04ea514d1aac20ea46a910c97447accfc8d0c25b9f392871d6380e",
  "width": 576,
  "height": 1024,
  "bytes": 110697,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_50_59_33": {
  "key": "sprite_f_50_59_33",
  "version": 1,
  "sha256": "84f6f364b2c1618dd3a62d5befc1941ec81382294bb5637d3f299f4738f0a0d3",
  "width": 576,
  "height": 1024,
  "bytes": 133899,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_50_59_34": {
  "key": "sprite_f_50_59_34",
  "version": 1,
  "sha256": "ef35f7043c7d298f08f1263f9c236db8182c6aae5a3718b0c3c0a89e9b4f8809",
  "width": 576,
  "height": 1024,
  "bytes": 139014,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_50_59_35": {
  "key": "sprite_f_50_59_35",
  "version": 1,
  "sha256": "d0d4915f2830c2d0ba60a6faf71eebc6005db7a0d93e805e872fe8c5c8fd8c71",
  "width": 576,
  "height": 1024,
  "bytes": 117101,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_50_59_36": {
  "key": "sprite_f_50_59_36",
  "version": 1,
  "sha256": "a11c5f264a6e377e0abd584535dec49a5ce79597f5106adeb284a2dc28f5f003",
  "width": 576,
  "height": 1024,
  "bytes": 98596,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_60plus_01": {
  "key": "sprite_f_60plus_01",
  "version": 1,
  "sha256": "82712c39e6896ccc7e13633b761519b7c778fe7dc28051134578b02af1aa19b0",
  "width": 576,
  "height": 1024,
  "bytes": 111870,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_60plus_02": {
  "key": "sprite_f_60plus_02",
  "version": 1,
  "sha256": "d18af9ed4f5b97f260801fa125e469abd6b61798390320c5b580e3a1b996a7cd",
  "width": 576,
  "height": 1024,
  "bytes": 104072,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_60plus_03": {
  "key": "sprite_f_60plus_03",
  "version": 1,
  "sha256": "1accc2ecac4f84f4a3e2594d511e0b08eba7306930bba7c746b503b761193774",
  "width": 576,
  "height": 1024,
  "bytes": 121425,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_60plus_04": {
  "key": "sprite_f_60plus_04",
  "version": 1,
  "sha256": "1ac3234f6645344389b1f9c0727f2d971528f163f0b39ea190a04de429cdb4f9",
  "width": 576,
  "height": 1024,
  "bytes": 155640,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_60plus_05": {
  "key": "sprite_f_60plus_05",
  "version": 1,
  "sha256": "fe81853b99abf449935b7e16243cb91e32e56cf2d6f812e1263e20186436bceb",
  "width": 576,
  "height": 1024,
  "bytes": 119052,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_60plus_06": {
  "key": "sprite_f_60plus_06",
  "version": 1,
  "sha256": "2941317f8a2c6c72f2fb95bcde20fc144242efbece1e764c59f406743dd3d81b",
  "width": 576,
  "height": 1024,
  "bytes": 133258,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_60plus_07": {
  "key": "sprite_f_60plus_07",
  "version": 1,
  "sha256": "97aafebc6d282270a11a0d91d501d379a618a9d428b3996888761ef1bb61b8be",
  "width": 576,
  "height": 1024,
  "bytes": 161617,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_60plus_08": {
  "key": "sprite_f_60plus_08",
  "version": 1,
  "sha256": "94549440f083e4a7c510f0c1c64535700356bdf06c51f4a5411dd468171ad537",
  "width": 576,
  "height": 1024,
  "bytes": 106460,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_60plus_09": {
  "key": "sprite_f_60plus_09",
  "version": 1,
  "sha256": "22a9318ebbb7648800a5522560e21e8b0e665dea07b30c52f42ccf9a6e2fc911",
  "width": 576,
  "height": 1024,
  "bytes": 104264,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_60plus_10": {
  "key": "sprite_f_60plus_10",
  "version": 1,
  "sha256": "eeb1219bd4e878bb77c90094b5639746091d20fa96ce2c1bed16d7b5b89e9426",
  "width": 576,
  "height": 1024,
  "bytes": 127306,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_60plus_11": {
  "key": "sprite_f_60plus_11",
  "version": 1,
  "sha256": "bfa5a5c8415869859b87a1b70820ed701675627b8faac918595f59250a6a3758",
  "width": 576,
  "height": 1024,
  "bytes": 108474,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_60plus_12": {
  "key": "sprite_f_60plus_12",
  "version": 1,
  "sha256": "acdbc6acd07ac24a6b684f22dcd4a1e61f773b1316644289674213757806e20e",
  "width": 576,
  "height": 1024,
  "bytes": 123844,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_60plus_13": {
  "key": "sprite_f_60plus_13",
  "version": 1,
  "sha256": "a1c87926a082a15cf5038b692add274414607afa7598cb80715806e784685d11",
  "width": 576,
  "height": 1024,
  "bytes": 184775,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_60plus_14": {
  "key": "sprite_f_60plus_14",
  "version": 1,
  "sha256": "179e8ebd586a1a5baa46fcd756e7db8d84285b4421c4aa5d14788f056212b4ec",
  "width": 576,
  "height": 1024,
  "bytes": 139473,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_60plus_15": {
  "key": "sprite_f_60plus_15",
  "version": 1,
  "sha256": "d9d38d8bc7f68491ce0bcf43fb45982022cff2ded545e5a54082691bfc389e25",
  "width": 576,
  "height": 1024,
  "bytes": 150700,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_60plus_16": {
  "key": "sprite_f_60plus_16",
  "version": 1,
  "sha256": "fc7fc50cf66040fa9d515527e7ef30f1625766276bbb1e98cf512a0ca157a134",
  "width": 576,
  "height": 1024,
  "bytes": 171076,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_60plus_17": {
  "key": "sprite_f_60plus_17",
  "version": 1,
  "sha256": "e94a3f344bbaf23abea601c8f72ea409d82c9737cabbaf026357424e8226e385",
  "width": 576,
  "height": 1024,
  "bytes": 128894,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_60plus_18": {
  "key": "sprite_f_60plus_18",
  "version": 1,
  "sha256": "e93908dac2735bc210451d79da6cec953121d3a475afa39f32c689cf6dff208d",
  "width": 576,
  "height": 1024,
  "bytes": 127114,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_60plus_19": {
  "key": "sprite_f_60plus_19",
  "version": 1,
  "sha256": "f1bb1b3dfa741994a06f14a002ecbf94fa8bf1dd84998455018e3b3e70a66dc0",
  "width": 576,
  "height": 1024,
  "bytes": 140705,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_60plus_20": {
  "key": "sprite_f_60plus_20",
  "version": 1,
  "sha256": "0c8b39efec7b2a80913e5c3a8ab9ce3d50f2e3be6265039ab1f234503bcbe55f",
  "width": 576,
  "height": 1024,
  "bytes": 158341,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_60plus_21": {
  "key": "sprite_f_60plus_21",
  "version": 1,
  "sha256": "adc57083597b2977a706fb9dbf116e3762e1e94a1d792e35a989895326b477de",
  "width": 576,
  "height": 1024,
  "bytes": 125542,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_60plus_22": {
  "key": "sprite_f_60plus_22",
  "version": 1,
  "sha256": "7c0e708fa04f66a0f50dd319c55226b40dcc8fe932a876ad7a0321aae9019187",
  "width": 576,
  "height": 1024,
  "bytes": 149971,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_60plus_23": {
  "key": "sprite_f_60plus_23",
  "version": 1,
  "sha256": "2fe21f315a0bbcec972d4c4fa5ecdb53971b7943f07ab2c05f8c880ec8b1d7a1",
  "width": 576,
  "height": 1024,
  "bytes": 100779,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_60plus_24": {
  "key": "sprite_f_60plus_24",
  "version": 1,
  "sha256": "c3e910b935c55cc33aacd1b4c5607431befe1aa97ec4572cd828ee402d950680",
  "width": 576,
  "height": 1024,
  "bytes": 94186,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_60plus_25": {
  "key": "sprite_f_60plus_25",
  "version": 1,
  "sha256": "8458a0a375b084d42d2b1e0616162ae82658fe40a9367a4ac77062c2e0dac630",
  "width": 576,
  "height": 1024,
  "bytes": 135487,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_60plus_26": {
  "key": "sprite_f_60plus_26",
  "version": 1,
  "sha256": "ce323f05cdb586f3edb648466e75768c3099dd17024ba3d6c1e12d893b7327da",
  "width": 576,
  "height": 1024,
  "bytes": 148377,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_60plus_27": {
  "key": "sprite_f_60plus_27",
  "version": 1,
  "sha256": "055da2192fb5157b767f4f80937fbbbdc555b94ce3209472e5d57b781a8184df",
  "width": 576,
  "height": 1024,
  "bytes": 142683,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_60plus_28": {
  "key": "sprite_f_60plus_28",
  "version": 1,
  "sha256": "0f48bfce92229871fa16de61cabb48fff17972379ac4aca2730bfaa82af8971c",
  "width": 576,
  "height": 1024,
  "bytes": 112281,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_60plus_29": {
  "key": "sprite_f_60plus_29",
  "version": 1,
  "sha256": "93435ccf7815c5bc18e6b966dddc1b66893401ac48773b73394cc3d4695a5bda",
  "width": 576,
  "height": 1024,
  "bytes": 155621,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_60plus_30": {
  "key": "sprite_f_60plus_30",
  "version": 1,
  "sha256": "c76885916c5d74b005e91ff7e32c5d0870ce21a2a09adae35c01ffb41c8f635b",
  "width": 576,
  "height": 1024,
  "bytes": 115190,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_60plus_31": {
  "key": "sprite_f_60plus_31",
  "version": 1,
  "sha256": "aa7d3e1915adb48b070846b044556e480fc1eaab0b6c0fe779afac0f4fbb26c3",
  "width": 576,
  "height": 1024,
  "bytes": 134092,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_60plus_32": {
  "key": "sprite_f_60plus_32",
  "version": 1,
  "sha256": "29b338eab45d9b94881ba3b13a67b3d547d8f20ecdcac47d6a6cdefc29423304",
  "width": 576,
  "height": 1024,
  "bytes": 105038,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_60plus_33": {
  "key": "sprite_f_60plus_33",
  "version": 1,
  "sha256": "160a214b36689aecd5114694d7b469789078cc105493acdc87595538d41ef71f",
  "width": 576,
  "height": 1024,
  "bytes": 140323,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_60plus_34": {
  "key": "sprite_f_60plus_34",
  "version": 1,
  "sha256": "a2d0fd6d1de3877185bc2bd62fc4ffd35f2eb0346338d30a8a4639357f8786b2",
  "width": 576,
  "height": 1024,
  "bytes": 154981,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_60plus_35": {
  "key": "sprite_f_60plus_35",
  "version": 1,
  "sha256": "ab45db35602d5bf967bc443eb0e271b3aef151a8b7b552f86a93447c6375d7a0",
  "width": 576,
  "height": 1024,
  "bytes": 119145,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_f_60plus_36": {
  "key": "sprite_f_60plus_36",
  "version": 1,
  "sha256": "3394cd210194a416df580ccbefbf6ad4d61377486b0ba27a551274be8147bbf5",
  "width": 576,
  "height": 1024,
  "bytes": 108641,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_0_11_01": {
  "key": "sprite_m_0_11_01",
  "version": 1,
  "sha256": "faabc19dc80ce3dc68fec8c1789969a6bfc242f3da6a84941f6afc0e10ffaf11",
  "width": 576,
  "height": 1024,
  "bytes": 70809,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_0_11_02": {
  "key": "sprite_m_0_11_02",
  "version": 1,
  "sha256": "0763590a19e2384595b105e087c29daaa14476a0b806a0e0e4bcf8d387ea37c5",
  "width": 576,
  "height": 1024,
  "bytes": 100447,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_0_11_03": {
  "key": "sprite_m_0_11_03",
  "version": 1,
  "sha256": "75885b85214982a0752e6fdd9a243ad630e8a46ba3cd2382f1e32dd7c66c6c78",
  "width": 576,
  "height": 1024,
  "bytes": 81107,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_0_11_04": {
  "key": "sprite_m_0_11_04",
  "version": 1,
  "sha256": "0de750bce5609375ddac47a30201d17ba2f7086f7757b669430054fb925ce0b3",
  "width": 576,
  "height": 1024,
  "bytes": 85626,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_0_11_05": {
  "key": "sprite_m_0_11_05",
  "version": 1,
  "sha256": "0075b779e0c00ce6cd50ff9a186dbe0ce94521c47991f7e5700c54b3b471e0ed",
  "width": 576,
  "height": 1024,
  "bytes": 86404,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_0_11_06": {
  "key": "sprite_m_0_11_06",
  "version": 1,
  "sha256": "9c75f0ee265892dd0348c93746b191d34eb488cf2ffb1d7bab11b645dffdd0fb",
  "width": 576,
  "height": 1024,
  "bytes": 72877,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_0_11_07": {
  "key": "sprite_m_0_11_07",
  "version": 1,
  "sha256": "d1452c6fe553aa3d685e7c54a969c3c90a0f2ca5a9b5986e6b0c703dfe809acd",
  "width": 576,
  "height": 1024,
  "bytes": 91336,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_0_11_08": {
  "key": "sprite_m_0_11_08",
  "version": 1,
  "sha256": "f4f8adc75fe88633402f2fed68d921650a438b4603457c53d3914333b121ece6",
  "width": 576,
  "height": 1024,
  "bytes": 95954,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_0_11_09": {
  "key": "sprite_m_0_11_09",
  "version": 1,
  "sha256": "dc4e922b29c62c49cd53ddbc55920f9ee6b2518f3f18e0f6790b8d4e90ebd582",
  "width": 576,
  "height": 1024,
  "bytes": 129031,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_0_11_10": {
  "key": "sprite_m_0_11_10",
  "version": 1,
  "sha256": "af51b8a0d869dd5fd7116da3f46ac266c0d679d7a8945bef3d8a3ae8601dd905",
  "width": 576,
  "height": 1024,
  "bytes": 85097,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_0_11_11": {
  "key": "sprite_m_0_11_11",
  "version": 1,
  "sha256": "e9a559b4468c28e7fa028fbda83acb0b6579513db76d90622219cef8dce13e92",
  "width": 576,
  "height": 1024,
  "bytes": 83717,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_0_11_12": {
  "key": "sprite_m_0_11_12",
  "version": 1,
  "sha256": "bcfe7501d0ca6390198e12f8d1cdf3cef6d1e7b314713dfe22f7b31c0b75d15d",
  "width": 576,
  "height": 1024,
  "bytes": 99260,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_0_11_13": {
  "key": "sprite_m_0_11_13",
  "version": 1,
  "sha256": "2dc37489f5198b11b1dd9e45fffdcb7bcf8c023b09580eb62146b44e4a360658",
  "width": 576,
  "height": 1024,
  "bytes": 134073,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_0_11_14": {
  "key": "sprite_m_0_11_14",
  "version": 1,
  "sha256": "ceb943bfcf7dfe881771694a87f0cb81951b7628acb10d8993d211ac2b5c3d93",
  "width": 576,
  "height": 1024,
  "bytes": 70174,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_0_11_15": {
  "key": "sprite_m_0_11_15",
  "version": 1,
  "sha256": "12c4f1a873475098fc81417269672a59baefe5eadbe777e0d7e7f2911435ef32",
  "width": 576,
  "height": 1024,
  "bytes": 97347,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_0_11_16": {
  "key": "sprite_m_0_11_16",
  "version": 1,
  "sha256": "92a679473015539ac655274c94b42b31acb8666e1b5f288292f9324cb12de35b",
  "width": 576,
  "height": 1024,
  "bytes": 114622,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_0_11_17": {
  "key": "sprite_m_0_11_17",
  "version": 1,
  "sha256": "e35f00a3c7840016f1977da9cf60410dfccfc74e1403ee8332b1bae81caf54e3",
  "width": 576,
  "height": 1024,
  "bytes": 88816,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_0_11_18": {
  "key": "sprite_m_0_11_18",
  "version": 1,
  "sha256": "f2d794cd76d9702d8bd4d97fd5896ed3f2a8c253feaa32be74858ae549825656",
  "width": 576,
  "height": 1024,
  "bytes": 106135,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_0_11_19": {
  "key": "sprite_m_0_11_19",
  "version": 1,
  "sha256": "a26c61303aaf37e7539891c5e62ff56f94fa1642235b01f8d1b2b17a1d7c247a",
  "width": 576,
  "height": 1024,
  "bytes": 83234,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_0_11_20": {
  "key": "sprite_m_0_11_20",
  "version": 1,
  "sha256": "652a3f79c24cfb5dededde8168e51846e9836ce1b5c2cf0c534f601f70867373",
  "width": 576,
  "height": 1024,
  "bytes": 89912,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_0_11_21": {
  "key": "sprite_m_0_11_21",
  "version": 1,
  "sha256": "59543b00a584f637dab3677efb16e4be83bcd014d26d0b1b0e810b7e5d1721c9",
  "width": 576,
  "height": 1024,
  "bytes": 98797,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_0_11_22": {
  "key": "sprite_m_0_11_22",
  "version": 1,
  "sha256": "e37394afa5f8fd37be0b889cab6cc2bea212aa509ad22f050aa095008c858e7c",
  "width": 576,
  "height": 1024,
  "bytes": 68711,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_0_11_23": {
  "key": "sprite_m_0_11_23",
  "version": 1,
  "sha256": "2726c354b507c2e2093fc7c5a6ee3def90c14a7fc674286748f2db86952a5434",
  "width": 576,
  "height": 1024,
  "bytes": 77558,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_0_11_24": {
  "key": "sprite_m_0_11_24",
  "version": 1,
  "sha256": "03636f6a5e2514ff4a6ca49d95055a5c8a1a694221d2ed362ea3e2898b33c4bf",
  "width": 576,
  "height": 1024,
  "bytes": 122039,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_0_11_25": {
  "key": "sprite_m_0_11_25",
  "version": 1,
  "sha256": "f32f19953eedb64b35bac67025cc212c132082a4cfc332ca076802bb1bbf94bf",
  "width": 576,
  "height": 1024,
  "bytes": 103449,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_0_11_26": {
  "key": "sprite_m_0_11_26",
  "version": 1,
  "sha256": "722c0f64ccc319fe8f583f46cded3769dc8e84a39d7656d6b82b0e5dd0e8c65b",
  "width": 576,
  "height": 1024,
  "bytes": 102908,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_0_11_27": {
  "key": "sprite_m_0_11_27",
  "version": 1,
  "sha256": "bea63456fe83cd265841d5c9fee3606edcf18b73a0b785ab4b805be3240e3097",
  "width": 576,
  "height": 1024,
  "bytes": 99358,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_0_11_28": {
  "key": "sprite_m_0_11_28",
  "version": 1,
  "sha256": "c9f116ff7c6e5db959f312ca710e3ae2fbf4a1c73dcd5eb9f7cfe56bc97ad6fb",
  "width": 576,
  "height": 1024,
  "bytes": 83256,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_0_11_29": {
  "key": "sprite_m_0_11_29",
  "version": 1,
  "sha256": "7a3405600305e31c92ee186751d24002791842ecb6037ad3fc2efe5bd932eeb5",
  "width": 576,
  "height": 1024,
  "bytes": 77390,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_0_11_30": {
  "key": "sprite_m_0_11_30",
  "version": 1,
  "sha256": "a076816c641526e2f19d8ebff645437bd7300ed757e6bcecd847ab6fcb5cb794",
  "width": 576,
  "height": 1024,
  "bytes": 80472,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_0_11_31": {
  "key": "sprite_m_0_11_31",
  "version": 1,
  "sha256": "467c09f74d86161acaacd78f27251f7d4c9c05c5aba04193775197812b2bf8f4",
  "width": 576,
  "height": 1024,
  "bytes": 83523,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_0_11_32": {
  "key": "sprite_m_0_11_32",
  "version": 1,
  "sha256": "fa67f9b378b7e14925b4d6fc8403c20ea67df9776ed0a78aef6d032a49316c9b",
  "width": 576,
  "height": 1024,
  "bytes": 108032,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_0_11_33": {
  "key": "sprite_m_0_11_33",
  "version": 1,
  "sha256": "9237428d812fbcf776880e109eefc7787f1c2a75b578f357162b163a5c5f9523",
  "width": 576,
  "height": 1024,
  "bytes": 90108,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_0_11_34": {
  "key": "sprite_m_0_11_34",
  "version": 1,
  "sha256": "0be887e586a73ba2aa989530055ac5c89c0c10064165a02e04f64149715c09bc",
  "width": 576,
  "height": 1024,
  "bytes": 96650,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_0_11_35": {
  "key": "sprite_m_0_11_35",
  "version": 1,
  "sha256": "4cd236b11513e32e55896924dd5e435a260aa3db51fd7150ee101ce7ffbb1c1f",
  "width": 576,
  "height": 1024,
  "bytes": 78148,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_0_11_36": {
  "key": "sprite_m_0_11_36",
  "version": 1,
  "sha256": "b3c03f36a6b8d54d12b7b93876d6d6906b1d5119538ca4ae5de98e4fc3327e32",
  "width": 576,
  "height": 1024,
  "bytes": 93173,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_12_14_01": {
  "key": "sprite_m_12_14_01",
  "version": 1,
  "sha256": "cbd9939abfc2d0f58486f17adb66e91a9c2b3a993c1e3ce456eecc2f7057b739",
  "width": 576,
  "height": 1024,
  "bytes": 86715,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_12_14_02": {
  "key": "sprite_m_12_14_02",
  "version": 1,
  "sha256": "769220ff47b8cbd90a520e4b13649d91e94d3442337fb06f30ef3faae40da056",
  "width": 576,
  "height": 1024,
  "bytes": 80470,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_12_14_03": {
  "key": "sprite_m_12_14_03",
  "version": 1,
  "sha256": "5bf76ed1ed1ceb4d73427db8dfb191e982debde73234754b477c5df27b01f7b0",
  "width": 576,
  "height": 1024,
  "bytes": 71213,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_12_14_04": {
  "key": "sprite_m_12_14_04",
  "version": 1,
  "sha256": "49ea3a4fe205332ab56863dd82cc7476e084da5aa25c22523eb26b225e95dde4",
  "width": 576,
  "height": 1024,
  "bytes": 98723,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_12_14_05": {
  "key": "sprite_m_12_14_05",
  "version": 1,
  "sha256": "f27b4bb2e85e36ef253cc664ad1926fa1fd161e0558c83fc1d37813b6b59ebf8",
  "width": 576,
  "height": 1024,
  "bytes": 100171,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_12_14_06": {
  "key": "sprite_m_12_14_06",
  "version": 1,
  "sha256": "66a5ea19fa589945cedcc560f0731eaaf1188041eb47625561f83ca95f8951e4",
  "width": 576,
  "height": 1024,
  "bytes": 75353,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_12_14_07": {
  "key": "sprite_m_12_14_07",
  "version": 1,
  "sha256": "d584c70357f791b7c90a62fb917c96417647ef3d5ce51a0770790fed151a2409",
  "width": 576,
  "height": 1024,
  "bytes": 100197,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_12_14_08": {
  "key": "sprite_m_12_14_08",
  "version": 1,
  "sha256": "528868a3e061f253e5d375cf85db729d3dc37773b3fb2be7df25443aef020185",
  "width": 576,
  "height": 1024,
  "bytes": 114779,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_12_14_09": {
  "key": "sprite_m_12_14_09",
  "version": 1,
  "sha256": "5a96a0b1f6db81f426b0391f6e77e58f35160cf90caa5576013b63c69be383b9",
  "width": 576,
  "height": 1024,
  "bytes": 112714,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_12_14_10": {
  "key": "sprite_m_12_14_10",
  "version": 1,
  "sha256": "66511086abdb81c18da8f3451c70e21c1bb18fc455844cf60ad9a84c5f550ecd",
  "width": 576,
  "height": 1024,
  "bytes": 79426,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_12_14_11": {
  "key": "sprite_m_12_14_11",
  "version": 1,
  "sha256": "ed79e21c02985aac3a9062f61f81218bf5597814dfb6991ae64c8e54772b1fa9",
  "width": 576,
  "height": 1024,
  "bytes": 78625,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_12_14_12": {
  "key": "sprite_m_12_14_12",
  "version": 1,
  "sha256": "afa2b6fd13bd4f983c62d9a1474b0f1211d17db3179a4f15a69dd84fffabe87d",
  "width": 576,
  "height": 1024,
  "bytes": 102785,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_12_14_13": {
  "key": "sprite_m_12_14_13",
  "version": 1,
  "sha256": "78290d8bbba0e186d9a3ec1bac2fdeb72313f8ebe8fda883b2c52212f367a275",
  "width": 576,
  "height": 1024,
  "bytes": 127010,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_12_14_14": {
  "key": "sprite_m_12_14_14",
  "version": 1,
  "sha256": "ec7a32fa1de296027f659879ce4485fb2eafd8528cf5c488c835e7170c7abf91",
  "width": 576,
  "height": 1024,
  "bytes": 88634,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_12_14_15": {
  "key": "sprite_m_12_14_15",
  "version": 1,
  "sha256": "7e9a18b2983fab2757fe7c77f542d1841f4b608461023d90ad005bf40c61ed2d",
  "width": 576,
  "height": 1024,
  "bytes": 89402,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_12_14_16": {
  "key": "sprite_m_12_14_16",
  "version": 1,
  "sha256": "ac42383cbbf97698c970ade77e4264b0394ec83fa48bfb557b6e5f6c964866b3",
  "width": 576,
  "height": 1024,
  "bytes": 100344,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_12_14_17": {
  "key": "sprite_m_12_14_17",
  "version": 1,
  "sha256": "1a8082d36ded296dccae467d9479531817a204dc6df8a2b94a322edcf1798a9e",
  "width": 576,
  "height": 1024,
  "bytes": 88865,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_12_14_18": {
  "key": "sprite_m_12_14_18",
  "version": 1,
  "sha256": "284e8d5760edec87e7cb71ec1cbd40e0b8487372df0ce4f0c02957838dc99c79",
  "width": 576,
  "height": 1024,
  "bytes": 104217,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_12_14_19": {
  "key": "sprite_m_12_14_19",
  "version": 1,
  "sha256": "6dc53bd0cc7f920c0988b706754409730fba906771ac1b4a13530e48de0e9361",
  "width": 576,
  "height": 1024,
  "bytes": 100322,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_12_14_20": {
  "key": "sprite_m_12_14_20",
  "version": 1,
  "sha256": "2a1caf6540ebca4082f8c2dacb3b6145c6c17fa8f176743f3fc98ec6bd6d6526",
  "width": 576,
  "height": 1024,
  "bytes": 94931,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_12_14_21": {
  "key": "sprite_m_12_14_21",
  "version": 1,
  "sha256": "6cf4a9a5a618b098350727c754a905fb3c8bb8895cb54f16cd4ae911149b4f69",
  "width": 576,
  "height": 1024,
  "bytes": 97074,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_12_14_22": {
  "key": "sprite_m_12_14_22",
  "version": 1,
  "sha256": "a750bfe4f8443f883334e9b3776f937c23d61d55b23e16e461a333dfec928edc",
  "width": 576,
  "height": 1024,
  "bytes": 86098,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_12_14_23": {
  "key": "sprite_m_12_14_23",
  "version": 1,
  "sha256": "35d8b4b0db8e02e62a055ec98cba8d885b2db4ec45aa96051b52ffc6cec3a28c",
  "width": 576,
  "height": 1024,
  "bytes": 90902,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_12_14_24": {
  "key": "sprite_m_12_14_24",
  "version": 1,
  "sha256": "8ca78b7421e35e30b29d8a042a6237d5edf7f2312336aa070ad2d4d15ac8592d",
  "width": 576,
  "height": 1024,
  "bytes": 114280,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_12_14_25": {
  "key": "sprite_m_12_14_25",
  "version": 1,
  "sha256": "0eb27f7d466bb8d3d2f3a303b2344c955e36b032773fe269050a1768694a2c09",
  "width": 576,
  "height": 1024,
  "bytes": 121932,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_12_14_26": {
  "key": "sprite_m_12_14_26",
  "version": 1,
  "sha256": "310a8c28b72355bbedc17dd2c13e41c1340ba8f881c631fd94c915c64a08bafd",
  "width": 576,
  "height": 1024,
  "bytes": 109120,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_12_14_27": {
  "key": "sprite_m_12_14_27",
  "version": 1,
  "sha256": "3cd82d91aa1399ca814fdf98cf18f16380522e9127b9eae9d50d2fe0b4883975",
  "width": 576,
  "height": 1024,
  "bytes": 114476,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_12_14_28": {
  "key": "sprite_m_12_14_28",
  "version": 1,
  "sha256": "f9436634b6d1158d6b880440ae52934775207284255c417118f7fa9a12bec1f7",
  "width": 576,
  "height": 1024,
  "bytes": 97009,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_12_14_29": {
  "key": "sprite_m_12_14_29",
  "version": 1,
  "sha256": "58038b2b79c06b6fac98774a39fd675d6e6c6ad85bb90cc8680b8fa074fe4be7",
  "width": 576,
  "height": 1024,
  "bytes": 88724,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_12_14_30": {
  "key": "sprite_m_12_14_30",
  "version": 1,
  "sha256": "db3ac053f01992e4f7cd9c5076d2f78daa32540fad8a35da54b806d8d5e82f08",
  "width": 576,
  "height": 1024,
  "bytes": 87916,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_12_14_31": {
  "key": "sprite_m_12_14_31",
  "version": 1,
  "sha256": "28148fbc835039dfc8e7dd34d1a146f656570a347ab9b1ac1cadd35da9d09144",
  "width": 576,
  "height": 1024,
  "bytes": 98249,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_12_14_32": {
  "key": "sprite_m_12_14_32",
  "version": 1,
  "sha256": "e0fb12ffd874f6668a97176b9b34592d040656575d947ebe832db410362ec2aa",
  "width": 576,
  "height": 1024,
  "bytes": 116731,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_12_14_33": {
  "key": "sprite_m_12_14_33",
  "version": 1,
  "sha256": "262fd18e25c728f65035764bf8bddb3ca6e657984fd29c80a70968356a54d0b7",
  "width": 576,
  "height": 1024,
  "bytes": 91928,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_12_14_34": {
  "key": "sprite_m_12_14_34",
  "version": 1,
  "sha256": "383e850637e89da0e720a5764f923eeace770e60e70b3f45a2c33dc8fd46613b",
  "width": 576,
  "height": 1024,
  "bytes": 114008,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_12_14_35": {
  "key": "sprite_m_12_14_35",
  "version": 1,
  "sha256": "c6e7718306e7a4bec471a61de83f87c5ecd0200655a2a5f1db7a17df31e556e0",
  "width": 576,
  "height": 1024,
  "bytes": 93323,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_12_14_36": {
  "key": "sprite_m_12_14_36",
  "version": 1,
  "sha256": "0fbbbe5cb3f1c06904a4d120eb6bbbf4f4626e3e332f7fe33e268800718e0516",
  "width": 576,
  "height": 1024,
  "bytes": 108547,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_15_17_01": {
  "key": "sprite_m_15_17_01",
  "version": 1,
  "sha256": "b41bfca90ba59da94bea195185bba044f4fa7232a11e6089f5b15b9ff094da44",
  "width": 576,
  "height": 1024,
  "bytes": 80940,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_15_17_02": {
  "key": "sprite_m_15_17_02",
  "version": 1,
  "sha256": "fcd22487a320478eeeda4fe75cc63a0b0883fc5cd3514a291eb876dc00a0f960",
  "width": 576,
  "height": 1024,
  "bytes": 58754,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_15_17_03": {
  "key": "sprite_m_15_17_03",
  "version": 1,
  "sha256": "ca67d402b953c2406dbc67b95437702d35d8cff7cc5959d0c083b497419698b5",
  "width": 576,
  "height": 1024,
  "bytes": 67474,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_15_17_04": {
  "key": "sprite_m_15_17_04",
  "version": 1,
  "sha256": "07a414dbc16ee80be1038f9eae6fef51a9b3d195e84fa3e0008726c61cee2a1e",
  "width": 576,
  "height": 1024,
  "bytes": 88740,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_15_17_05": {
  "key": "sprite_m_15_17_05",
  "version": 1,
  "sha256": "a0dba303fab9f457d199418ade825743a77d9259c2ad043915bbaab9b959aa6e",
  "width": 576,
  "height": 1024,
  "bytes": 82118,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_15_17_06": {
  "key": "sprite_m_15_17_06",
  "version": 1,
  "sha256": "b38ed4c13fce97f16ef01b219710cbf0391f677dafc2aec1af0c25040771f291",
  "width": 576,
  "height": 1024,
  "bytes": 74988,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_15_17_07": {
  "key": "sprite_m_15_17_07",
  "version": 1,
  "sha256": "1b0b3cc91c51b08fe2f9fa499911658cd2cb1d7b27117002b2a520a649227dca",
  "width": 576,
  "height": 1024,
  "bytes": 99558,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_15_17_08": {
  "key": "sprite_m_15_17_08",
  "version": 1,
  "sha256": "d57f09debe285979c92f8a69dea9bdc6d3eae989e8d6176174e0019710014c52",
  "width": 576,
  "height": 1024,
  "bytes": 118788,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_15_17_09": {
  "key": "sprite_m_15_17_09",
  "version": 1,
  "sha256": "1b7b779060d52550ede7614d13a5931e421739e4afd170e92d9477c94a727576",
  "width": 576,
  "height": 1024,
  "bytes": 90362,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_15_17_10": {
  "key": "sprite_m_15_17_10",
  "version": 1,
  "sha256": "fe2f0737ecec8a72ce5d676f6d3fc67f73e27e0527d287e06eae815fa22aac9e",
  "width": 576,
  "height": 1024,
  "bytes": 85266,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_15_17_11": {
  "key": "sprite_m_15_17_11",
  "version": 1,
  "sha256": "ca92213b29a964214265a9590ee9430ae258b17ed59c4e52bb277db8003e060d",
  "width": 576,
  "height": 1024,
  "bytes": 90701,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_15_17_12": {
  "key": "sprite_m_15_17_12",
  "version": 1,
  "sha256": "57d20de0b5549700e825f0ad5405b86bdcf32c065860a4bda8381b31cc93593b",
  "width": 576,
  "height": 1024,
  "bytes": 106395,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_15_17_13": {
  "key": "sprite_m_15_17_13",
  "version": 1,
  "sha256": "b47b43f13e0a07c07d5f4c5c3608e550ee03ed8500076cf9fbccd1959b9d59e5",
  "width": 576,
  "height": 1024,
  "bytes": 154908,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_15_17_14": {
  "key": "sprite_m_15_17_14",
  "version": 1,
  "sha256": "b2a08ff646e2648aee641517c7ecc2a21141416d78641042479c989d068da363",
  "width": 576,
  "height": 1024,
  "bytes": 104554,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_15_17_15": {
  "key": "sprite_m_15_17_15",
  "version": 1,
  "sha256": "52acf35e20ea3fc5ca44a44b7909e8f8c777cab6100f201121adf323c8a6a36b",
  "width": 576,
  "height": 1024,
  "bytes": 112675,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_15_17_16": {
  "key": "sprite_m_15_17_16",
  "version": 1,
  "sha256": "7542162d3326d9c3c2bb544e78ce5c771a69253a9662ea62233b98b5e7e5c8e4",
  "width": 576,
  "height": 1024,
  "bytes": 112160,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_15_17_17": {
  "key": "sprite_m_15_17_17",
  "version": 1,
  "sha256": "e8243972ddf08a9a31602f8a7c2b3cbf22dc3e3fc7be8407bdbe89d569c0a22a",
  "width": 576,
  "height": 1024,
  "bytes": 108991,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_15_17_18": {
  "key": "sprite_m_15_17_18",
  "version": 1,
  "sha256": "ee6824e3c94dd1ca7828a5994cd3b52451560dfac459f63397b7bff5a4437e4b",
  "width": 576,
  "height": 1024,
  "bytes": 104845,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_15_17_19": {
  "key": "sprite_m_15_17_19",
  "version": 1,
  "sha256": "7f1ab6834007271cdcd2cb98125047f24b62562fb63cc285edafd2a5ea896aa7",
  "width": 576,
  "height": 1024,
  "bytes": 88725,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_15_17_20": {
  "key": "sprite_m_15_17_20",
  "version": 1,
  "sha256": "17e2cd763c26ebf4846dc725a3041cdaee8aa31b8e7b749a2fd9b457827fbf0f",
  "width": 576,
  "height": 1024,
  "bytes": 101251,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_15_17_21": {
  "key": "sprite_m_15_17_21",
  "version": 1,
  "sha256": "2bc200de46924511e190fc1f3438fe6225efa757bbee036b804a64694161f1f4",
  "width": 576,
  "height": 1024,
  "bytes": 98467,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_15_17_22": {
  "key": "sprite_m_15_17_22",
  "version": 1,
  "sha256": "0e3fa7b921c140281f78ee8dcb501284b2b86ab08e1f60dc7301b109675a24d4",
  "width": 576,
  "height": 1024,
  "bytes": 92470,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_15_17_23": {
  "key": "sprite_m_15_17_23",
  "version": 1,
  "sha256": "93549cab71ee3bfac17c29eeab006a9fb89d5bd06b03b09ab3261ddd0bc441bc",
  "width": 576,
  "height": 1024,
  "bytes": 98342,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_15_17_24": {
  "key": "sprite_m_15_17_24",
  "version": 1,
  "sha256": "529f43bdb0b7088fc2cbf88ba1e729849db6d87b24e2e239747c88c4aaa3af3a",
  "width": 576,
  "height": 1024,
  "bytes": 128917,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_15_17_25": {
  "key": "sprite_m_15_17_25",
  "version": 1,
  "sha256": "c598ef50c3318f2f117daa0e02f8ecc34b17df6730930c97e397a4592299ab49",
  "width": 576,
  "height": 1024,
  "bytes": 127140,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_15_17_26": {
  "key": "sprite_m_15_17_26",
  "version": 1,
  "sha256": "140fed768a93be0a4789da5b353b0b29a7ed6a7ff6998ea67cf668a0e63ba218",
  "width": 576,
  "height": 1024,
  "bytes": 111043,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_15_17_27": {
  "key": "sprite_m_15_17_27",
  "version": 1,
  "sha256": "7a305cbf0070081b3e7cf4b36caf32297e47c5531c0a183b6a9dd7f4c6d7fb9a",
  "width": 576,
  "height": 1024,
  "bytes": 116823,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_15_17_28": {
  "key": "sprite_m_15_17_28",
  "version": 1,
  "sha256": "73c3e47dbd282a02d85fef9b6854be7085f606794fd4bb1f78033c9f01d33750",
  "width": 576,
  "height": 1024,
  "bytes": 84261,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_15_17_29": {
  "key": "sprite_m_15_17_29",
  "version": 1,
  "sha256": "52505334d54b4df60e175f9d9edfc6948e38899c112f570e0207e1d519ec5166",
  "width": 576,
  "height": 1024,
  "bytes": 79857,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_15_17_30": {
  "key": "sprite_m_15_17_30",
  "version": 1,
  "sha256": "c5c3ad29995f0d76692f86a8f86b689ef77f2d5a4cc7cd17655fc2d63f2c214d",
  "width": 576,
  "height": 1024,
  "bytes": 83453,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_15_17_31": {
  "key": "sprite_m_15_17_31",
  "version": 1,
  "sha256": "cdb3b2b4750784fd979501010755f178d1dec2a4ce66254766fd523674011f0b",
  "width": 576,
  "height": 1024,
  "bytes": 96431,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_15_17_32": {
  "key": "sprite_m_15_17_32",
  "version": 1,
  "sha256": "bc6ee09b153c52e2cdbdb95fc1d7c535d75a4482f47ee37e8a6f25162afa5782",
  "width": 576,
  "height": 1024,
  "bytes": 113039,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_15_17_33": {
  "key": "sprite_m_15_17_33",
  "version": 1,
  "sha256": "049d1ba79e3ff48b8deb77ed1b36c372458e8a42e0ea6a2e4087f97942fd62bc",
  "width": 576,
  "height": 1024,
  "bytes": 95816,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_15_17_34": {
  "key": "sprite_m_15_17_34",
  "version": 1,
  "sha256": "09e8f3c6dee76ce7e965b93e4dd696bf8b3c794f8ff4d4f73fd903312c04b8ef",
  "width": 576,
  "height": 1024,
  "bytes": 89729,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_15_17_35": {
  "key": "sprite_m_15_17_35",
  "version": 1,
  "sha256": "0596dead9fc9f5f5a9b8189d7439e079e5ca7cf5a9df9ccdf7bb9f1f59de6125",
  "width": 576,
  "height": 1024,
  "bytes": 94303,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_15_17_36": {
  "key": "sprite_m_15_17_36",
  "version": 1,
  "sha256": "b49ff0b50dbf58c2618803fe993408d1deb3af1f124a5271f0ab33ded89c1873",
  "width": 576,
  "height": 1024,
  "bytes": 98462,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_18_22_01": {
  "key": "sprite_m_18_22_01",
  "version": 1,
  "sha256": "2844e43b91821660b674d4501c52999ce62f03a0cb35041f9b2a141a403c6aa8",
  "width": 576,
  "height": 1024,
  "bytes": 55523,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_18_22_02": {
  "key": "sprite_m_18_22_02",
  "version": 1,
  "sha256": "16bdc320d5a704c6532e96a7f1d5fcc1754f40bf838dcd50f1d0a1015716798e",
  "width": 576,
  "height": 1024,
  "bytes": 61475,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_18_22_03": {
  "key": "sprite_m_18_22_03",
  "version": 1,
  "sha256": "2a244e86194be5bc0da3ccad42832bc702bf17b4649c66d0fb3faaa2931bdfce",
  "width": 576,
  "height": 1024,
  "bytes": 120484,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_18_22_04": {
  "key": "sprite_m_18_22_04",
  "version": 1,
  "sha256": "b4ccb5ad0ac876ec9170c6c93e5d10b6a6e3e00b0988a0040831b8f2a8110427",
  "width": 576,
  "height": 1024,
  "bytes": 120238,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_18_22_05": {
  "key": "sprite_m_18_22_05",
  "version": 1,
  "sha256": "fcf210eec2f97e4bf87813245f27dd7494ff6276589318ebb1f10cbdc7b8c7d7",
  "width": 576,
  "height": 1024,
  "bytes": 75506,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_18_22_06": {
  "key": "sprite_m_18_22_06",
  "version": 1,
  "sha256": "cc28e1d032598ac7220f77ae407c6655f860a063d1aca3691e867d095e4af881",
  "width": 576,
  "height": 1024,
  "bytes": 88451,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_18_22_07": {
  "key": "sprite_m_18_22_07",
  "version": 1,
  "sha256": "9be100a7f17f4feb83a00450abfab34f29c02335aeb5d24cc4d6b2c167e5aa2f",
  "width": 576,
  "height": 1024,
  "bytes": 82675,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_18_22_08": {
  "key": "sprite_m_18_22_08",
  "version": 1,
  "sha256": "3c6c03ceb39319afaec8a0528793f1861a08f024580aeb90ca80b914e17f9a8a",
  "width": 576,
  "height": 1024,
  "bytes": 79262,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_18_22_09": {
  "key": "sprite_m_18_22_09",
  "version": 1,
  "sha256": "2e757dbd9e7d73ad8b2b3eb6dc65243e09d11b1332d6c398af6d3d3f2ed15e05",
  "width": 576,
  "height": 1024,
  "bytes": 92476,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_18_22_10": {
  "key": "sprite_m_18_22_10",
  "version": 1,
  "sha256": "b78459c0a4c47c812f3a35b367d67becffaeb6985b374b7b0e6b3bc3d6eeac51",
  "width": 576,
  "height": 1024,
  "bytes": 94929,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_18_22_11": {
  "key": "sprite_m_18_22_11",
  "version": 1,
  "sha256": "5890970f9d9acbda1c7de65b915a05ef49318a7264a72f9995437815a16ea241",
  "width": 576,
  "height": 1024,
  "bytes": 94900,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_18_22_12": {
  "key": "sprite_m_18_22_12",
  "version": 1,
  "sha256": "c6bbedc662adc1b5c649278ae8c39975224fdf21d46fc4505e595708343570e2",
  "width": 576,
  "height": 1024,
  "bytes": 89783,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_18_22_13": {
  "key": "sprite_m_18_22_13",
  "version": 1,
  "sha256": "0fcbbaad41284c46e036d65a669dd1ee76a31d3ec2c094a0250e9dd9743cb39f",
  "width": 576,
  "height": 1024,
  "bytes": 137494,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_18_22_14": {
  "key": "sprite_m_18_22_14",
  "version": 1,
  "sha256": "dc22d92d6b07305af812ae82fc0187e1a98ff9569d5da967723ce7ff5721a218",
  "width": 576,
  "height": 1024,
  "bytes": 109881,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_18_22_15": {
  "key": "sprite_m_18_22_15",
  "version": 1,
  "sha256": "db450a0c53933f3ce53517e58dfeef8bcac4e2a3dbbb9cbdd9c1890f4e2b7f68",
  "width": 576,
  "height": 1024,
  "bytes": 101787,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_18_22_16": {
  "key": "sprite_m_18_22_16",
  "version": 1,
  "sha256": "adad974612e7ba43d2c01864e5cc3ff098b633e7dfad64537c819d11a71a4a89",
  "width": 576,
  "height": 1024,
  "bytes": 146847,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_18_22_17": {
  "key": "sprite_m_18_22_17",
  "version": 1,
  "sha256": "80509686d73a10b640a108f64af7c4155c3829e3ffd9406f409fa84441dc19fe",
  "width": 576,
  "height": 1024,
  "bytes": 116435,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_18_22_18": {
  "key": "sprite_m_18_22_18",
  "version": 1,
  "sha256": "c1f328f62259c5323ebb2fcaa5ee95b0fef99926931d5903bf331aa397b80a99",
  "width": 576,
  "height": 1024,
  "bytes": 90160,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_18_22_19": {
  "key": "sprite_m_18_22_19",
  "version": 1,
  "sha256": "8dd95710309e42a3c9cc525b196571f985d6337232ce00630408e912deccb3a8",
  "width": 576,
  "height": 1024,
  "bytes": 91433,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_18_22_20": {
  "key": "sprite_m_18_22_20",
  "version": 1,
  "sha256": "648e87d0e17504e7e952b2ca72db42d261d06c7356b42aa971f7c8f7b41a4656",
  "width": 576,
  "height": 1024,
  "bytes": 109765,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_18_22_21": {
  "key": "sprite_m_18_22_21",
  "version": 1,
  "sha256": "ad2a266d44c9dd4bca7cb0b68fbcbb8cd8623e4574831e4cf7006d420957b88f",
  "width": 576,
  "height": 1024,
  "bytes": 143963,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_18_22_22": {
  "key": "sprite_m_18_22_22",
  "version": 1,
  "sha256": "f6d181c3dd401f789cf7145a69f9f99ee6bc98dddbdf1dc0a7a5170a4f6f4ede",
  "width": 576,
  "height": 1024,
  "bytes": 91028,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_18_22_23": {
  "key": "sprite_m_18_22_23",
  "version": 1,
  "sha256": "ac23b15ae8617a9c8f42329b4437a5b3512c4c4a77c3d088184e81577ecf77d0",
  "width": 576,
  "height": 1024,
  "bytes": 73283,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_18_22_24": {
  "key": "sprite_m_18_22_24",
  "version": 1,
  "sha256": "50f084d2694c4ede5b432d6571bc6bd92aedd1aaf3e036db85436abf0ac0afea",
  "width": 576,
  "height": 1024,
  "bytes": 106604,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_18_22_25": {
  "key": "sprite_m_18_22_25",
  "version": 1,
  "sha256": "de1c7b7537e2f81e4fe0567734aac198de8fdb3faa9f90f6479c3338916c5dfa",
  "width": 576,
  "height": 1024,
  "bytes": 106524,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_18_22_26": {
  "key": "sprite_m_18_22_26",
  "version": 1,
  "sha256": "ee8b63593f05f983b05065e730387e01c493770e54a9ea5d0a889f894452e4df",
  "width": 576,
  "height": 1024,
  "bytes": 107841,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_18_22_27": {
  "key": "sprite_m_18_22_27",
  "version": 1,
  "sha256": "5f8a3f53e4898e58ce48befcdf5bd6cc4c97cf178de90ee0f05a917ce7f7bae9",
  "width": 576,
  "height": 1024,
  "bytes": 94767,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_18_22_28": {
  "key": "sprite_m_18_22_28",
  "version": 1,
  "sha256": "2bd22c3de644a9af91c2309ed4c73e5184c439ba2a8db228752be0ebcf8863b0",
  "width": 576,
  "height": 1024,
  "bytes": 86461,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_18_22_29": {
  "key": "sprite_m_18_22_29",
  "version": 1,
  "sha256": "5dbb6171cf1b777f0440c7a6810b2ef64f80d77832199f24e1ed69416d448742",
  "width": 576,
  "height": 1024,
  "bytes": 95220,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_18_22_30": {
  "key": "sprite_m_18_22_30",
  "version": 1,
  "sha256": "0b6a763edee470fee939d06dcf0c973b8c1d6c7999db3a2ac7bcf10897817e88",
  "width": 576,
  "height": 1024,
  "bytes": 122654,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_18_22_31": {
  "key": "sprite_m_18_22_31",
  "version": 1,
  "sha256": "eeaa6e5f3c57244a00bb931e40f5e6ab2bb6149ad267125a7e25d9eaf9c75be5",
  "width": 576,
  "height": 1024,
  "bytes": 127434,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_18_22_32": {
  "key": "sprite_m_18_22_32",
  "version": 1,
  "sha256": "8e2de9490f3d44f1d2fb2d40660936797ec1da05c24012999f76d6e644219528",
  "width": 576,
  "height": 1024,
  "bytes": 117479,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_18_22_33": {
  "key": "sprite_m_18_22_33",
  "version": 1,
  "sha256": "ff7392cde39e66b158e5e55efed4b94ca88736d0e07800bb6c2249e186addc17",
  "width": 576,
  "height": 1024,
  "bytes": 109998,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_18_22_34": {
  "key": "sprite_m_18_22_34",
  "version": 1,
  "sha256": "d1d6bc92fed464f2c740ba4ae7e48f8bd5e957c59325b487086eba93c2e8c38c",
  "width": 576,
  "height": 1024,
  "bytes": 93148,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_18_22_35": {
  "key": "sprite_m_18_22_35",
  "version": 1,
  "sha256": "67453df3c50ae701e6d4fa3187e973c3113104d59bd7a682ce84d092958bc7f1",
  "width": 576,
  "height": 1024,
  "bytes": 112741,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_18_22_36": {
  "key": "sprite_m_18_22_36",
  "version": 1,
  "sha256": "ad99006989dcec29a4745bbaedff6e4d54ac4ebcd5397a94724d0f0b36eb2113",
  "width": 576,
  "height": 1024,
  "bytes": 124202,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_23_29_01": {
  "key": "sprite_m_23_29_01",
  "version": 1,
  "sha256": "b7a76bceb62ce2b6e9a18108c45da875a53423fb0eab33fe7be77f923ff0f57b",
  "width": 576,
  "height": 1024,
  "bytes": 63647,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_23_29_02": {
  "key": "sprite_m_23_29_02",
  "version": 1,
  "sha256": "5976244fd3d48121c9ddd3b93797fb2a3acd99fc883f3ccb99219f87d3d9bf14",
  "width": 576,
  "height": 1024,
  "bytes": 76937,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_23_29_03": {
  "key": "sprite_m_23_29_03",
  "version": 1,
  "sha256": "73bb343c2cec35576d99859fa78cd94f8771ed029d412bac533f509e8f422a54",
  "width": 576,
  "height": 1024,
  "bytes": 132640,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_23_29_04": {
  "key": "sprite_m_23_29_04",
  "version": 1,
  "sha256": "6e00a5ccc92dfc9d49c74a7f5acc256a260c5b6a13de2989d619cbbcd2d8678f",
  "width": 576,
  "height": 1024,
  "bytes": 65873,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_23_29_05": {
  "key": "sprite_m_23_29_05",
  "version": 1,
  "sha256": "aa4c4af9c925f5a7e4d328326ec56f43b41cc2fd69c054cd54e7322194c10b8e",
  "width": 576,
  "height": 1024,
  "bytes": 94232,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_23_29_06": {
  "key": "sprite_m_23_29_06",
  "version": 1,
  "sha256": "dc4b64b50f88a59192f5f1edd9e8d7585f999752f60518911421ed08dbdda3f2",
  "width": 576,
  "height": 1024,
  "bytes": 91396,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_23_29_07": {
  "key": "sprite_m_23_29_07",
  "version": 1,
  "sha256": "4c2b7fc986913402a6ebeb7f71c0d47da4d18e949d233adb51609c58712da8ba",
  "width": 576,
  "height": 1024,
  "bytes": 100775,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_23_29_08": {
  "key": "sprite_m_23_29_08",
  "version": 1,
  "sha256": "9eb1965ca4b9064f7b5bb5424475d2c0767c55ec6efec400fc8a25abd5b50652",
  "width": 576,
  "height": 1024,
  "bytes": 95219,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_23_29_09": {
  "key": "sprite_m_23_29_09",
  "version": 1,
  "sha256": "bc7fc09a5b288ce8c13489aa3bff049e427e5d8bb1301825c3ef271a1bf7c729",
  "width": 576,
  "height": 1024,
  "bytes": 114578,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_23_29_10": {
  "key": "sprite_m_23_29_10",
  "version": 1,
  "sha256": "8c5389173ec32945e55729ff3afd94cd24b9edf202c9ddbd04cc71e8df7c035f",
  "width": 576,
  "height": 1024,
  "bytes": 76339,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_23_29_11": {
  "key": "sprite_m_23_29_11",
  "version": 1,
  "sha256": "ffb38a46147f5af268f2891c5f9ff6621a87d2c104bff24d4c6110f2ea9e4cd9",
  "width": 576,
  "height": 1024,
  "bytes": 106171,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_23_29_12": {
  "key": "sprite_m_23_29_12",
  "version": 1,
  "sha256": "75e03c996438ea8be064426d2339a03902c395fffbde43f21b459e469c63b683",
  "width": 576,
  "height": 1024,
  "bytes": 80641,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_23_29_13": {
  "key": "sprite_m_23_29_13",
  "version": 1,
  "sha256": "cd3821dbdc989c5989ffab1ab2888a8d3fe5350c977cb766651e17feacc9da95",
  "width": 576,
  "height": 1024,
  "bytes": 91886,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_23_29_14": {
  "key": "sprite_m_23_29_14",
  "version": 1,
  "sha256": "8424c88f8f0ca6da2a0ab0a7cc0b8b680a8bce9afce191abab55b42ad1575996",
  "width": 576,
  "height": 1024,
  "bytes": 67137,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_23_29_15": {
  "key": "sprite_m_23_29_15",
  "version": 1,
  "sha256": "52b1ecabec0db4e10654c22c3091f0eb167c00107e17868ddadc70d1c06d338f",
  "width": 576,
  "height": 1024,
  "bytes": 75875,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_23_29_16": {
  "key": "sprite_m_23_29_16",
  "version": 1,
  "sha256": "9cc5922158189b48fd84ee31e6ebb9d854133aa95d3422a57e2802deac8147cb",
  "width": 576,
  "height": 1024,
  "bytes": 74762,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_23_29_17": {
  "key": "sprite_m_23_29_17",
  "version": 1,
  "sha256": "f90feb4aafaa95fec04bf78f948278e72e08e44248da35a04e7130b606797b2b",
  "width": 576,
  "height": 1024,
  "bytes": 79169,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_23_29_18": {
  "key": "sprite_m_23_29_18",
  "version": 1,
  "sha256": "b49dc5313580552c47d70e9a8f8c46cbed2b592907705b629dfa14fc4c6bf8da",
  "width": 576,
  "height": 1024,
  "bytes": 84668,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_23_29_19": {
  "key": "sprite_m_23_29_19",
  "version": 1,
  "sha256": "3c682f88c9f9c0822c45e37f8b837201833fa397e7a80fb744b86f6cac477d71",
  "width": 576,
  "height": 1024,
  "bytes": 77527,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_23_29_20": {
  "key": "sprite_m_23_29_20",
  "version": 1,
  "sha256": "300340fe3dcd592301e30b17fbe1654d76fe040cd331ad4ed2cad526e11d22d4",
  "width": 576,
  "height": 1024,
  "bytes": 133610,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_23_29_21": {
  "key": "sprite_m_23_29_21",
  "version": 1,
  "sha256": "36bb116222c8852d89dea54d0dbc918522694f404ce89bad76a8749efe8ea43d",
  "width": 576,
  "height": 1024,
  "bytes": 125316,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_23_29_22": {
  "key": "sprite_m_23_29_22",
  "version": 1,
  "sha256": "23ed6afaf548e00fdc70dad280ee88cc2fa8e1b6369367485e6c7764c95526b6",
  "width": 576,
  "height": 1024,
  "bytes": 105828,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_23_29_23": {
  "key": "sprite_m_23_29_23",
  "version": 1,
  "sha256": "0cad9ddc30db6b311abfda8080b33e4e00a6452077d36f71f55fe10926c35171",
  "width": 576,
  "height": 1024,
  "bytes": 158233,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_23_29_24": {
  "key": "sprite_m_23_29_24",
  "version": 1,
  "sha256": "5a11a75fb8bd4eb5034c8d53a86e62a4312746a7150e72567398b32a6175933b",
  "width": 576,
  "height": 1024,
  "bytes": 105993,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_23_29_25": {
  "key": "sprite_m_23_29_25",
  "version": 1,
  "sha256": "f24a408d7d359038772026ce641dde90a7ea44ac4f19d45b1bfd89dbab0ab0db",
  "width": 576,
  "height": 1024,
  "bytes": 117974,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_23_29_26": {
  "key": "sprite_m_23_29_26",
  "version": 1,
  "sha256": "3166796e710b5c35456a4433f9d5c9216417503b4bb1917d6eb06c5dcacdddd9",
  "width": 576,
  "height": 1024,
  "bytes": 148383,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_23_29_27": {
  "key": "sprite_m_23_29_27",
  "version": 1,
  "sha256": "73eb87a53d2eeeb9b4f9ada925045fa286d8c76edc97d67accc001e509706e24",
  "width": 576,
  "height": 1024,
  "bytes": 159034,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_23_29_28": {
  "key": "sprite_m_23_29_28",
  "version": 1,
  "sha256": "cda3520daa034c2e4162d656d6e505f37982bbb6d00f57fae76eff430af0dda1",
  "width": 576,
  "height": 1024,
  "bytes": 130997,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_23_29_29": {
  "key": "sprite_m_23_29_29",
  "version": 1,
  "sha256": "0166212cee24a07584f9299480fc2dfaf677aad423fb4bea1f3b6b6ae8b1c0c8",
  "width": 576,
  "height": 1024,
  "bytes": 114095,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_23_29_30": {
  "key": "sprite_m_23_29_30",
  "version": 1,
  "sha256": "d567908ea7ab23b9d2fe6126581630759c478cdbee31512eacbd680a16e871f0",
  "width": 576,
  "height": 1024,
  "bytes": 174258,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_23_29_31": {
  "key": "sprite_m_23_29_31",
  "version": 1,
  "sha256": "5c647bb413ed901c655128bb49b586543946399c9382092c52807c8056c52672",
  "width": 576,
  "height": 1024,
  "bytes": 124679,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_23_29_32": {
  "key": "sprite_m_23_29_32",
  "version": 1,
  "sha256": "99c5940db8c65019c353b173c6bcb996b33cc6f2a46ba5b2edc24f2951e96c40",
  "width": 576,
  "height": 1024,
  "bytes": 114151,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_23_29_33": {
  "key": "sprite_m_23_29_33",
  "version": 1,
  "sha256": "67d100daa93d49a6bd50bb0b49e16bc104574883ed6fec2072ddc871ffb49dc9",
  "width": 576,
  "height": 1024,
  "bytes": 116042,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_23_29_34": {
  "key": "sprite_m_23_29_34",
  "version": 1,
  "sha256": "7aeb9838ee29c964b6e8c2f8515e591e75cdd27c2ef76d49ea3731a4f6e8bd96",
  "width": 576,
  "height": 1024,
  "bytes": 108140,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_23_29_35": {
  "key": "sprite_m_23_29_35",
  "version": 1,
  "sha256": "d2dde15e539f0f055041b09807c757b63b210bae3acede616a33875d2e40642c",
  "width": 576,
  "height": 1024,
  "bytes": 188252,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_23_29_36": {
  "key": "sprite_m_23_29_36",
  "version": 1,
  "sha256": "c3f5fae3d4379756970f5b37d2f81d17cdc30df91cee660b1d3e029807bb34c4",
  "width": 576,
  "height": 1024,
  "bytes": 98690,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_30_39_01": {
  "key": "sprite_m_30_39_01",
  "version": 1,
  "sha256": "1f503786c07067556f84594bf5a504e864b92ec293bc852ae286e46121fb45c1",
  "width": 576,
  "height": 1024,
  "bytes": 72163,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_30_39_02": {
  "key": "sprite_m_30_39_02",
  "version": 1,
  "sha256": "16e27ed9b28b034751f279f40f5b9632d7f7416262f049d3d5b5b002b68343e5",
  "width": 576,
  "height": 1024,
  "bytes": 96460,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_30_39_03": {
  "key": "sprite_m_30_39_03",
  "version": 1,
  "sha256": "1a2269ab21d53c9b2fbaf964451ece9856c3dfc0839642260da968c7a50a648b",
  "width": 576,
  "height": 1024,
  "bytes": 143831,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_30_39_04": {
  "key": "sprite_m_30_39_04",
  "version": 1,
  "sha256": "3021a15f830694e50723b27b1e5e96876a14d2f33bafa09470851c5519e42409",
  "width": 576,
  "height": 1024,
  "bytes": 81035,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_30_39_05": {
  "key": "sprite_m_30_39_05",
  "version": 1,
  "sha256": "69d05e628ef1f76ef35aa3adeaf1d6c38f4191281d3ca46a34d0a9916f07a182",
  "width": 576,
  "height": 1024,
  "bytes": 96855,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_30_39_06": {
  "key": "sprite_m_30_39_06",
  "version": 1,
  "sha256": "1b023b5f597da5bad99cf615b4eec192ee7ef366cc3e2cd156d1117afe57f409",
  "width": 576,
  "height": 1024,
  "bytes": 109616,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_30_39_07": {
  "key": "sprite_m_30_39_07",
  "version": 1,
  "sha256": "c8a3f05c60f866f87c0d52128a94404cd79e0b2d553f63a7b51d8500fbf48b9b",
  "width": 576,
  "height": 1024,
  "bytes": 97321,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_30_39_08": {
  "key": "sprite_m_30_39_08",
  "version": 1,
  "sha256": "5739d3a9209760f2f513d915671fb1455a0afff0441ccbf49e5f769c49a2173d",
  "width": 576,
  "height": 1024,
  "bytes": 128554,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_30_39_09": {
  "key": "sprite_m_30_39_09",
  "version": 1,
  "sha256": "58c03e5a6e609dbb43e29be429ce5a40f0cdb33f6f0ce2a2baf36521c2bd213a",
  "width": 576,
  "height": 1024,
  "bytes": 88037,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_30_39_10": {
  "key": "sprite_m_30_39_10",
  "version": 1,
  "sha256": "253341f440133368bda554b3d88dde208071acb14a1d63f57df29ee08f6e7191",
  "width": 576,
  "height": 1024,
  "bytes": 79587,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_30_39_11": {
  "key": "sprite_m_30_39_11",
  "version": 1,
  "sha256": "e49ee3d05a273aca13030969ac753c41311ae67750fdf4fc4b899af29e6b0029",
  "width": 576,
  "height": 1024,
  "bytes": 90355,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_30_39_12": {
  "key": "sprite_m_30_39_12",
  "version": 1,
  "sha256": "d7a3bf67fb8710fc84ccbbd3f79d216563b8699f9ab782b8496425cfd9345e98",
  "width": 576,
  "height": 1024,
  "bytes": 142850,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_30_39_13": {
  "key": "sprite_m_30_39_13",
  "version": 1,
  "sha256": "1073968c31a6aeceaad0ddc970311a101f58c037361c5275f103073ef1d4b00b",
  "width": 576,
  "height": 1024,
  "bytes": 91300,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_30_39_14": {
  "key": "sprite_m_30_39_14",
  "version": 1,
  "sha256": "93136f5a7cc1c56d14eb23199a393f90920e8425c5a493230254b20eff235159",
  "width": 576,
  "height": 1024,
  "bytes": 96026,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_30_39_15": {
  "key": "sprite_m_30_39_15",
  "version": 1,
  "sha256": "f617c18bdc48d7127ddcb1ca03f71840951792f61f05b880f27a8322cedfb333",
  "width": 576,
  "height": 1024,
  "bytes": 66789,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_30_39_16": {
  "key": "sprite_m_30_39_16",
  "version": 1,
  "sha256": "1cfd673da7d8b35f757ed8625db03cf8da1452baac2d5cee5affd95025963301",
  "width": 576,
  "height": 1024,
  "bytes": 83583,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_30_39_17": {
  "key": "sprite_m_30_39_17",
  "version": 1,
  "sha256": "475877604a941aa32d4d5d4a3c59512bc70c21104fe16e7ba73515c46a4a3755",
  "width": 576,
  "height": 1024,
  "bytes": 72064,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_30_39_18": {
  "key": "sprite_m_30_39_18",
  "version": 1,
  "sha256": "30d7d386dfeae689ae8d0fa9fcc801ec6b825de8ae5a67b69d8aaae8bb3588d6",
  "width": 576,
  "height": 1024,
  "bytes": 96115,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_30_39_19": {
  "key": "sprite_m_30_39_19",
  "version": 1,
  "sha256": "a3a1461c78f5c628d25cdf424565455c3b3b0f4083ce5d2e15c9f4916bc715e0",
  "width": 576,
  "height": 1024,
  "bytes": 87141,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_30_39_20": {
  "key": "sprite_m_30_39_20",
  "version": 1,
  "sha256": "e0f76b3efa00ce978da456bac582abddde3e5bc423879f64f9fb19914e04d4bc",
  "width": 576,
  "height": 1024,
  "bytes": 139154,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_30_39_21": {
  "key": "sprite_m_30_39_21",
  "version": 1,
  "sha256": "a29624ea35a9e4e654d9364110f77d1d6615164ca3f97012e0dd5fa925b31a2e",
  "width": 576,
  "height": 1024,
  "bytes": 156564,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_30_39_22": {
  "key": "sprite_m_30_39_22",
  "version": 1,
  "sha256": "4193739a1fa63beb4de1173b297704a831d55c554be267f2e848eb7387034841",
  "width": 576,
  "height": 1024,
  "bytes": 97086,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_30_39_23": {
  "key": "sprite_m_30_39_23",
  "version": 1,
  "sha256": "2a6a14c678ad5e211b80a22daf5ef3633633f659769ac9ae76c6df07637e42d0",
  "width": 576,
  "height": 1024,
  "bytes": 109203,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_30_39_24": {
  "key": "sprite_m_30_39_24",
  "version": 1,
  "sha256": "7b39d5b7aa0b436ee5e3b74911206f3a65b9632646c898de3ed02ca96a97695c",
  "width": 576,
  "height": 1024,
  "bytes": 109890,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_30_39_25": {
  "key": "sprite_m_30_39_25",
  "version": 1,
  "sha256": "c07125e55930f772bb760bd619b9b42c9b14962ddbe33af178876a89c2cf5366",
  "width": 576,
  "height": 1024,
  "bytes": 118335,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_30_39_26": {
  "key": "sprite_m_30_39_26",
  "version": 1,
  "sha256": "91361851aae9cedc82ea583e2bf9b49da7389290f22550181f28c9b8261ab531",
  "width": 576,
  "height": 1024,
  "bytes": 111690,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_30_39_27": {
  "key": "sprite_m_30_39_27",
  "version": 1,
  "sha256": "36f22923613f135901bb2ef892f031d4f1e0f8d0d9042f5180df1dfe1310899f",
  "width": 576,
  "height": 1024,
  "bytes": 117729,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_30_39_28": {
  "key": "sprite_m_30_39_28",
  "version": 1,
  "sha256": "faefb204440df24c6a06dbd323faef0b8fcbb6fb0a8b340033eb7d625e1c92fe",
  "width": 576,
  "height": 1024,
  "bytes": 188688,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_30_39_29": {
  "key": "sprite_m_30_39_29",
  "version": 1,
  "sha256": "9d0fd4916a06656694063af92e68f719b549c76c11fc3a033d14cf53cd07a05f",
  "width": 576,
  "height": 1024,
  "bytes": 103679,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_30_39_30": {
  "key": "sprite_m_30_39_30",
  "version": 1,
  "sha256": "09658d184c25eba16a5e15bb0fb6b5d1d9793ca8e343f86b22a18821938a3eb1",
  "width": 576,
  "height": 1024,
  "bytes": 141302,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_30_39_31": {
  "key": "sprite_m_30_39_31",
  "version": 1,
  "sha256": "54393f1c6006d6481af18b1945893c04b0a060dae928cd9f6f09940eb21d8cf9",
  "width": 576,
  "height": 1024,
  "bytes": 110211,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_30_39_32": {
  "key": "sprite_m_30_39_32",
  "version": 1,
  "sha256": "90fac965ec1f1e573dc74b14cb5913ac9ca757ccf5ada5e7a7d30543336bb619",
  "width": 576,
  "height": 1024,
  "bytes": 112458,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_30_39_33": {
  "key": "sprite_m_30_39_33",
  "version": 1,
  "sha256": "f21e71aa874dbc8e2bfd4061023ffadd24bad44af9613f6d61d3d8e402a849fc",
  "width": 576,
  "height": 1024,
  "bytes": 112018,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_30_39_34": {
  "key": "sprite_m_30_39_34",
  "version": 1,
  "sha256": "066d14ed2b91bbafe1d1d3371b1b761ea3afa6f9e9781f393299bacc1f063619",
  "width": 576,
  "height": 1024,
  "bytes": 191724,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_30_39_35": {
  "key": "sprite_m_30_39_35",
  "version": 1,
  "sha256": "e14bbe1f1a4f126534146a9f638db1cf0c46605d681964f21af9db9aef2ac3c6",
  "width": 576,
  "height": 1024,
  "bytes": 96969,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_30_39_36": {
  "key": "sprite_m_30_39_36",
  "version": 1,
  "sha256": "dd5e6b1ae77b5aa334bdd117f393f29be9c8fa358401b34b59aa07c54e49a478",
  "width": 576,
  "height": 1024,
  "bytes": 131519,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_40_49_01": {
  "key": "sprite_m_40_49_01",
  "version": 1,
  "sha256": "4d1ab46c434aa8aa889d328985534f07de7c6ecdfdd7d696def43f0be21b94b5",
  "width": 576,
  "height": 1024,
  "bytes": 90132,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_40_49_02": {
  "key": "sprite_m_40_49_02",
  "version": 1,
  "sha256": "c5e4b19579cf045b1abae1a0275abc58b5fd581a4e0bba57cd57bc8a5b9f1bac",
  "width": 576,
  "height": 1024,
  "bytes": 140128,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_40_49_03": {
  "key": "sprite_m_40_49_03",
  "version": 1,
  "sha256": "9566943e47d109c87f3547fc32076aebaa5b104ae6e190cdfab7c0749f6571a7",
  "width": 576,
  "height": 1024,
  "bytes": 112886,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_40_49_04": {
  "key": "sprite_m_40_49_04",
  "version": 1,
  "sha256": "a851908e7b1b81fedd90d2742f24425d8d1405620c9de4cf2a1f46be4aa169ed",
  "width": 576,
  "height": 1024,
  "bytes": 90493,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_40_49_05": {
  "key": "sprite_m_40_49_05",
  "version": 1,
  "sha256": "d61876b0801279be04b3c89869b98cb65b2103ac81779f9d47b0144adadf46ac",
  "width": 576,
  "height": 1024,
  "bytes": 145914,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_40_49_06": {
  "key": "sprite_m_40_49_06",
  "version": 1,
  "sha256": "c4195a39c71bf74928b06b6b67c1e9f9b764a7bf00743ef9abeeb5c0708aafdc",
  "width": 576,
  "height": 1024,
  "bytes": 91527,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_40_49_07": {
  "key": "sprite_m_40_49_07",
  "version": 1,
  "sha256": "d54843c227bb60bfc03f88f7d8a54d7f7c53aaa09f374439b2ccc48144bcfd25",
  "width": 576,
  "height": 1024,
  "bytes": 78692,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_40_49_08": {
  "key": "sprite_m_40_49_08",
  "version": 1,
  "sha256": "c082915cc3571920985f016c8944e978bcdccdc74754369529fdd94b152d2293",
  "width": 576,
  "height": 1024,
  "bytes": 137699,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_40_49_09": {
  "key": "sprite_m_40_49_09",
  "version": 1,
  "sha256": "d82204d717edf5b2a1a869985800e6d3a255125e2c6059929d3007521c255dfd",
  "width": 576,
  "height": 1024,
  "bytes": 108494,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_40_49_10": {
  "key": "sprite_m_40_49_10",
  "version": 1,
  "sha256": "02f089a9353b4b68c215a62ffe0c97cad310697bf015459bf3ca1335fb4e04ff",
  "width": 576,
  "height": 1024,
  "bytes": 100189,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_40_49_11": {
  "key": "sprite_m_40_49_11",
  "version": 1,
  "sha256": "61b49bd4ed181f3445624322c6e1dcab59c88c1c86b5be2dabf7aa691aeedac8",
  "width": 576,
  "height": 1024,
  "bytes": 100589,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_40_49_12": {
  "key": "sprite_m_40_49_12",
  "version": 1,
  "sha256": "8f015035b36ab066859be055e59b9576ecbf759036a729e4f3d34aa0ecb9769d",
  "width": 576,
  "height": 1024,
  "bytes": 63479,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_40_49_13": {
  "key": "sprite_m_40_49_13",
  "version": 1,
  "sha256": "446489c449b94fe47ee390b05ca5cc230a2501f869cab35ebcdb527a22810182",
  "width": 576,
  "height": 1024,
  "bytes": 106596,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_40_49_14": {
  "key": "sprite_m_40_49_14",
  "version": 1,
  "sha256": "e4a246843b444654c5dedd89791cf94a4468563fb1de5437d3dc45695294afd7",
  "width": 576,
  "height": 1024,
  "bytes": 126923,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_40_49_15": {
  "key": "sprite_m_40_49_15",
  "version": 1,
  "sha256": "146397db23dee7ad11ca9de79c38e88c5978fe979a2785ece2a98184f9f25633",
  "width": 576,
  "height": 1024,
  "bytes": 126084,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_40_49_16": {
  "key": "sprite_m_40_49_16",
  "version": 1,
  "sha256": "c8096561dfd825c0c175b08442e58a6297765d96b218c7f732c7135bfee1b719",
  "width": 576,
  "height": 1024,
  "bytes": 89347,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_40_49_17": {
  "key": "sprite_m_40_49_17",
  "version": 1,
  "sha256": "87b5a4ddfb05aa6f4ee448b58a01339cfd12da872798c84ae2ae6309b9578e09",
  "width": 576,
  "height": 1024,
  "bytes": 74304,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_40_49_18": {
  "key": "sprite_m_40_49_18",
  "version": 1,
  "sha256": "7207d98d4e7ecd51706adae8cf2135052ec720198edfd3ef9e485e62034ba41c",
  "width": 576,
  "height": 1024,
  "bytes": 129221,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_40_49_19": {
  "key": "sprite_m_40_49_19",
  "version": 1,
  "sha256": "c126ad236f0bf0bcb76bfdc3acf75a1d5916fbd33e918412c087279ada434642",
  "width": 576,
  "height": 1024,
  "bytes": 121763,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_40_49_20": {
  "key": "sprite_m_40_49_20",
  "version": 1,
  "sha256": "634a36867907842970acebc15a7aa6c274c6323901dda97051dc3915a8d35654",
  "width": 576,
  "height": 1024,
  "bytes": 74165,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_40_49_21": {
  "key": "sprite_m_40_49_21",
  "version": 1,
  "sha256": "64aca27f0933a6fc3e432206859fbc50bb6b9cd6bae05740897aac2d857afa9f",
  "width": 576,
  "height": 1024,
  "bytes": 85312,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_40_49_22": {
  "key": "sprite_m_40_49_22",
  "version": 1,
  "sha256": "a9ff99dac3d0166ae17c79f0b5a89512e13c3906c255bacb37c92ccb85538247",
  "width": 576,
  "height": 1024,
  "bytes": 90406,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_40_49_23": {
  "key": "sprite_m_40_49_23",
  "version": 1,
  "sha256": "42399b072f46e6027d9354f43799d19c1d95e4921a3abaf0c88d5101215db278",
  "width": 576,
  "height": 1024,
  "bytes": 138545,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_40_49_24": {
  "key": "sprite_m_40_49_24",
  "version": 1,
  "sha256": "b861904a85bfba6c95518c6962892c8e576b4b5e6c36c1bed0394d371361c9de",
  "width": 576,
  "height": 1024,
  "bytes": 96663,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_40_49_25": {
  "key": "sprite_m_40_49_25",
  "version": 1,
  "sha256": "d9d22bcadf94a5dc0992630ce5b8a9faa20f42d2a9b807284621ff22300abfc9",
  "width": 576,
  "height": 1024,
  "bytes": 127180,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_40_49_26": {
  "key": "sprite_m_40_49_26",
  "version": 1,
  "sha256": "ffef8f0c3c4455bb93b568ac7c1e8f7ee2666024be7797df60b9ab5d777533fd",
  "width": 576,
  "height": 1024,
  "bytes": 142551,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_40_49_27": {
  "key": "sprite_m_40_49_27",
  "version": 1,
  "sha256": "2a0b78529f5648fb5130f3ec18c0a84aeed24222cb754726bd7195d8ffae052f",
  "width": 576,
  "height": 1024,
  "bytes": 122419,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_40_49_28": {
  "key": "sprite_m_40_49_28",
  "version": 1,
  "sha256": "90148965da8c1645b4f36ba17a5f64ec0a29bffbb8db3d126ee9839c80bcbd8e",
  "width": 576,
  "height": 1024,
  "bytes": 147662,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_40_49_29": {
  "key": "sprite_m_40_49_29",
  "version": 1,
  "sha256": "fe0552b74da2b69e5b13c42eddf7c2a2c72e672d2954a38962ef4f33a30a4d1a",
  "width": 576,
  "height": 1024,
  "bytes": 113261,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_40_49_30": {
  "key": "sprite_m_40_49_30",
  "version": 1,
  "sha256": "f54c56d6456063730fe8a9601fb7213a9041569711ecbf66064e8e86e31e82a7",
  "width": 576,
  "height": 1024,
  "bytes": 162886,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_40_49_31": {
  "key": "sprite_m_40_49_31",
  "version": 1,
  "sha256": "cdfe1b50c0bb4529f45bcc8081f974840d680de7d9bba1f6be456fae9a5d6fa6",
  "width": 576,
  "height": 1024,
  "bytes": 124482,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_40_49_32": {
  "key": "sprite_m_40_49_32",
  "version": 1,
  "sha256": "07888892b7694a0fef399a535a6545e5cdf7e817cbd52f9e4f4fb0ad0b97e63a",
  "width": 576,
  "height": 1024,
  "bytes": 125473,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_40_49_33": {
  "key": "sprite_m_40_49_33",
  "version": 1,
  "sha256": "d6ee11bc13a168a0b9470fe0bd0eaec187953bd3348a0a8985bbb0da7ed03669",
  "width": 576,
  "height": 1024,
  "bytes": 122264,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_40_49_34": {
  "key": "sprite_m_40_49_34",
  "version": 1,
  "sha256": "939caa592322c44c9a86c79dd3435df885e670e6b4b0308421608612d780c75b",
  "width": 576,
  "height": 1024,
  "bytes": 145946,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_40_49_35": {
  "key": "sprite_m_40_49_35",
  "version": 1,
  "sha256": "d1a452bbcc47fe5a27c8ab5299e197c2be2aafffef7fbacc2d469030677ec7e7",
  "width": 576,
  "height": 1024,
  "bytes": 131639,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_40_49_36": {
  "key": "sprite_m_40_49_36",
  "version": 1,
  "sha256": "3d7bdcf39fb1d397a2a314fb9f97288bd4cf8739b6f3bdcf6d8648c9c0335e7e",
  "width": 576,
  "height": 1024,
  "bytes": 154985,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_50_59_01": {
  "key": "sprite_m_50_59_01",
  "version": 1,
  "sha256": "fc1622727607cd3dde4f0e65cc564b2dc0e1e7ac2cb0e0492dad7d0722736094",
  "width": 576,
  "height": 1024,
  "bytes": 89655,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_50_59_02": {
  "key": "sprite_m_50_59_02",
  "version": 1,
  "sha256": "c191079ee61f6122ba62b72a3cc0433c6eb13f39204e243b386b64a2c8d3e611",
  "width": 576,
  "height": 1024,
  "bytes": 132936,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_50_59_03": {
  "key": "sprite_m_50_59_03",
  "version": 1,
  "sha256": "95edec2d5bccaa8c00482605346c0dde4c7f5f292626db3e282e03d84cd36493",
  "width": 576,
  "height": 1024,
  "bytes": 108259,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_50_59_04": {
  "key": "sprite_m_50_59_04",
  "version": 1,
  "sha256": "d81ce0d8929c5441eebc504988ebacf00d97ddea368ca538c6bf52217e1a1b31",
  "width": 576,
  "height": 1024,
  "bytes": 106387,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_50_59_05": {
  "key": "sprite_m_50_59_05",
  "version": 1,
  "sha256": "d4baf989c67072d13a5760c49c69ff37a1bba64b5b6ce950a10d3a96fb94c719",
  "width": 576,
  "height": 1024,
  "bytes": 150274,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_50_59_06": {
  "key": "sprite_m_50_59_06",
  "version": 1,
  "sha256": "b6b84bd1051a550753b1d1fe06b78062c84ceeb6256795e4a2d0eaba9b07097e",
  "width": 576,
  "height": 1024,
  "bytes": 87565,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_50_59_07": {
  "key": "sprite_m_50_59_07",
  "version": 1,
  "sha256": "2dc258ce66565c06662f448655b1db92cb056ead8f87bcafb00a79bc647c51cf",
  "width": 576,
  "height": 1024,
  "bytes": 81425,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_50_59_08": {
  "key": "sprite_m_50_59_08",
  "version": 1,
  "sha256": "5743dec2cc12482a6f261a8308e67d764960dd1311c5dcc8ba4bd134c436fbff",
  "width": 576,
  "height": 1024,
  "bytes": 168193,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_50_59_09": {
  "key": "sprite_m_50_59_09",
  "version": 1,
  "sha256": "35623d35ebbfa7f565ac0014f5adfedf10bc124e2e69a613dc3c6651dd9a8716",
  "width": 576,
  "height": 1024,
  "bytes": 117658,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_50_59_10": {
  "key": "sprite_m_50_59_10",
  "version": 1,
  "sha256": "e4dc4e02f677b9163aa0b7e3d9fce0aa032ce1048d336a97ae6a65d284bec6cd",
  "width": 576,
  "height": 1024,
  "bytes": 122154,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_50_59_11": {
  "key": "sprite_m_50_59_11",
  "version": 1,
  "sha256": "c58835669c2bb11d63c3444c32421d1347bce248c5a3bb510bc0c10d8f5098df",
  "width": 576,
  "height": 1024,
  "bytes": 116608,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_50_59_12": {
  "key": "sprite_m_50_59_12",
  "version": 1,
  "sha256": "75d9aa5939f77be0dd8b811cea13f94bb105ea9cb5e4e925d6b7602a967f6629",
  "width": 576,
  "height": 1024,
  "bytes": 98082,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_50_59_13": {
  "key": "sprite_m_50_59_13",
  "version": 1,
  "sha256": "ab598bf9b3c2a82172686329946e71769a46a516c9bf0e3d042f4e7184ad2249",
  "width": 576,
  "height": 1024,
  "bytes": 117025,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_50_59_14": {
  "key": "sprite_m_50_59_14",
  "version": 1,
  "sha256": "1caf14bcb1fd4ae206ce9d322d04f26f35c6b4cfff85c2c5ac156deb85ca0f18",
  "width": 576,
  "height": 1024,
  "bytes": 153714,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_50_59_15": {
  "key": "sprite_m_50_59_15",
  "version": 1,
  "sha256": "34d36280375c7e61f1713082fd3de3992db0025b6b5efea0b01fb87e5f450ed2",
  "width": 576,
  "height": 1024,
  "bytes": 140541,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_50_59_16": {
  "key": "sprite_m_50_59_16",
  "version": 1,
  "sha256": "11fc674dfc1690e008890bf9888253731c326b32796da29a395b5bc7db0cdee2",
  "width": 576,
  "height": 1024,
  "bytes": 108032,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_50_59_17": {
  "key": "sprite_m_50_59_17",
  "version": 1,
  "sha256": "1dca75d4462d963c43a58014b8191a1ed808b16e604b2c065e8acc9260393ac4",
  "width": 576,
  "height": 1024,
  "bytes": 100483,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_50_59_18": {
  "key": "sprite_m_50_59_18",
  "version": 1,
  "sha256": "376be7a783b7c085232d404feb7f32cee98c86d79e43b1c80352a4769ee954e7",
  "width": 576,
  "height": 1024,
  "bytes": 144769,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_50_59_19": {
  "key": "sprite_m_50_59_19",
  "version": 1,
  "sha256": "541a82c1962a1228a934b8e675ea679e9e6599286c624261056638c93bdc232b",
  "width": 576,
  "height": 1024,
  "bytes": 119559,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_50_59_20": {
  "key": "sprite_m_50_59_20",
  "version": 1,
  "sha256": "2b63f683e6adc19b3dd1d22614ebcf4c8fcb7d0a0e2df70190cb9781244ec2dd",
  "width": 576,
  "height": 1024,
  "bytes": 78242,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_50_59_21": {
  "key": "sprite_m_50_59_21",
  "version": 1,
  "sha256": "c2d999dc97d4d2b1c3da81edfaea68bdc9c2cbfedb2d9bfa0236abb2106cd345",
  "width": 576,
  "height": 1024,
  "bytes": 87444,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_50_59_22": {
  "key": "sprite_m_50_59_22",
  "version": 1,
  "sha256": "900162b9023f4b3cf8b9203e8044a9142ffd3858e2c0a4ed4da623d56bcba674",
  "width": 576,
  "height": 1024,
  "bytes": 104503,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_50_59_23": {
  "key": "sprite_m_50_59_23",
  "version": 1,
  "sha256": "1f0e67b992d7b604e53670ee4b5c753c40532d2afc056447066137a7d5e59e3f",
  "width": 576,
  "height": 1024,
  "bytes": 141536,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_50_59_24": {
  "key": "sprite_m_50_59_24",
  "version": 1,
  "sha256": "1396b942216ffa6546af7e30f6401d5c067b62e4a75d769b45c5c78ec3ea0eef",
  "width": 576,
  "height": 1024,
  "bytes": 119237,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_50_59_25": {
  "key": "sprite_m_50_59_25",
  "version": 1,
  "sha256": "4f6164b56837b0c79767cf9c4faf784b2c75cfe8760fd59660103ee8e9ed67e2",
  "width": 576,
  "height": 1024,
  "bytes": 136989,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_50_59_26": {
  "key": "sprite_m_50_59_26",
  "version": 1,
  "sha256": "3f110a72d335753891ca078dd7d2eb4ab2a876190af808ca60023c970824084d",
  "width": 576,
  "height": 1024,
  "bytes": 144239,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_50_59_27": {
  "key": "sprite_m_50_59_27",
  "version": 1,
  "sha256": "65ee2afe17499d7e6ff68c98fb2c88f0de8fb47cfce55cba4c916c4db847129c",
  "width": 576,
  "height": 1024,
  "bytes": 118773,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_50_59_28": {
  "key": "sprite_m_50_59_28",
  "version": 1,
  "sha256": "0075e88022abebe3404077f6c5e71446f4e61270e6fb1e9d5a601a95a3b3e6cf",
  "width": 576,
  "height": 1024,
  "bytes": 122733,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_50_59_29": {
  "key": "sprite_m_50_59_29",
  "version": 1,
  "sha256": "0251dbbeb52445ce2f5dc98e4fc681730c706cc5f8f09b1f98462f5ac2ceeeaf",
  "width": 576,
  "height": 1024,
  "bytes": 129601,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_50_59_30": {
  "key": "sprite_m_50_59_30",
  "version": 1,
  "sha256": "8d733a79b7c0f02d47072c9404ab10b8241b0293f2940c078d49f10841ec671a",
  "width": 576,
  "height": 1024,
  "bytes": 157583,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_50_59_31": {
  "key": "sprite_m_50_59_31",
  "version": 1,
  "sha256": "45a3b2545490583bcab0617796ea9af234a80906dc155a12f133c0a62763293d",
  "width": 576,
  "height": 1024,
  "bytes": 124951,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_50_59_32": {
  "key": "sprite_m_50_59_32",
  "version": 1,
  "sha256": "c4b9b39ad4ed35cb4ed054e52f0f364d5dc6e23854b2ee91a9b5d2b1e4d1cb21",
  "width": 576,
  "height": 1024,
  "bytes": 139481,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_50_59_33": {
  "key": "sprite_m_50_59_33",
  "version": 1,
  "sha256": "dbaf487b563f2e5b838f654eadb22188ab17c4a39d76354f4a409f0f07f2d471",
  "width": 576,
  "height": 1024,
  "bytes": 130400,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_50_59_34": {
  "key": "sprite_m_50_59_34",
  "version": 1,
  "sha256": "e9fb64f282bc176930443375c11024743cd04509af89f1cbe522dad6116f9fde",
  "width": 576,
  "height": 1024,
  "bytes": 164206,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_50_59_35": {
  "key": "sprite_m_50_59_35",
  "version": 1,
  "sha256": "9b2c9d671de75b2d98a8ea831198aa0bee30bbdaa4af9aa2ab058d37353b0f9f",
  "width": 576,
  "height": 1024,
  "bytes": 139495,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_50_59_36": {
  "key": "sprite_m_50_59_36",
  "version": 1,
  "sha256": "b71684fa438729fcb9ccad940e15886310c84d6be3b5075dafe19cd63b4a22fb",
  "width": 576,
  "height": 1024,
  "bytes": 163751,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_60plus_01": {
  "key": "sprite_m_60plus_01",
  "version": 1,
  "sha256": "76df35722757a06b7f78f18ff9af1132f0304c2378bbd649812df06fa5fe410e",
  "width": 576,
  "height": 1024,
  "bytes": 92393,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_60plus_02": {
  "key": "sprite_m_60plus_02",
  "version": 1,
  "sha256": "7444418ef5101ba22050c594caf276f594301d671b54d9d9e7a041c935393b2f",
  "width": 576,
  "height": 1024,
  "bytes": 138521,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_60plus_03": {
  "key": "sprite_m_60plus_03",
  "version": 1,
  "sha256": "fae08daea7c8a980013d38ec5b5276cc3db89e2e16ec9cc017071d24d70a005a",
  "width": 576,
  "height": 1024,
  "bytes": 91804,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_60plus_04": {
  "key": "sprite_m_60plus_04",
  "version": 1,
  "sha256": "028431afc12c4b42a209106fc89cff68664483ba87b0b1c50d88e1a6a1d58728",
  "width": 576,
  "height": 1024,
  "bytes": 101203,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_60plus_05": {
  "key": "sprite_m_60plus_05",
  "version": 1,
  "sha256": "7c42d213e72b874393a5d81826322af7d7bfbc023758072fd1399ba7eba78b54",
  "width": 576,
  "height": 1024,
  "bytes": 157029,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_60plus_06": {
  "key": "sprite_m_60plus_06",
  "version": 1,
  "sha256": "614ec3ff07ce4fa2e965287590171f07690fb684d1b540919ec611e11c86c335",
  "width": 576,
  "height": 1024,
  "bytes": 77577,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_60plus_07": {
  "key": "sprite_m_60plus_07",
  "version": 1,
  "sha256": "a358fe865bab6bff31fa0b67773eba847692fcac15cd20f8c742d5eb6e909edf",
  "width": 576,
  "height": 1024,
  "bytes": 90122,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_60plus_08": {
  "key": "sprite_m_60plus_08",
  "version": 1,
  "sha256": "46d91ae73f3ea68e3915488a654d6f2a9dd626c07f0efb3d786f62cee0133651",
  "width": 576,
  "height": 1024,
  "bytes": 163516,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_60plus_09": {
  "key": "sprite_m_60plus_09",
  "version": 1,
  "sha256": "a6d08120905a71c2a113e7770a150211ae62b40706f3a1ef543c8441244bb5a7",
  "width": 576,
  "height": 1024,
  "bytes": 127482,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_60plus_10": {
  "key": "sprite_m_60plus_10",
  "version": 1,
  "sha256": "d7b2dfa61af8d659b3bfde39ace6efc30951e72e88cde03c2361aa74082a1237",
  "width": 576,
  "height": 1024,
  "bytes": 150954,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_60plus_11": {
  "key": "sprite_m_60plus_11",
  "version": 1,
  "sha256": "7469536f52552faf1833377710732f36e5069b1544a186154275280acd1870b7",
  "width": 576,
  "height": 1024,
  "bytes": 134572,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_60plus_12": {
  "key": "sprite_m_60plus_12",
  "version": 1,
  "sha256": "870c57d25425242451dafdab76424a94489d94daefde7fa538edbd71167814d3",
  "width": 576,
  "height": 1024,
  "bytes": 87112,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_60plus_13": {
  "key": "sprite_m_60plus_13",
  "version": 1,
  "sha256": "f587ee7b755d0c7488cafae1646e7e466a6fb9329ca2a91fe3160d2d8f56b48a",
  "width": 576,
  "height": 1024,
  "bytes": 147691,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_60plus_14": {
  "key": "sprite_m_60plus_14",
  "version": 1,
  "sha256": "ce743ae6663acd9f43ffd7786b5d00cb8108c1bc540bbb7df6a0e4cf121bd408",
  "width": 576,
  "height": 1024,
  "bytes": 169214,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_60plus_15": {
  "key": "sprite_m_60plus_15",
  "version": 1,
  "sha256": "db0b6d7f2739fb751672fb177edd3621d7ddc5800ecf97de200f1d20498c5220",
  "width": 576,
  "height": 1024,
  "bytes": 146419,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_60plus_16": {
  "key": "sprite_m_60plus_16",
  "version": 1,
  "sha256": "c42b70a1172df064371bd29d99d212f5865d775f2af1833acec535adf5601699",
  "width": 576,
  "height": 1024,
  "bytes": 136854,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_60plus_17": {
  "key": "sprite_m_60plus_17",
  "version": 1,
  "sha256": "4ecd3539ca17db3cc365263e1fc0d09186b25aa27939916985f5316fec4517ae",
  "width": 576,
  "height": 1024,
  "bytes": 108008,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_60plus_18": {
  "key": "sprite_m_60plus_18",
  "version": 1,
  "sha256": "a59d441ccf0d17fcf0fe072c456e1f25f2488302fbb973dddd361e2e7f396ed9",
  "width": 576,
  "height": 1024,
  "bytes": 162312,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_60plus_19": {
  "key": "sprite_m_60plus_19",
  "version": 1,
  "sha256": "22ab0adc24f9fe5bc9bd3cd1adacdc3c4c956c4f63b97a0d1105f988f54553f1",
  "width": 576,
  "height": 1024,
  "bytes": 120699,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_60plus_20": {
  "key": "sprite_m_60plus_20",
  "version": 1,
  "sha256": "0143ac9ec08e5512292d22b0bfb5b5144650197433bc4680af2051fd3273e82a",
  "width": 576,
  "height": 1024,
  "bytes": 83939,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_60plus_21": {
  "key": "sprite_m_60plus_21",
  "version": 1,
  "sha256": "dd9a64c11e8d827631d68f943a851de58ba1da57835ac1512d23bcb98aed9fab",
  "width": 576,
  "height": 1024,
  "bytes": 91205,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_60plus_22": {
  "key": "sprite_m_60plus_22",
  "version": 1,
  "sha256": "58fce971ceaaf3d575b2d210716a4a53b8f2aecc9979dd0dd75e61c4603be7a2",
  "width": 576,
  "height": 1024,
  "bytes": 89884,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_60plus_23": {
  "key": "sprite_m_60plus_23",
  "version": 1,
  "sha256": "90c5f1fa0e5f60cf7de58e779c20fb48ac22334c95f4aa470cc8ebdf81655875",
  "width": 576,
  "height": 1024,
  "bytes": 175704,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_60plus_24": {
  "key": "sprite_m_60plus_24",
  "version": 1,
  "sha256": "6602487af1c0c4b2d80a17a46ec2f3a86969bac23fa65ebc8961dd5c10681702",
  "width": 576,
  "height": 1024,
  "bytes": 123060,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_60plus_25": {
  "key": "sprite_m_60plus_25",
  "version": 1,
  "sha256": "cba8b9cfacc211cd8271c2cb256419e6028d114ed92219dc928aa7725f61097b",
  "width": 576,
  "height": 1024,
  "bytes": 133441,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_60plus_26": {
  "key": "sprite_m_60plus_26",
  "version": 1,
  "sha256": "83ccd94f66db6ce05f3df6029ba2ff2c2e0d450cecd1431121aeb9aa040e5920",
  "width": 576,
  "height": 1024,
  "bytes": 151053,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_60plus_27": {
  "key": "sprite_m_60plus_27",
  "version": 1,
  "sha256": "b1245f475c545476988d19ac328b102ee530e3ccd418ad867caba70122a3bf9f",
  "width": 576,
  "height": 1024,
  "bytes": 116747,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_60plus_28": {
  "key": "sprite_m_60plus_28",
  "version": 1,
  "sha256": "65c080bf4aa425627dfbc32430c954fc225b492612bbeca5e77b7d2f01544fc7",
  "width": 576,
  "height": 1024,
  "bytes": 123026,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_60plus_29": {
  "key": "sprite_m_60plus_29",
  "version": 1,
  "sha256": "2640fd426e4b8d100ac0b438ec1cea6262bba4025722a8339b46b1330ffbc0f4",
  "width": 576,
  "height": 1024,
  "bytes": 134356,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_60plus_30": {
  "key": "sprite_m_60plus_30",
  "version": 1,
  "sha256": "fb9ac40c54dd32cfd26104f22176c7e43379b26e4016cda96657ee630230d713",
  "width": 576,
  "height": 1024,
  "bytes": 173991,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_60plus_31": {
  "key": "sprite_m_60plus_31",
  "version": 1,
  "sha256": "5a07f1cd80d2059da695ff5ce5bdfe7bc2ddcdc3772fdae217f1ea38846ae847",
  "width": 576,
  "height": 1024,
  "bytes": 124894,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_60plus_32": {
  "key": "sprite_m_60plus_32",
  "version": 1,
  "sha256": "19d2b2432994b57942446636f6686a217e9126c15aab7e46bdaec96815bffaa0",
  "width": 576,
  "height": 1024,
  "bytes": 150608,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_60plus_33": {
  "key": "sprite_m_60plus_33",
  "version": 1,
  "sha256": "0d40c1f010fd447cc842927ff8900e1a5f8a9ae340b6ad341885e5b179318ef9",
  "width": 576,
  "height": 1024,
  "bytes": 146348,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_60plus_34": {
  "key": "sprite_m_60plus_34",
  "version": 1,
  "sha256": "0a0a47c48c470cc23bc52379df5a705ac804f58a754db259bfd96985914ae155",
  "width": 576,
  "height": 1024,
  "bytes": 164849,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_60plus_35": {
  "key": "sprite_m_60plus_35",
  "version": 1,
  "sha256": "3b636b6692402500ec263cd3f3e88e55c1df57b961f08e5c46ef1a4b838d682e",
  "width": 576,
  "height": 1024,
  "bytes": 149190,
  "mime": "image/png",
  "source": "muse"
 },
 "sprite_m_60plus_36": {
  "key": "sprite_m_60plus_36",
  "version": 1,
  "sha256": "e21bd1f856aff3c78cce17068c8607991b16666fd0875468a19ea8fb5a8b51e2",
  "width": 576,
  "height": 1024,
  "bytes": 175632,
  "mime": "image/png",
  "source": "muse"
 }
};
