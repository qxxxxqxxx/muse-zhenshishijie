/**
 * 资产/生图结果校验纯函数（Wave 4）。
 * submitAiResult 的 image 分支与单测共用：base64 合法性、解码体积、mime 白名单、尺寸范围。
 * AI 只交图片数据，落库与数值无关；非法结果由 actions 层标 failed（幂等规则不削弱）。
 */

/** 预览图（1440×1440）解码后上限 1.2MB */
export const MAX_PREVIEW_BYTES = Math.floor(1.2 * 1024 * 1024);
/** 缩略图（360×360）解码后上限 300KB */
export const MAX_THUMB_BYTES = 300 * 1024;

export const IMAGE_MIME_WHITELIST = ["image/jpeg", "image/webp", "image/png"] as const;

export function isAllowedImageMime(mime: unknown): mime is (typeof IMAGE_MIME_WHITELIST)[number] {
  return typeof mime === "string" && (IMAGE_MIME_WHITELIST as readonly string[]).includes(mime);
}

/** 去掉可选的 data URI 前缀，返回纯 base64；非字符串返回 null */
export function stripDataUriPrefix(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  const match = /^data:[^;,]+;base64,([\s\S]*)$/.exec(trimmed);
  return (match ? match[1]! : trimmed).replace(/\s+/g, "");
}

const BASE64_RE = /^[A-Za-z0-9+/]+={0,2}$/;

export function isValidBase64(value: string): boolean {
  if (value.length === 0 || value.length % 4 !== 0) return false;
  return BASE64_RE.test(value);
}

/** base64 解码后字节数（不真正解码；非法返回 -1） */
export function decodedBase64Size(value: string): number {
  if (!isValidBase64(value)) return -1;
  const padding = value.endsWith("==") ? 2 : value.endsWith("=") ? 1 : 0;
  return (value.length / 4) * 3 - padding;
}

export interface ValidatedImageResult {
  ok: boolean;
  error?: string;
  previewBase64?: string;
  thumbBase64?: string | null;
  mime?: string;
  width?: number;
  height?: number;
  previewBytes?: number;
}

/**
 * 校验 kind=image 的写回结果：
 * { previewBase64, thumbBase64?, mime, width, height }
 * - preview 必填、base64 合法、解码 ≤1.2MB
 * - mime 白名单 jpeg/webp/png
 * - width/height 为 16–2048 的整数（1440 允许）
 * - thumb 可选，给了就必须合法且 ≤300KB
 */
export function validateImageResult(result: unknown): ValidatedImageResult {
  let data: unknown = result;
  if (typeof data === "string") {
    try {
      data = JSON.parse(data);
    } catch {
      return { ok: false, error: "生图结果必须是 JSON 对象" };
    }
  }
  if (!data || typeof data !== "object" || Array.isArray(data)) {
    return { ok: false, error: "生图结果必须是 JSON 对象" };
  }
  const obj = data as Record<string, unknown>;

  const preview = stripDataUriPrefix(obj.previewBase64);
  if (!preview) return { ok: false, error: "生图结果缺少 previewBase64" };
  const previewBytes = decodedBase64Size(preview);
  if (previewBytes < 0) return { ok: false, error: "previewBase64 不是合法 base64" };
  if (previewBytes > MAX_PREVIEW_BYTES) {
    return { ok: false, error: `预览图过大：解码后 ${previewBytes} 字节，上限 ${MAX_PREVIEW_BYTES}` };
  }

  if (!isAllowedImageMime(obj.mime)) {
    return { ok: false, error: "mime 只允许 image/jpeg、image/webp、image/png" };
  }

  const width = obj.width;
  const height = obj.height;
  if (
    typeof width !== "number" ||
    typeof height !== "number" ||
    !Number.isInteger(width) ||
    !Number.isInteger(height) ||
    width < 16 ||
    height < 16 ||
    width > 2048 ||
    height > 2048
  ) {
    return { ok: false, error: "width/height 必须是 16–2048 的整数（目标 1440×1440）" };
  }

  let thumb: string | null = null;
  if (obj.thumbBase64 !== undefined && obj.thumbBase64 !== null && obj.thumbBase64 !== "") {
    thumb = stripDataUriPrefix(obj.thumbBase64);
    if (!thumb) return { ok: false, error: "thumbBase64 不是合法 base64" };
    const thumbBytes = decodedBase64Size(thumb);
    if (thumbBytes < 0) return { ok: false, error: "thumbBase64 不是合法 base64" };
    if (thumbBytes > MAX_THUMB_BYTES) {
      return { ok: false, error: `缩略图过大：解码后 ${thumbBytes} 字节，上限 ${MAX_THUMB_BYTES}` };
    }
  }

  return {
    ok: true,
    previewBase64: preview,
    thumbBase64: thumb,
    mime: obj.mime,
    width,
    height,
    previewBytes,
  };
}

/** 场景专属图资产 id */
export function sceneBgAssetId(sceneId: string): string {
  return `scene_bg:${sceneId}`;
}

/** 场景专属图生图请求的幂等键（同场景只下单一次，失败后重试复用同键新行） */
export function sceneImageIdempotencyKey(sceneId: string): string {
  return `scene:${sceneId}:v1`;
}
