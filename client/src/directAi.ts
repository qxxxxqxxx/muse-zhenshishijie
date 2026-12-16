/**
 * 自有 OpenAI 兼容 API 直连（由玩家在设置里填写，密钥只存本机 localStorage，不上传服务器）。
 * 回合上下文与输出要求仍由服务端生成（payload + instructions）；结果必须回传服务端的 submitAiResult 校验，
 * 不合法或失败会自动交回 Muse 队列兜底。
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
  maxTokens: 1400,
};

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
  choices?: Array<{ message?: { content?: string } }>;
  error?: { message?: string };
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
    const content = data.choices?.[0]?.message?.content;
    if (typeof content !== "string" || !content.trim()) throw new Error("API 没有返回内容");
    return content;
  } finally {
    window.clearTimeout(timer);
  }
}

/** 用玩家自己的 API 生成一回合结果（返回解析后的 JSON 对象，交给服务端 submitAiResult 校验） */
export async function callCustomAi(cfg: ApiConfig, payload: unknown, instructions: string): Promise<unknown> {
  const system = `${instructions}\n\n【本回合输入数据（JSON，来自游戏服务端）】\n${JSON.stringify(payload)}`;
  const content = await chat(
    cfg,
    [
      { role: "system", content: system },
      { role: "user", content: "请按系统说明演出本回合，只输出一个 JSON 对象，不要 Markdown 代码块或多余解释。" },
    ],
    cfg.maxTokens,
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
