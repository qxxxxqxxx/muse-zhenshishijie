import { useEffect, useState } from "react";

/**
 * 对话框透明度偏好（Wave 20）：手机「设置」App 滑杆调节，localStorage 持久化
 * （与壁纸/地图视角等本机 UI 偏好同一口径），剧情与微聊对话框共用 CSS 变量。
 */
const KEY = "dialogOpacity";
const EVENT = "dialog-opacity-change";
export const DIALOG_OPACITY_MIN = 0.3;
export const DIALOG_OPACITY_MAX = 1;
export const DIALOG_OPACITY_DEFAULT = 0.88;

export function clampDialogOpacity(v: number): number {
  if (!Number.isFinite(v)) return DIALOG_OPACITY_DEFAULT;
  return Math.min(DIALOG_OPACITY_MAX, Math.max(DIALOG_OPACITY_MIN, v));
}

export function loadDialogOpacity(): number {
  try {
    const raw = window.localStorage.getItem(KEY);
    return raw === null ? DIALOG_OPACITY_DEFAULT : clampDialogOpacity(Number(raw));
  } catch {
    return DIALOG_OPACITY_DEFAULT;
  }
}

/** 把透明度写到根元素 CSS 变量，全界面聊天框统一继承（不靠逐个内联传递）。 */
export function applyDialogOpacity(v: number): number {
  const next = clampDialogOpacity(v);
  try {
    document.documentElement.style.setProperty("--dialog-opacity", String(next));
  } catch {
    /* 无 DOM 环境忽略 */
  }
  return next;
}

export function saveDialogOpacity(v: number): number {
  const next = applyDialogOpacity(v);
  try {
    window.localStorage.setItem(KEY, String(next));
  } catch {
    /* 无痕/沙箱禁用时仅本次会话生效 */
  }
  window.dispatchEvent(new CustomEvent<number>(EVENT, { detail: next }));
  return next;
}

/** 订阅透明度变化（设置页拖动时剧情/微聊即时预览）。 */
export function useDialogOpacity(): number {
  const [opacity, setOpacity] = useState<number>(() => loadDialogOpacity());
  useEffect(() => {
    applyDialogOpacity(loadDialogOpacity());
    const onChange = (e: Event) => setOpacity(applyDialogOpacity((e as CustomEvent<number>).detail));
    const onStorage = (e: StorageEvent) => {
      if (e.key === KEY) setOpacity(applyDialogOpacity(Number(e.newValue)));
    };
    window.addEventListener(EVENT, onChange);
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener(EVENT, onChange);
      window.removeEventListener("storage", onStorage);
    };
  }, []);
  return opacity;
}
