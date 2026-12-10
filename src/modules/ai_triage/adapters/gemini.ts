/**
 * Адаптер Gemini (REST generateContent). Ключ, модели, fetch и таймаут приходят аргументами.
 * Модели пробуются по очереди: при 429 / 404 / 5xx / таймауте — следующая; при 400/401/403 — стоп.
 * Ключ уходит только в заголовке x-goog-api-key и никогда не логируется.
 */
import { z } from "zod";

const ENDPOINT = "https://generativelanguage.googleapis.com/v1beta/models";

export type GeminiDeps = Readonly<{
  fetch: typeof fetch;
  apiKey: string;
  models: readonly string[];
  timeoutMs: number;
}>;

export type GeminiRequest = Readonly<{ system: string; prompt: string; temperature: number }>;

export type GeminiFailure =
  "rate_limited" | "not_found" | "server_error" | "rejected" | "timeout" | "network" | "empty";

export type GeminiOutcome =
  | Readonly<{ ok: true; text: string; model: string }>
  | Readonly<{ ok: false; reason: GeminiFailure }>;

const ResponseSchema = z.object({
  candidates: z
    .array(
      z.object({
        content: z
          .object({
            parts: z.array(
              z.object({ text: z.string().optional(), thought: z.boolean().optional() }),
            ),
          })
          .optional(),
      }),
    )
    .optional(),
});

function failureOf(status: number): GeminiFailure {
  if (status === 429) return "rate_limited";
  if (status === 404) return "not_found";
  if (status >= 500) return "server_error";
  return "rejected";
}

const RETRYABLE: ReadonlySet<GeminiFailure> = new Set([
  "rate_limited",
  "not_found",
  "server_error",
  "timeout",
  "network",
  "empty",
]);

/**
 * Модели Gemini 3.x по умолчанию долго «думают» (замер 2026-12-05: ~1300 токенов, 9 с на финал);
 * thinkingLevel "low" даёт тот же валидный JSON за ~3,5 с. Другим моделям параметр не передаём.
 */
export function thinkingFor(
  model: string,
): Readonly<{ thinkingConfig?: { thinkingLevel: "low" } }> {
  return model.startsWith("gemini-3") ? { thinkingConfig: { thinkingLevel: "low" } } : {};
}

async function callModel(
  deps: GeminiDeps,
  model: string,
  req: GeminiRequest,
): Promise<GeminiOutcome> {
  try {
    const response = await deps.fetch(`${ENDPOINT}/${encodeURIComponent(model)}:generateContent`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": deps.apiKey },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: req.system }] },
        contents: [{ role: "user", parts: [{ text: req.prompt }] }],
        generationConfig: {
          responseMimeType: "application/json",
          temperature: req.temperature,
          maxOutputTokens: 2048,
          ...thinkingFor(model),
        },
      }),
      signal: AbortSignal.timeout(deps.timeoutMs),
    });
    if (!response.ok) return { ok: false, reason: failureOf(response.status) };
    const parsed = ResponseSchema.safeParse(await response.json());
    const parts = parsed.success ? (parsed.data.candidates?.[0]?.content?.parts ?? []) : [];
    const text = parts
      .filter((part) => part.thought !== true)
      .map((part) => part.text ?? "")
      .join("")
      .trim();
    return text === "" ? { ok: false, reason: "empty" } : { ok: true, text, model };
  } catch (error) {
    const timedOut = error instanceof DOMException && error.name === "TimeoutError";
    return { ok: false, reason: timedOut ? "timeout" : "network" };
  }
}

export async function generateJson(deps: GeminiDeps, req: GeminiRequest): Promise<GeminiOutcome> {
  const tryFrom = async (index: number, last: GeminiFailure): Promise<GeminiOutcome> => {
    const model = deps.models[index];
    if (model === undefined) return { ok: false, reason: last };
    const outcome = await callModel(deps, model, req);
    if (outcome.ok || !RETRYABLE.has(outcome.reason)) return outcome;
    return tryFrom(index + 1, outcome.reason);
  };
  return tryFrom(0, "empty");
}

/** Клиент для сервиса: текст ответа или undefined (тогда сработает детерминированный fallback). */
export function createGeminiClient(
  deps: GeminiDeps,
  onFailure: (reason: GeminiFailure) => void = () => undefined,
): (req: GeminiRequest) => Promise<string | undefined> {
  return async (req) => {
    const outcome = await generateJson(deps, req);
    if (outcome.ok) return outcome.text;
    onFailure(outcome.reason);
    return undefined;
  };
}
