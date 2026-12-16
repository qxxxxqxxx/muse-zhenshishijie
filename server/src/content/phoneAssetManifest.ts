/**
 * Wave 14 手机资产清单（壁纸/App 图标，Muse 内置生图）。
 * importPhoneAsset 按清单校验 bytes/sha256 才落 blobs；清单外 assetId 一律拒绝。
 * 资产文件在 phone-assets/final/（不入 git），父流程导入。
 */
export interface PhoneAssetManifestEntry {
  key: string;
  version: number;
  sha256: string;
  width: number;
  height: number;
  bytes: number;
  mime: string;
  source: "muse";
}

export const PHONE_ASSET_MANIFEST: Record<string, PhoneAssetManifestEntry> = {
  phone_icon_album: { key: "phone_icon_album", version: 1, sha256: "7cb7ec6b9a4a2e957bd582f1e85955bec1116c7f207bd316213d965b94e6156a", width: 256, height: 256, bytes: 2084, mime: "image/webp", source: "muse" },
  phone_icon_bag: { key: "phone_icon_bag", version: 1, sha256: "341f08e5b387c9d2dd7af74e3be150705ae08956fab312410c6e0525b09a4c3f", width: 256, height: 256, bytes: 4128, mime: "image/webp", source: "muse" },
  phone_icon_boss: { key: "phone_icon_boss", version: 1, sha256: "b7cab502e29d0cb0435d8c614ef035472c55a4152c4018a86fa1723e9af9be11", width: 256, height: 256, bytes: 5106, mime: "image/webp", source: "muse" },
  phone_icon_business: { key: "phone_icon_business", version: 1, sha256: "edc045c7fa5ad1e36b648cdce22bfffd800199eadc8438229899be97bb094ab8", width: 256, height: 256, bytes: 4386, mime: "image/webp", source: "muse" },
  phone_icon_chat: { key: "phone_icon_chat", version: 1, sha256: "2ad3718ca51462af73c2b3d3da9f66196b63f2d16ed21efb0af0c865c33ef605", width: 256, height: 256, bytes: 3372, mime: "image/webp", source: "muse" },
  phone_icon_feed: { key: "phone_icon_feed", version: 1, sha256: "98d32f507769301b49d5be56ba49ffe99308cb33ee48460e682b6c1be9362d0e", width: 256, height: 256, bytes: 3348, mime: "image/webp", source: "muse" },
  phone_icon_roster: { key: "phone_icon_roster", version: 1, sha256: "277fca607793c07da9bc4f486d71eb52e79232928a2683fff1cd6abe24e99d30", width: 256, height: 256, bytes: 2150, mime: "image/webp", source: "muse" },
  phone_icon_schedule: { key: "phone_icon_schedule", version: 1, sha256: "d3567e017b0df8f1c13661baf3a52197bd496a75c4e1efa54dcb2ffe159c3e9c", width: 256, height: 256, bytes: 2572, mime: "image/webp", source: "muse" },
  phone_icon_settings: { key: "phone_icon_settings", version: 1, sha256: "838fef07ef509583cf5b31028357e36db2c883206aff6cfa1085f32de19510ba", width: 256, height: 256, bytes: 2254, mime: "image/webp", source: "muse" },
  phone_icon_status: { key: "phone_icon_status", version: 1, sha256: "05838c848d7f5d295a1158587aaeeb6825f86a4cd78dbfb8d556890625df24e8", width: 256, height: 256, bytes: 2250, mime: "image/webp", source: "muse" },
  phone_icon_vehicle: { key: "phone_icon_vehicle", version: 1, sha256: "f33b20ba87e163d365ae49f0a361c5fe0f97d88c416ef11c00e8df94a8aecbcd", width: 256, height: 256, bytes: 3004, mime: "image/webp", source: "muse" },
  phone_icon_wallet: { key: "phone_icon_wallet", version: 1, sha256: "c3d3ad991039b224e5bd9fab190ffa2704b0a4e510bec71094d7d2ae0d62d4da", width: 256, height: 256, bytes: 3470, mime: "image/webp", source: "muse" },
  phone_icon_work: { key: "phone_icon_work", version: 1, sha256: "102c3690dd61bedae0acd31c5e20723a8726f5e71b92db1eaacb1bd2777d8802", width: 256, height: 256, bytes: 2816, mime: "image/webp", source: "muse" },
  phone_wallpaper_1: { key: "phone_wallpaper_1", version: 1, sha256: "1df4ed53754ac07ca199cce962e00739c28f01a1ade940beb38cd350790f3fc5", width: 720, height: 1280, bytes: 76516, mime: "image/webp", source: "muse" },
  phone_wallpaper_2: { key: "phone_wallpaper_2", version: 1, sha256: "ac7f897665a414d694b22e56ca1dd86cd920a579156e6a6e877c5a94ac0cb371", width: 720, height: 1280, bytes: 203042, mime: "image/webp", source: "muse" },
  phone_wallpaper_3: { key: "phone_wallpaper_3", version: 1, sha256: "9a7a1b157e08f7631f27282a9b6fbaccd99d910a65950191179c6f29f839ca0c", width: 720, height: 1280, bytes: 45254, mime: "image/webp", source: "muse" },
};
