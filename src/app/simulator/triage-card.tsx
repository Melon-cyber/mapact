/**
 * Карточка триажа: при feasible = false — доказательство нехватки часов по префиксам дедлайнов
 * и список сокращений с кнопкой применения; плюс спокойный план из 3 шагов (Gemini или fallback).
 */
import type { TriageResponse } from "@/shared/contracts/ai";
import type { RebalanceResult } from "@/shared/contracts/rebalance";

import { CUT_REASON, hours } from "./copy";

type Props = Readonly<{
  result: RebalanceResult | null;
  triage: TriageResponse | null;
  triageState: "idle" | "loading" | "error";
  dayName: (dayIndex: number) => string;
  onApplyCuts: () => void;
  onAskTriage: () => void;
}>;

function Proof({
  result,
  dayName,
  onApplyCuts,
}: Readonly<{
  result: Extract<RebalanceResult, { feasible: false }>;
  dayName: (d: number) => string;
  onApplyCuts: () => void;
}>) {
  const label = (d: number): string =>
    d >= result.capacityByDay.length ? "the morning after" : dayName(d);
  return (
    <div className="rounded-2xl bg-crit/[0.06] p-4 ring-1 ring-crit/25 sm:p-5">
      <p className="font-display text-2xl font-semibold text-crit">
        {hours(result.deficitHours)} short, even with full sleep
      </p>
      <p className="mt-1 text-sm text-muted">Needed vs. available before 22:00, by deadline</p>
      <table className="mt-3 w-full text-sm">
        <tbody>
          {result.prefixChecks.map((p) => (
            <tr key={p.deadlineDay} className="border-t border-rule/70">
              <th scope="row" className="py-1 text-left font-normal">
                Due by {label(p.deadlineDay)}
              </th>
              <td className="py-1 text-right whitespace-nowrap text-muted">
                {hours(p.requiredHours)} / {hours(p.capacityHours)}
              </td>
              <td
                className={`w-20 py-1 text-right font-semibold ${p.deficitHours > 0 ? "text-crit" : "text-calm"}`}
              >
                {p.deficitHours > 0 ? `−${hours(p.deficitHours)}` : "fits"}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-4 font-medium">Cuts that make it fit</p>
      <ul className="mt-1 space-y-1 text-sm">
        {result.recommendedCuts.map((c) => (
          <li key={c.taskId} className="flex flex-wrap justify-between gap-x-3">
            <span title={CUT_REASON[c.reasonCode]}>{c.taskTitle}</span>
            <span className="whitespace-nowrap text-muted">
              {hours(c.currentHours)} → {hours(c.newHours)}
            </span>
          </li>
        ))}
      </ul>
      <button
        type="button"
        onClick={onApplyCuts}
        className="mt-4 w-full rounded-2xl bg-night px-4 py-2.5 font-semibold text-sheet hover:bg-night-soft"
      >
        Apply cuts and rebalance
      </button>
    </div>
  );
}

export function TriageCard({
  result,
  triage,
  triageState,
  dayName,
  onApplyCuts,
  onAskTriage,
}: Props) {
  return (
    <div className="space-y-5">
      {result !== null && !result.feasible && (
        <Proof result={result} dayName={dayName} onApplyCuts={onApplyCuts} />
      )}
      {triage === null ? (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className={`text-sm ${result?.feasible === true ? "text-calm" : "text-muted"}`}>
            {result?.feasible === true
              ? "Everything fits before 22:00."
              : result === null
                ? "Three calm next steps from these numbers."
                : "Three calm steps to get through the week."}
          </p>
          <button
            type="button"
            onClick={onAskTriage}
            disabled={triageState === "loading"}
            className="rounded-2xl border border-night px-4 py-2 font-semibold text-night hover:bg-night hover:text-sheet disabled:opacity-60"
          >
            {triageState === "loading" ? "Writing your plan…" : "Write my calm plan"}
          </button>
          {triageState === "error" && (
            <p className="w-full text-sm text-crit">The plan service did not answer. Try again.</p>
          )}
        </div>
      ) : (
        <div>
          {result?.feasible === true && (
            <p className="mb-3 text-sm text-calm">Everything fits before 22:00.</p>
          )}
          <ol className="list-decimal space-y-2 pl-5 text-[15px]">
            {triage.steps.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
          <p className="mt-2 text-xs text-muted">
            {triage.aiMode === "fallback"
              ? "Written offline from the solver's numbers."
              : result?.feasible === false
                ? "Steps 1 and 2 come straight from the solver. Gemini wrote step 3."
                : "Written by Gemini from the solver's numbers."}
          </p>
        </div>
      )}
    </div>
  );
}
