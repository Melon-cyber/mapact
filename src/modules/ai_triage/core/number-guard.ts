/**
 * Защита от выдуманных чисел: каждое число в тексте триажа должно встречаться в фактах,
 * переданных модели (или быть днём/часом из разрешённого набора). Иначе — fallback.
 */

/** Все числа из вложенного JSON фактов (рекурсивно), округлённые до 0.1. */
export function numbersIn(value: unknown): ReadonlySet<number> {
  const walk = (v: unknown): readonly number[] => {
    if (typeof v === "number") return [v];
    if (Array.isArray(v)) return v.flatMap(walk);
    if (v !== null && typeof v === "object") return Object.values(v).flatMap(walk);
    return [];
  };
  return new Set(walk(value).map(norm));
}

const norm = (n: number): number => Math.round(n * 10) / 10;

/** Числа, которые всегда можно упоминать: 22:00 (граница вечера), 3 шага, 0. */
const ALWAYS_ALLOWED: readonly number[] = [0, 1, 2, 3, 22];

/** Числа в тексте: "4.5", "22:00" → 22 и 0, "85%" → 85. */
export function numbersInText(text: string): readonly number[] {
  return (text.match(/\d+\.?\d*/g) ?? []).map(Number).map(norm);
}

export function onlyKnownNumbers(texts: readonly string[], facts: unknown): boolean {
  const known = new Set([...numbersIn(facts), ...ALWAYS_ALLOWED]);
  return texts.every((t) => numbersInText(t).every((n) => known.has(n)));
}

/** Слова-обещания про исход: в совете для невыполнимой недели их быть не должно (MPQA-007). */
const OUTCOME_CLAIM = /\b(risk|score|readiness|ready|guarantee[sd]?|percent)\b|%/i;

/** Совет без чисел, кроме часов сна и 22:00, и без обещаний про риск или готовность. */
export function coachStepIsSafe(step: string, sleepHours: number): boolean {
  const allowed = new Set([norm(sleepHours), 22, 0]);
  return !OUTCOME_CLAIM.test(step) && numbersInText(step).every((n) => allowed.has(n));
}
