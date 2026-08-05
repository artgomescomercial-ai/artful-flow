// Camada única de IA do Projeto Art.
// Usa Claude (Anthropic) quando ANTHROPIC_API_KEY estiver configurada;
// caso contrário, cai automaticamente para a IA nativa (Lovable AI Gateway).

export type ChatMessage = { role: "user" | "assistant"; content: string };

export type ChatOptions = {
  system: string;
  messages: ChatMessage[];
  json?: boolean;
  maxTokens?: number;
};

export const ANTHROPIC_MODEL = "claude-sonnet-4-6";
export const FALLBACK_MODEL = "google/gemini-3.6-flash";

function friendlyError(status: number, provider: string, text: string): Error {
  if (status === 429) return new Error("Muitas requisições. Tente novamente em alguns segundos.");
  if (status === 402 || status === 400 /* credit/billing on anthropic */)
    if (status === 402) return new Error("Créditos de IA esgotados.");
  if (status === 401 || status === 403)
    return new Error(`Chave de API inválida (${provider}).`);
  return new Error(`${provider} error ${status}: ${text.slice(0, 300)}`);
}

export function activeProvider(): "anthropic" | "lovable" {
  return process.env.ANTHROPIC_API_KEY ? "anthropic" : "lovable";
}

async function callAnthropic(key: string, opts: ChatOptions): Promise<string> {
  const system = opts.json
    ? `${opts.system}\n\nResponda SEMPRE apenas com JSON válido, sem markdown e sem texto extra.`
    : opts.system;

  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": key,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify({
      model: ANTHROPIC_MODEL,
      max_tokens: opts.maxTokens ?? 1500,
      system,
      messages: opts.messages,
    }),
  });

  if (!res.ok) throw friendlyError(res.status, "Anthropic", await res.text());

  const json = (await res.json()) as { content?: { type: string; text?: string }[] };
  return (json.content ?? [])
    .filter((b) => b.type === "text")
    .map((b) => b.text ?? "")
    .join("")
    .trim();
}

async function callLovable(key: string, opts: ChatOptions): Promise<string> {
  const res = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
    method: "POST",
    headers: { "Content-Type": "application/json", "Lovable-API-Key": key },
    body: JSON.stringify({
      model: FALLBACK_MODEL,
      messages: [{ role: "system", content: opts.system }, ...opts.messages],
      ...(opts.json ? { response_format: { type: "json_object" } } : {}),
    }),
  });

  if (!res.ok) throw friendlyError(res.status, "Gateway", await res.text());

  const json = (await res.json()) as { choices?: { message?: { content?: string } }[] };
  return json.choices?.[0]?.message?.content?.trim() ?? "";
}

/** Chama o provedor ativo. Se o Claude falhar, tenta a IA nativa como fallback. */
export async function chatComplete(opts: ChatOptions): Promise<string> {
  const anthropicKey = process.env.ANTHROPIC_API_KEY;
  const lovableKey = process.env.LOVABLE_API_KEY;

  if (anthropicKey) {
    try {
      return await callAnthropic(anthropicKey, opts);
    } catch (e) {
      if (!lovableKey) throw e;
      console.error("Anthropic falhou, usando IA nativa:", (e as Error).message);
    }
  }

  if (!lovableKey) throw new Error("Nenhum provedor de IA configurado.");
  return callLovable(lovableKey, opts);
}

/** Limpa cercas de código e devolve o JSON parseado (ou null). */
export function parseJsonLoose<T>(raw: string): T | null {
  const cleaned = raw
    .replace(/^```(?:json)?/i, "")
    .replace(/```$/, "")
    .trim();
  try {
    return JSON.parse(cleaned) as T;
  } catch {
    const match = cleaned.match(/\{[\s\S]*\}/);
    if (!match) return null;
    try {
      return JSON.parse(match[0]) as T;
    } catch {
      return null;
    }
  }
}
