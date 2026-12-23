/** 本机持久化（只存浏览器 localStorage，不写服务器）：刷新/重进不丢当前存档与剧情，API 密钥不出本机。 */
import { DEFAULT_API_CONFIG, type ApiConfig } from "./directAi";

export interface ResumeState {
  saveId: number;
  sessionId?: string | null;
}

const RESUME_KEY = "lzj.resume.v2";
const LAST_SAVE_KEY = "lzj.lastSaveId.v1";
const API_KEY = "lzj.aiApi.v1";

function safeGet(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function safeSet(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    /* 隐身模式等场景忽略 */
  }
}

function safeRemove(key: string): void {
  try {
    window.localStorage.removeItem(key);
  } catch {
    /* ignore */
  }
}

function fromHash(): ResumeState | null {
  try {
    const raw = window.location.hash.replace(/^#/, "");
    if (!raw) return null;
    const params = new URLSearchParams(raw);
    const s = params.get("s");
    if (!s) return null;
    const saveId = Number(s);
    if (!Number.isFinite(saveId) || saveId <= 0) return null;
    const ss = params.get("ss");
    return { saveId, sessionId: ss && ss.length > 0 ? ss : null };
  } catch {
    return null;
  }
}

/** 同步写进 URL hash（不触发跳转）；localStorage 被无痕/沙箱禁用时仍能在刷新后恢复 */
function writeHash(state: ResumeState | null): void {
  try {
    const url = new URL(window.location.href);
    if (!state) {
      if (url.hash) {
        url.hash = "";
        window.history.replaceState(null, "", url.toString());
      }
      return;
    }
    const params = new URLSearchParams();
    params.set("s", String(state.saveId));
    if (state.sessionId) params.set("ss", state.sessionId);
    url.hash = params.toString();
    window.history.replaceState(null, "", url.toString());
  } catch {
    /* ignore */
  }
}

export function loadResume(): ResumeState | null {
  const raw = safeGet(RESUME_KEY);
  if (raw) {
    try {
      const data = JSON.parse(raw) as Partial<ResumeState>;
      if (typeof data.saveId === "number" && Number.isFinite(data.saveId) && data.saveId > 0) {
        return {
          saveId: data.saveId,
          sessionId: typeof data.sessionId === "string" ? data.sessionId : null,
        };
      }
    } catch {
      /* fallthrough to hash */
    }
  }
  return fromHash();
}

export function saveResume(state: ResumeState): void {
  safeSet(LAST_SAVE_KEY, String(state.saveId));
  safeSet(RESUME_KEY, JSON.stringify(state));
  writeHash(state);
}

export function clearResume(): void {
  safeRemove(RESUME_KEY);
  writeHash(null);
}

export function loadApiConfig(): ApiConfig {
  const raw = safeGet(API_KEY);
  if (!raw) return { ...DEFAULT_API_CONFIG };
  try {
    const data = JSON.parse(raw) as Partial<ApiConfig>;
    return {
      enabled: data.enabled === true,
      baseUrl: typeof data.baseUrl === "string" && data.baseUrl.trim() ? data.baseUrl : DEFAULT_API_CONFIG.baseUrl,
      apiKey: typeof data.apiKey === "string" ? data.apiKey : "",
      model: typeof data.model === "string" && data.model.trim() ? data.model : DEFAULT_API_CONFIG.model,
      temperature:
        typeof data.temperature === "number" && Number.isFinite(data.temperature)
          ? Math.min(1.5, Math.max(0, data.temperature))
          : DEFAULT_API_CONFIG.temperature,
      maxTokens:
        typeof data.maxTokens === "number" && Number.isFinite(data.maxTokens)
          ? // Wave47 长剧情：旧默认 1400 自动升到新默认，用户自设其他值不动
            Math.min(8192, Math.max(256, Math.round(data.maxTokens === 1400 ? DEFAULT_API_CONFIG.maxTokens : data.maxTokens)))
          : DEFAULT_API_CONFIG.maxTokens,
    };
  } catch {
    return { ...DEFAULT_API_CONFIG };
  }
}

export function saveApiConfig(cfg: ApiConfig): void {
  safeSet(API_KEY, JSON.stringify(cfg));
}

/** Wave 21：上次存档（回存档页不清，冷开默认直达）；无记录 null */
export function loadLastSaveId(): number | null {
  const n = Number(safeGet(LAST_SAVE_KEY));
  return Number.isFinite(n) && n > 0 ? n : null;
}
export function saveLastSaveId(saveId: number): void { safeSet(LAST_SAVE_KEY, String(saveId)); }
