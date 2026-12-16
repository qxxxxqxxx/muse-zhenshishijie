/**
 * 本机图片缓存（Wave 4）：IndexedDB `lzj-images` / store `images`，
 * key → { blob, updatedAt, size }。头像 / 地图 / 场景专属图共用。
 * - cache-first：命中直接 URL.createObjectURL，刷新后无网络请求；
 * - 未命中调 getAssetUrl，ready 后拉取并写入缓存；missing 静默返回 null（保持占位/兜底）；
 * - 同 key 去重：in-flight 表 + 会话内 missing 记忆，避免重复请求；
 * - 设置页可看条数并 clearImageCache() 清空（同时清 missing 记忆，可重新拉取）。
 */
import { useEffect, useState } from "react";
import { api } from "./api";

const DB_NAME = "lzj-images";
const STORE = "images";

interface CacheEntry {
  blob: Blob;
  updatedAt: number;
  size: number;
}

let dbPromise: Promise<IDBDatabase | null> | null = null;

function openDb(): Promise<IDBDatabase | null> {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve) => {
    try {
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => {
        if (!req.result.objectStoreNames.contains(STORE)) req.result.createObjectStore(STORE);
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
  return dbPromise;
}

function idbGet(db: IDBDatabase, key: string): Promise<CacheEntry | null> {
  return new Promise((resolve) => {
    try {
      const req = db.transaction(STORE, "readonly").objectStore(STORE).get(key);
      req.onsuccess = () => resolve((req.result as CacheEntry | undefined) ?? null);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

function idbPut(db: IDBDatabase, key: string, entry: CacheEntry): Promise<void> {
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE, "readwrite");
      tx.objectStore(STORE).put(entry, key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

const objectUrls = new Map<string, string>();
const inFlight = new Map<string, Promise<string | null>>();
const missingKeys = new Set<string>();

function urlOf(key: string, blob: Blob): string {
  const existing = objectUrls.get(key);
  if (existing) return existing;
  const url = URL.createObjectURL(blob);
  objectUrls.set(key, url);
  return url;
}

/** 只查本机缓存（不发网络请求），命中返回 objectURL */
export async function getCachedImageUrl(key: string): Promise<string | null> {
  const hit = objectUrls.get(key);
  if (hit) return hit;
  const db = await openDb();
  if (!db) return null;
  const entry = await idbGet(db, key);
  if (!entry?.blob) return null;
  return urlOf(key, entry.blob);
}

/** 把 blob 写进缓存并返回 objectURL */
export async function putCachedImage(key: string, blob: Blob): Promise<string> {
  const db = await openDb();
  if (db) await idbPut(db, key, { blob, updatedAt: Date.now(), size: blob.size });
  missingKeys.delete(key);
  return urlOf(key, blob);
}

/** 从 URL（http 或 data URI）拉取并缓存到指定 key */
export async function cacheImageFromUrl(key: string, url: string): Promise<string | null> {
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    const blob = await res.blob();
    if (blob.size === 0) return null;
    return await putCachedImage(key, blob);
  } catch {
    return null;
  }
}

/**
 * 加载一个服务端资产（头像/地图等）：缓存 → getAssetUrl → 拉取缓存。
 * missing/失败静默返回 null；同 key 并发只请求一次。
 */
export function loadAssetImage(assetId: string): Promise<string | null> {
  const running = inFlight.get(assetId);
  if (running) return running;
  const task = (async (): Promise<string | null> => {
    const cached = await getCachedImageUrl(assetId);
    if (cached) return cached;
    if (missingKeys.has(assetId)) return null;
    try {
      const r = await api.getAssetUrl({ assetId });
      if (r.status !== "ready" || !r.url) {
        missingKeys.add(assetId);
        return null;
      }
      const url = await cacheImageFromUrl(assetId, r.url);
      if (!url) missingKeys.add(assetId);
      return url;
    } catch (e) {
      console.warn("[imageCache] load failed", assetId, e);
      return null;
    } finally {
      inFlight.delete(assetId);
    }
  })();
  inFlight.set(assetId, task);
  return task;
}

/** React hook：资产图 URL（未就绪/无资产为 null，组件保持占位） */
export function useAssetImage(assetId: string | null | undefined): string | null {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    setUrl(null);
    if (!assetId) return;
    let alive = true;
    void loadAssetImage(assetId).then((u) => {
      if (alive && u) setUrl(u);
    });
    return () => {
      alive = false;
    };
  }, [assetId]);
  return url;
}

/** 缓存条数（设置页显示） */
export async function imageCacheCount(): Promise<number> {
  const db = await openDb();
  if (!db) return 0;
  return new Promise((resolve) => {
    try {
      const req = db.transaction(STORE, "readonly").objectStore(STORE).count();
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(0);
    } catch {
      resolve(0);
    }
  });
}

/** 缓存条数 + 占用字节（Wave 7 设置页显示包体/缓存占用） */
export async function imageCacheStats(): Promise<{ count: number; bytes: number }> {
  const db = await openDb();
  if (!db) return { count: 0, bytes: 0 };
  return new Promise((resolve) => {
    try {
      let count = 0;
      let bytes = 0;
      const req = db.transaction(STORE, "readonly").objectStore(STORE).openCursor();
      req.onsuccess = () => {
        const cursor = req.result;
        if (!cursor) {
          resolve({ count, bytes });
          return;
        }
        const entry = cursor.value as CacheEntry;
        count += 1;
        bytes += entry?.size ?? entry?.blob?.size ?? 0;
        cursor.continue();
      };
      req.onerror = () => resolve({ count, bytes });
    } catch {
      resolve({ count: 0, bytes: 0 });
    }
  });
}

/** 清空本机图片缓存（设置页）；之后头像/地图/场景图会重新拉取 */
export async function clearImageCache(): Promise<void> {
  for (const url of objectUrls.values()) URL.revokeObjectURL(url);
  objectUrls.clear();
  missingKeys.clear();
  const db = await openDb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(STORE, "readwrite");
      tx.objectStore(STORE).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}
