/**
 * 主角形象资产清单（Wave 22）：10 种形象透明抠图 PNG，键 hero_01…hero_10。
 * 高清版（一图三形象重生，单张高 1440px），清单同步自 hero-assets/manifest.json，10 条已同步。缺图时前端回退字母占位。
 */
export interface HeroAssetManifestEntry {
  key: string;
  version: number;
  sha256: string;
  width: number;
  height: number;
  bytes: number;
  mime: string;
  source: "muse";
  /** 形象名（如「普通人」） */
  label?: string;
}

export const HERO_ASSET_MANIFEST: Record<string, HeroAssetManifestEntry> = {
 "hero_01": {
  "key": "hero_01",
  "version": 1,
  "sha256": "19410fce6430315b846aa595c5a30d4e7928c8ea86adcaf64c9db8592bcb16a9",
  "width": 843,
  "height": 1440,
  "bytes": 380510,
  "mime": "image/png",
  "source": "muse",
  "label": "抽象搞怪"
 },
 "hero_02": {
  "key": "hero_02",
  "version": 1,
  "sha256": "d3a89df7731c0cee8435fa49d9748448febbe3b498d98846fad546237b9ca279",
  "width": 798,
  "height": 1440,
  "bytes": 231688,
  "mime": "image/png",
  "source": "muse",
  "label": "丑"
 },
 "hero_03": {
  "key": "hero_03",
  "version": 1,
  "sha256": "78fddd41bbf7a52d2935671ca74d12246ef290b4b025936fdca52d17335940c1",
  "width": 919,
  "height": 1440,
  "bytes": 391577,
  "mime": "image/png",
  "source": "muse",
  "label": "肥宅"
 },
 "hero_04": {
  "key": "hero_04",
  "version": 1,
  "sha256": "ebc9d1e4efcda82ab4f086d610a3a06c874e5decbda110792e3b95822bc13118",
  "width": 806,
  "height": 1440,
  "bytes": 185232,
  "mime": "image/png",
  "source": "muse",
  "label": "普通人"
 },
 "hero_05": {
  "key": "hero_05",
  "version": 1,
  "sha256": "da3d0a26ce21088bb3a0aaa5ef5478f605b8309c5cbf494ab9cae3210658e12e",
  "width": 807,
  "height": 1440,
  "bytes": 210369,
  "mime": "image/png",
  "source": "muse",
  "label": "清秀帅哥"
 },
 "hero_06": {
  "key": "hero_06",
  "version": 1,
  "sha256": "a9a1c7d8965a37393acac76836486ba4330f0d6ce4186b394fd0893b410f251a",
  "width": 928,
  "height": 1440,
  "bytes": 233940,
  "mime": "image/png",
  "source": "muse",
  "label": "壮汉健身"
 },
 "hero_07": {
  "key": "hero_07",
  "version": 1,
  "sha256": "a00b01fe66394694ece6aeefbf282906cc4e6856bbfc091be4c8a4f627d71aa5",
  "width": 792,
  "height": 1440,
  "bytes": 216085,
  "mime": "image/png",
  "source": "muse",
  "label": "文艺青年"
 },
 "hero_08": {
  "key": "hero_08",
  "version": 1,
  "sha256": "5997c52e71ab351ac9232fae00a243c1a9cb2dbfab556517a5c792c672921ed7",
  "width": 829,
  "height": 1440,
  "bytes": 277652,
  "mime": "image/png",
  "source": "muse",
  "label": "商务精英"
 },
 "hero_09": {
  "key": "hero_09",
  "version": 1,
  "sha256": "542a529377f2b925e3008c20fd7954a907fa9b8d2848005d79d0dcb88eb85405",
  "width": 898,
  "height": 1440,
  "bytes": 303488,
  "mime": "image/png",
  "source": "muse",
  "label": "街头潮人"
 },
 "hero_10": {
  "key": "hero_10",
  "version": 1,
  "sha256": "425abd3c4b4cdd07fad26641cff090d5ca2c74eeeef1d205b5cb49810af42b1f",
  "width": 830,
  "height": 1440,
  "bytes": 326125,
  "mime": "image/png",
  "source": "muse",
  "label": "中年大叔"
 }
};

/** 10 种主角形象（顺序与 hero_01…hero_10 对应） */
export const HERO_LOOKS: Array<{ id: string; label: string }> = [
  { id: "hero_01", label: "抽象搞怪" },
  { id: "hero_02", label: "丑" },
  { id: "hero_03", label: "肥宅" },
  { id: "hero_04", label: "普通人" },
  { id: "hero_05", label: "清秀帅哥" },
  { id: "hero_06", label: "壮汉健身" },
  { id: "hero_07", label: "文艺青年" },
  { id: "hero_08", label: "商务精英" },
  { id: "hero_09", label: "街头潮人" },
  { id: "hero_10", label: "中年大叔" },
];

/** 默认形象：普通人 */
export const DEFAULT_HERO_SPRITE_ID = "hero_04";
