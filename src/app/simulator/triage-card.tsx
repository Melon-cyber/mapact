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
    <div className="rounded-xl border-l-4 border-crit bg-crit/5 p-3">
      <p className="font-display text-lg font-semibold text-crit">
        This week is {hours(result.deficitHours)} short, even with full sleep
      </p>
      <p className="mt-1 text-sm text-muted">
        Hours your tasks need before each deadline, against the hours that fit before 22:00:
      </p>
      <table className="mt-2 w-full text-sm">
        <tbody>
          {result.prefixChecks.map((p) => (
            <tr key={p.deadlineDay} className="border-t border-rule/70">
              <th scope="row" className="py-1 text-left font-normal">
                Due by {label(p.deadlineDay)}
              </th>
              <td className="py-1 text-right">
                {hours(p.requiredHours)} needed, {hours(p.capacityHours)} available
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
      <p className="mt-3 font-medium">Smallest cuts that make it fit</p>
      <ul className="mt-1 space-y-1 text-sm">
        {result.recommendedCuts.map((c) => (
          <li key={c.taskId} className="flex flex-wrap justify-between gap-x-3">
            <span>
              {c.taskTitle}: {hours(c.currentHours)} to {hours(c.newHours)}
            </span>
            <span className="text-muted">{CUT_REASON[c.reasonCode]}</span>
          </li>
        ))}
      </ul>
      <button
        type="button"
        onClick={onApplyCuts}
        className="mt-3 w-full rounded-xl bg-night px-4 py-2.5 font-semibold text-sheet hover:bg-night-soft"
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
    <div className="space-y-4">
      {result !== null && !result.feasible && (
        <Proof result={result} dayName={dayName} onApplyCuts={onApplyCuts} />
      )}
      {result?.feasible === true && (
        <p className="rounded-xl border-l-4 border-calm bg-calm/5 p-3 text-sm">
          Everything fits before 22:00 with your sleep protected.
        </p>
      )}
      {triage === null ? (
        <div>
          <p className="text-sm text-muted">
            Get three calm next steps, written only from the numbers on this page.
          </p>
          <button
            type="button"
            onClick={onAskTriage}
            disabled={triageState === "loading"}
            className="mt-2 rounded-xl border border-night px-4 py-2 font-semibold text-night hover:bg-night hover:text-sheet disabled:opacity-60"
          >
            {triageState === "loading" ? "Writing your plan…" : "Write my calm plan"}
          </button>
          {triageState === "error" && (
            <p className="mt-2 text-sm text-crit">
              The plan service did not answer. Check your connection and try again.
            </p>
          )}
        </div>
      ) : (
        <div>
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
