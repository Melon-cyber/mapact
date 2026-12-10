/**
 * Точка сборки серверных зависимостей: env → настройки → LLM-клиент ai_triage.
 * Только для роутов app/api: ключ Gemini не покидает сервер (server-only ломает сборку клиентского импорта).
 */
import "server-only";

import { createGeminiClient, type LlmClient, type Report } from "@/modules/ai_triage";
import { loadSettings } from "@/shared/config";

import { clientIdOf } from "./http";
import { createRateLimiter } from "./rate-limit";

export const aiReport: Report = (message) => {
  console.warn(message);
};

// Один лимит на экземпляр: 12 вызовов Gemini за 10 минут на клиента, дальше — fallback.
const allowAi = createRateLimiter(12, 10 * 60_000);

/** LLM-клиент или undefined (нет ключа или клиент исчерпал лимит) — тогда сработает fallback. */
export function aiClientFor(request: Request): LlmClient | undefined {
  const settings = loadSettings(process.env);
  if (settings.geminiApiKey === undefined) return undefined;
  if (!allowAi(clientIdOf(request), Date.now())) {
    aiReport("[ai_triage] rate limit reached for a client; using deterministic fallback");
    return undefined;
  }
  return createGeminiClient(
    {
      fetch,
      apiKey: settings.geminiApiKey,
      models: settings.geminiModels,
      timeoutMs: settings.aiTimeoutMs,
    },
    (reason) => {
      aiReport(`[ai_triage] Gemini unavailable (${reason}); using deterministic fallback`);
    },
  );
}
