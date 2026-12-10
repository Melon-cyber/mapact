/**
 * Настройки сервера из переменных окружения. Функция чистая: окружение передаётся аргументом.
 * Только для серверного кода (роуты app/api): ключ Gemini никогда не уходит в браузер.
 */
export type Settings = Readonly<{
  geminiApiKey: string | undefined;
  /** Модели по порядку: основная, затем запасная (при 429, 404, 5xx, таймауте). */
  geminiModels: readonly string[];
  aiTimeoutMs: number;
}>;

// Имена моделей сверены по списку моделей API 2026-12-05 (MaSpar); при устаревании — задать через env.
export const DEFAULT_GEMINI_MODEL = "gemini-3.5-flash";
export const DEFAULT_GEMINI_FALLBACK_MODEL = "gemini-3.5-flash-lite";
export const DEFAULT_AI_TIMEOUT_MS = 8_000;

const nonEmpty = (value: string | undefined): string | undefined =>
  value !== undefined && value.trim() !== "" ? value.trim() : undefined;

const positiveInt = (value: string | undefined, fallback: number): number => {
  const parsed = Number(nonEmpty(value));
  return Number.isInteger(parsed) && parsed > 0 ? parsed : fallback;
};

export function loadSettings(environ: Readonly<Record<string, string | undefined>>): Settings {
  const primary = nonEmpty(environ["GEMINI_MODEL"]) ?? DEFAULT_GEMINI_MODEL;
  const secondary = nonEmpty(environ["GEMINI_FALLBACK_MODEL"]) ?? DEFAULT_GEMINI_FALLBACK_MODEL;
  return {
    geminiApiKey: nonEmpty(environ["GEMINI_API_KEY"]),
    geminiModels: primary === secondary ? [primary] : [primary, secondary],
    aiTimeoutMs: positiveInt(environ["AI_TIMEOUT_MS"], DEFAULT_AI_TIMEOUT_MS),
  };
}
