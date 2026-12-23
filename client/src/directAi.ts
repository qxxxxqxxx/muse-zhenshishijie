/**
 * 自有 OpenAI 兼容 API 直连（由玩家在设置里填写，密钥只存本机 localStorage，不上传服务器、不落服务端日志）。
 * 回合上下文与输出要求仍由服务端生成（简报 payload + instructions）；结果必须回传服务端的 submitAiResult 校验，
 * 不合法或失败会自动交回 Muse 队列兜底。空正文是上游静默空返（可能已扣输入 token）：
 * 明确诊断并提示换模型，不要连点重试（每次重试都可能再扣费）。
 */
export interface ApiConfig {
  enabled: boolean;
  baseUrl: string;
  apiKey: string;
  model: string;
  temperature: number;
  maxTokens: number;
}

export const DEFAULT_API_CONFIG: ApiConfig = {
  enabled: false,
  baseUrl: "https://api.deepseek.com/v1",
  apiKey: "",
  model: "deepseek-chat",
  temperature: 0.85,
  // Wave47 酒馆式长剧情正文 600–900 字 + JSON 包装，1400 不够
  maxTokens: 2600,
};

/** 空正文诊断文案（上游静默空返：换模型不连点） */
export const EMPTY_BODY_HINT =
  "上游返回空正文（静默空返，可能已扣输入 token）。不要连点重试——换个模型再试，或关掉自有 API 走 Muse 队列。";

function completionsUrl(baseUrl: string): string {
  const base = baseUrl.trim().replace(/\/+$/, "");
  if (/\/chat\/completions$/i.test(base)) return base;
  return `${base}/chat/completions`;
}

function parseLooseJson(content: string): unknown {
  let text = content.trim();
  // 去掉 ```json ... ``` 代码块围栏
  const fence = /^```(?:json)?\s*([\s\S]*?)\s*```$/i.exec(text);
  if (fence && fence[1]) text = fence[1].trim();
  try {
    return JSON.parse(text) as unknown;
  } catch {
    const start = text.indexOf("{");
    const end = text.lastIndexOf("}");
    if (start >= 0 && end > start) {
      try {
        return JSON.parse(text.slice(start, end + 1)) as unknown;
      } catch {
        /* fallthrough */
      }
    }
    throw new Error("API 返回的不是合法 JSON");
  }
}

interface ChatResponse {
  choices?: Array<{ message?: { content?: string }; finish_reason?: string }>;
  error?: { message?: string };
  usage?: { prompt_tokens?: number; completion_tokens?: number };
}

async function chat(cfg: ApiConfig, messages: Array<{ role: "system" | "user"; content: string }>, maxTokens: number): Promise<string> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 120_000);
  try {
    const res = await fetch(completionsUrl(cfg.baseUrl), {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${cfg.apiKey.trim()}`,
      },
      body: JSON.stringify({
        model: cfg.model.trim(),
        temperature: cfg.temperature,
        max_tokens: maxTokens,
        stream: false,
        messages,
      }),
      signal: controller.signal,
    });
    const raw = await res.text();
    if (!res.ok) {
      let detail = raw.slice(0, 180);
      try {
        const err = JSON.parse(raw) as ChatResponse;
        if (err.error?.message) detail = err.error.message.slice(0, 180);
      } catch {
        /* keep raw */
      }
      throw new Error(`HTTP ${res.status}：${detail || "接口报错"}`);
    }
    let data: ChatResponse;
    try {
      data = JSON.parse(raw) as ChatResponse;
    } catch {
      throw new Error("API 响应不是合法 JSON");
    }
    const choice = data.choices?.[0];
    const content = choice?.message?.content;
    if (typeof content !== "string" || !content.trim()) {
      const usage = data.usage
        ? `（输入 ${data.usage.prompt_tokens ?? "?"} / 输出 ${data.usage.completion_tokens ?? 0} token）`
        : "";
      const finish = choice?.finish_reason ? ` finish_reason=${choice.finish_reason}` : "";
      throw new Error(`${EMPTY_BODY_HINT}${usage}${finish}`);
    }
    if (choice?.finish_reason === "length") {
      throw new Error("上游输出被 max_tokens 截断（finish_reason=length）：调大设置里的 maxTokens，或换模型再试，不要连点重试。");
    }
    return content;
  } finally {
    window.clearTimeout(timer);
  }
}

/** 用玩家自己的 API 生成一回合结果（返回解析后的 JSON 对象，交给服务端 submitAiResult 校验） */
export async function callCustomAi(
  cfg: ApiConfig,
  payload: unknown,
  instructions: string,
  maxTokensOverride?: number,
): Promise<unknown> {
  const system = `${instructions}\n\n【本回合输入数据（JSON，来自游戏服务端）】\n${JSON.stringify(payload)}`;
  const content = await chat(
    cfg,
    [
      { role: "system", content: system },
      { role: "user", content: "请按系统说明演出本回合，只输出一个 JSON 对象，不要 Markdown 代码块或多余解释。" },
    ],
    maxTokensOverride ?? cfg.maxTokens,
  );
  return parseLooseJson(content);
}

/** 设置页「测试连接」 */
export async function testCustomAi(cfg: ApiConfig): Promise<{ ok: boolean; message: string }> {
  if (!cfg.baseUrl.trim()) return { ok: false, message: "请先填写 Base URL" };
  if (!cfg.apiKey.trim()) return { ok: false, message: "请先填写 API Key" };
  if (!cfg.model.trim()) return { ok: false, message: "请先填写模型名" };
  try {
    const content = await chat(
      cfg,
      [{ role: "user", content: "只回复两个字：可用" }],
      Math.min(32, cfg.maxTokens),
    );
    return { ok: true, message: `连接成功：${content.trim().slice(0, 24)}` };
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    return { ok: false, message: `连接失败：${msg}` };
  }
}
