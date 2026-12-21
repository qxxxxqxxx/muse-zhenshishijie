/**
 * Wave 24 小区地图片区×档次清单（compound-assets/manifest.json 同步，21 条）。
 * 键 compound2_<district>_<档次>：市中心/滨江/老城/大学城 luxury|modern|old，
 * 安平 modern|county|old，临江镇 modern|township|old，柳溪 modern|village|old。
 * importMapAsset 通道复用（合并清单校验）；缺图回退 place2_map_compound_<tier>。
 */
import type { MapAssetManifestEntry } from "./mapAssetManifest.ts";

export const COMPOUND_MANIFEST: Record<string, MapAssetManifestEntry> = {
  "compound2_anping_county": {"key": "compound2_anping_county", "version": 1, "sha256": "f19986fe00219a9de118fd2c787fa9011c75febb8eeafd0d3b07ea4a4432d079", "width": 1024, "height": 1024, "bytes": 282752, "mime": "image/webp", "source": "muse"},
  "compound2_anping_modern": {"key": "compound2_anping_modern", "version": 1, "sha256": "427b8b8c3ffda2d1bee2340b2994dd31b2c4d082d6f043f9b6789bdad88bff5d", "width": 1024, "height": 1024, "bytes": 260616, "mime": "image/webp", "source": "muse"},
  "compound2_anping_old": {"key": "compound2_anping_old", "version": 1, "sha256": "2d61f097d3c4f252114e63930ec4526d8fcfb3838a318af7f5353b5f796025a0", "width": 1024, "height": 1024, "bytes": 331960, "mime": "image/webp", "source": "muse"},
  "compound2_binjiang_luxury": {"key": "compound2_binjiang_luxury", "version": 1, "sha256": "ef8e94fce6954a9d38c6799516f260efae76495b1df85676dd04e940068f7182", "width": 1024, "height": 1024, "bytes": 283310, "mime": "image/webp", "source": "muse"},
  "compound2_binjiang_modern": {"key": "compound2_binjiang_modern", "version": 1, "sha256": "96117b963bd922389aca0a6d845e3a5a22de39f352ca4dd494eb67cc801b8cfb", "width": 1024, "height": 1024, "bytes": 282594, "mime": "image/webp", "source": "muse"},
  "compound2_binjiang_old": {"key": "compound2_binjiang_old", "version": 1, "sha256": "4cf21c1defccd81458695ed8d0dc18eed4540754db51a3257ef45d492e06f4e2", "width": 1024, "height": 1024, "bytes": 317596, "mime": "image/webp", "source": "muse"},
  "compound2_downtown_luxury": {"key": "compound2_downtown_luxury", "version": 1, "sha256": "15ecb0b4c7a117a3244d0576327d6c622fe890a6a5a463405cca57f57ae856a7", "width": 1024, "height": 1024, "bytes": 292684, "mime": "image/webp", "source": "muse"},
  "compound2_downtown_modern": {"key": "compound2_downtown_modern", "version": 1, "sha256": "6e743091cbcd5347ecadba7fb509b86ac48de162af58cbea673995d2017f5b21", "width": 1024, "height": 1024, "bytes": 287048, "mime": "image/webp", "source": "muse"},
  "compound2_downtown_old": {"key": "compound2_downtown_old", "version": 1, "sha256": "ac5a5d6b28c9d0ad91d90bba5181f3a0bbb9e5cf8b84c6770cd243b0134d4723", "width": 1024, "height": 1024, "bytes": 323124, "mime": "image/webp", "source": "muse"},
  "compound2_linjiangtown_modern": {"key": "compound2_linjiangtown_modern", "version": 1, "sha256": "74364e8afa973d3f0623767664345be2280f5ff94d9ea48dbe31988eeda964ff", "width": 1024, "height": 1024, "bytes": 279186, "mime": "image/webp", "source": "muse"},
  "compound2_linjiangtown_old": {"key": "compound2_linjiangtown_old", "version": 1, "sha256": "c1de0188ee55cbdf5322d174caaf9086fd259590887bfc0c2b0cab9c58e4fb92", "width": 1024, "height": 1024, "bytes": 289624, "mime": "image/webp", "source": "muse"},
  "compound2_linjiangtown_township": {"key": "compound2_linjiangtown_township", "version": 1, "sha256": "a0e9658af98a0ac97f5efaab1d7bb06fc32ed4128817349f1a33330465df04a6", "width": 1024, "height": 1024, "bytes": 306092, "mime": "image/webp", "source": "muse"},
  "compound2_liuxi_modern": {"key": "compound2_liuxi_modern", "version": 1, "sha256": "e34d9e3a647985d33e1770eda568b8c5509f6d14e06dedbb2900a9e7647aa27c", "width": 1024, "height": 1024, "bytes": 315588, "mime": "image/webp", "source": "muse"},
  "compound2_liuxi_old": {"key": "compound2_liuxi_old", "version": 1, "sha256": "56307f2fea4481b81e5f7b4e87c0cf2517ad18aa2fd98366cbc5a419a0a95b16", "width": 1024, "height": 1024, "bytes": 345878, "mime": "image/webp", "source": "muse"},
  "compound2_liuxi_village": {"key": "compound2_liuxi_village", "version": 1, "sha256": "2b31a262cbe858ce6be1991a5bd29a5af76edefeba88aac347fa17b5b6db091c", "width": 1024, "height": 1024, "bytes": 326708, "mime": "image/webp", "source": "muse"},
  "compound2_oldtown_luxury": {"key": "compound2_oldtown_luxury", "version": 1, "sha256": "ed1f710a12f50fc26a45c11d3e75b6beed2dd6bb32a3098292acee79eaf3235a", "width": 1024, "height": 1024, "bytes": 300868, "mime": "image/webp", "source": "muse"},
  "compound2_oldtown_modern": {"key": "compound2_oldtown_modern", "version": 1, "sha256": "141eac6e4b6608863d2f29e4e10a0dd40d180b488a9284e1855840151f5e276b", "width": 1024, "height": 1024, "bytes": 292090, "mime": "image/webp", "source": "muse"},
  "compound2_oldtown_old": {"key": "compound2_oldtown_old", "version": 1, "sha256": "28188738a03dbff3a07a5ea80105d64f5a22082d711060b06cfbebb5ef4deb7b", "width": 1024, "height": 1024, "bytes": 299704, "mime": "image/webp", "source": "muse"},
  "compound2_university_luxury": {"key": "compound2_university_luxury", "version": 1, "sha256": "e39a014a4876ccf5dafab2e9b1fa0019fc61768cde4785b8f07630d0ce157d89", "width": 1024, "height": 1024, "bytes": 275568, "mime": "image/webp", "source": "muse"},
  "compound2_university_modern": {"key": "compound2_university_modern", "version": 1, "sha256": "f3c27410701094597aea8a115969ddbc2190a3b8373bc0d9b51f671cf0993901", "width": 1024, "height": 1024, "bytes": 267544, "mime": "image/webp", "source": "muse"},
  "compound2_university_old": {"key": "compound2_university_old", "version": 1, "sha256": "8e33efa5ddb4e6fbf57d3507c5259361424bbefe48cbf14830bbf1ba0041ed97", "width": 1024, "height": 1024, "bytes": 304480, "mime": "image/webp", "source": "muse"},
};
