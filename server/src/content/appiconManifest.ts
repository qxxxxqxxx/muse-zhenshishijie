/**
 * 手机 App 新图标清单（Wave 34 生图）：icon_<appid> 18 个
 * （16 个桌面 App 含壁纸 + bank/notice 备用），缺图时前端回退旧 phone_icon_ 图标/字形。
 * 清单按 phone-icons/final 成品逐张校验（sha256/bytes/宽高）同步入仓。
 */
export interface AppiconAssetManifestEntry {
  key: string;
  version: number;
  sha256: string;
  width: number;
  height: number;
  bytes: number;
  mime: string;
  source: "muse";
  label?: string;
}

export const APPICON_KEYS = [
  "status", "bag", "roster", "album", "chat", "schedule", "wallet", "vehicle", "settings", "work", "boss", "feed", "business", "rent", "hero", "wallpaper", "bank", "notice",
] as const;

export const APPICON_EXPECTED_KEYS: string[] = APPICON_KEYS.map((k) => `icon_${k}`);

export const APPICON_ASSET_MANIFEST: Record<string, AppiconAssetManifestEntry> = {
  icon_status: { key: "icon_status", version: 1, sha256: "203e86cbbf534a942c1571a76cfac1ce5cc130a8068496501490e8aad63bb577", width: 256, height: 256, bytes: 6198, mime: "image/webp", source: "muse", label: "status" },
  icon_bag: { key: "icon_bag", version: 1, sha256: "0a1c7e8ab8bf47c9e4bd78a20a3f88bff09b0dc22afaa800d3114520b91d82e4", width: 256, height: 256, bytes: 8468, mime: "image/webp", source: "muse", label: "bag" },
  icon_roster: { key: "icon_roster", version: 1, sha256: "99b1597c40f9b908a73442c4984ca9ae36918a24f7d0ec24f91327ba8d2adae7", width: 256, height: 256, bytes: 5010, mime: "image/webp", source: "muse", label: "roster" },
  icon_album: { key: "icon_album", version: 1, sha256: "65d35457af4a51936d34986fff380907a00d931f3e98f0106c44ee6d40adc414", width: 256, height: 256, bytes: 6192, mime: "image/webp", source: "muse", label: "album" },
  icon_chat: { key: "icon_chat", version: 1, sha256: "6a8dc9d9050a938ca61642541babe4612d4520b955419c1095177478e7f133e9", width: 256, height: 256, bytes: 5538, mime: "image/webp", source: "muse", label: "chat" },
  icon_schedule: { key: "icon_schedule", version: 1, sha256: "e76616612b8d5829ba46a175b89536ab1523ee35efaacbfeeebe6750958d472b", width: 256, height: 256, bytes: 5636, mime: "image/webp", source: "muse", label: "schedule" },
  icon_wallet: { key: "icon_wallet", version: 1, sha256: "66c77e3eed2af2f4c3c1008750258b6277e98a10843a5c0382094b47d1e4823d", width: 256, height: 256, bytes: 8208, mime: "image/webp", source: "muse", label: "wallet" },
  icon_vehicle: { key: "icon_vehicle", version: 1, sha256: "f6f6b4d0171d4ed3fb77684cdcc06840bdbe797fb343c5572b1792a710207e6d", width: 256, height: 256, bytes: 7408, mime: "image/webp", source: "muse", label: "vehicle" },
  icon_settings: { key: "icon_settings", version: 1, sha256: "27fce0134d9b28044cb8685df8b2769738fc2e25fa0b956fb8c730c24030a15b", width: 256, height: 256, bytes: 5492, mime: "image/webp", source: "muse", label: "settings" },
  icon_work: { key: "icon_work", version: 1, sha256: "36a1253035cc5a053bd24cff8627aac3643b40bd31e6ba09ae53c3ab1a243d4b", width: 256, height: 256, bytes: 6994, mime: "image/webp", source: "muse", label: "work" },
  icon_boss: { key: "icon_boss", version: 1, sha256: "eccb659959af398b6aab75672c6b5394e8f6e74ca2231d4328864d1ccd9c4cf8", width: 256, height: 256, bytes: 8534, mime: "image/webp", source: "muse", label: "boss" },
  icon_feed: { key: "icon_feed", version: 1, sha256: "ab94c03964b6dc617794aae498e46cf3a6e0ca86f419fb45375141d4d326f0e0", width: 256, height: 256, bytes: 8856, mime: "image/webp", source: "muse", label: "feed" },
  icon_business: { key: "icon_business", version: 1, sha256: "a4ee5b9e4919e48aa9751a8fed33ee7ab5dae2bb7a104b9fb95d15ef0ec4000c", width: 256, height: 256, bytes: 10134, mime: "image/webp", source: "muse", label: "business" },
  icon_rent: { key: "icon_rent", version: 1, sha256: "03ceb83fbbef7b8f65441a275549f810b66c5f580b1f6c461d656932577f6aac", width: 256, height: 256, bytes: 8974, mime: "image/webp", source: "muse", label: "rent" },
  icon_hero: { key: "icon_hero", version: 1, sha256: "d92499cc823adfe3b6004400de19dd3b0214d29b426c702c2d5c459bc392402d", width: 256, height: 256, bytes: 8736, mime: "image/webp", source: "muse", label: "hero" },
  icon_wallpaper: { key: "icon_wallpaper", version: 1, sha256: "306c222886b8ba0501c0fc82f06a26a67353449c568741bc43b9c823257fdd69", width: 256, height: 256, bytes: 9894, mime: "image/webp", source: "muse", label: "wallpaper" },
  icon_bank: { key: "icon_bank", version: 1, sha256: "44a52762950da8980bdad57346873ef23081161f68a68657ddeceef71666fcba", width: 256, height: 256, bytes: 9740, mime: "image/webp", source: "muse", label: "bank" },
  icon_notice: { key: "icon_notice", version: 1, sha256: "34a58d38f14f06b19a33494a0f3dd9b7cc11ad125c71ecaf52d5b01f77e06dcd", width: 256, height: 256, bytes: 7126, mime: "image/webp", source: "muse", label: "notice" },
};

export const APPICON_ASSET_COUNT = Object.keys(APPICON_ASSET_MANIFEST).length;
