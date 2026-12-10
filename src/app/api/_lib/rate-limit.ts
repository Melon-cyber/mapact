/**
 * Лимит запросов к Gemini на экземпляр сервера: скользящее окно по клиенту.
 * Состояние в памяти процесса — осознанно (Vercel Hobby, бесплатная квота); при превышении
 * роут не падает, а отвечает детерминированным fallback.
 */
export type RateLimiter = (clientId: string, nowMs: number) => boolean;

export function createRateLimiter(max: number, windowMs: number): RateLimiter {
  const hits = new Map<string, number[]>();
  return (clientId, nowMs) => {
    const recent = (hits.get(clientId) ?? []).filter((t) => nowMs - t < windowMs);
    const allowed = recent.length < max;
    hits.set(clientId, allowed ? [...recent, nowMs] : recent);
    if (hits.size > 5_000) hits.clear();
    return allowed;
  };
}
