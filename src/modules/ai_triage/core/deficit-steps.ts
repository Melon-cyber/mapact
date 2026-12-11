/**
 * Шаги триажа для невыполнимой недели — только из структурированного результата решателя (MPQA-007).
 * Причина — префикс дедлайнов с наибольшим дефицитом, срезы — весь список recommendedCuts.
 * Модель эти шаги не пишет: она могла назвать не то узкое место или пропустить срез.
 */
import { TRIAGE_STEP_MAX_CHARS } from "@/shared/contracts/ai";
import type { Cut, PrefixCheck } from "@/shared/contracts/rebalance";

const h = (x: number): string => `${String(Math.round(x * 10) / 10)} h`;
const sum = (xs: readonly number[]): number => xs.reduce((a, b) => a + b, 0);

/** Где неделя упирается: «before the deadline on Day N» или вся неделя для последнего префикса. */
function stretch(check: PrefixCheck, horizonDays: number): string {
  return check.deadlineDay >= horizonDays
    ? "Over the whole week"
    : `Before the deadline on Day ${String(check.deadlineDay + 1)}`;
}

export function deficitCauseStep(
  prefixChecks: readonly PrefixCheck[],
  deficitHours: number,
  sleepHours: number,
  horizonDays: number,
): string {
  // Узкое место — префикс с наибольшим дефицитом: именно он задаёт deficitHours.
  const bottleneck = prefixChecks
    .filter((c) => c.deficitHours > 0)
    .reduce<PrefixCheck | undefined>(
      (best, c) => (best === undefined || c.deficitHours > best.deficitHours ? c : best),
      undefined,
    );
  const where =
    bottleneck === undefined
      ? `The week is ${h(deficitHours)} short`
      : `${stretch(bottleneck, horizonDays)} your tasks need ${h(bottleneck.requiredHours)}, but only ${h(bottleneck.capacityHours)} fit before 22:00`;
  return `${where}, even with ${h(sleepHours)} of sleep. That is ${h(deficitHours)} too much, so the fix is less scope, not less sleep.`;
}

/** Все срезы; если строка не помещается в лимит шага, хвост сводится к «and N more», сумма — всегда полная. */
export function cutsStep(cuts: readonly Cut[]): string {
  if (cuts.length === 0)
    return "Shorten or drop your lowest-priority task, then rebalance again to see the new risk.";
  const total = h(sum(cuts.map((c) => c.cutHours)));
  const head = `Cut ${total} in total: `;
  const tail = ". Then rebalance again to see the new risk.";
  const items = cuts.map((c) => `${c.taskTitle} by ${h(c.cutHours)}`);
  const fits = (n: number): string => {
    const rest = items.length - n;
    if (n === 0) return `the ${String(rest)} cuts listed above`;
    const listed = items.slice(0, n).join(", ");
    return rest === 0 ? listed : `${listed} and ${String(rest)} more listed above`;
  };
  const count =
    [...Array(items.length + 1).keys()]
      .reverse()
      .find((n) => (head + fits(n) + tail).length <= TRIAGE_STEP_MAX_CHARS) ?? 0;
  return head + fits(count) + tail;
}
