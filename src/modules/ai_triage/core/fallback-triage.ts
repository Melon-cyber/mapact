/** Детерминированный триаж: 3 спокойных шага только из чисел отчёта решателя. */
import type { TriageRequest } from "@/shared/contracts/ai";

import { cutsStep, deficitCauseStep } from "./deficit-steps";

const h = (x: number): string => `${String(Math.round(x * 10) / 10)} h`;

export function fallbackTriage(req: TriageRequest): readonly [string, string, string] {
  const { report, settings, rebalance } = req;
  const titles = new Map(req.tasks.map((t) => [t.id, t.title]));
  const worst = [...report.days].sort((a, b) => b.overHours - a.overHours)[0];
  // Задачи, которые срезы убирают целиком, не советуем повторять (MPQA-007).
  const dropped = new Set(
    rebalance !== undefined && !rebalance.feasible
      ? rebalance.recommendedCuts.filter((c) => c.newHours === 0).map((c) => c.taskId)
      : [],
  );
  const weakest = report.retention
    .filter((r) => !dropped.has(r.taskId))
    .toSorted((a, b) => a.retentionPct - b.retentionPct)[0];

  const infeasible = rebalance !== undefined && !rebalance.feasible ? rebalance : undefined;
  const first =
    infeasible !== undefined
      ? deficitCauseStep(
          infeasible.prefixChecks,
          infeasible.deficitHours,
          settings.sleepHours,
          report.days.length,
        )
      : `Keep ${h(settings.sleepHours)} of sleep fixed and treat it as part of the plan. Your burnout risk is ${String(report.burnoutScore)} out of 100 (${report.level}).`;

  const second =
    infeasible !== undefined
      ? cutsStep(infeasible.recommendedCuts)
      : worst !== undefined && worst.overHours > 0
        ? `Day ${String(worst.dayIndex + 1)} is ${h(worst.overHours)} over your safe load. Move one block from it to a lighter day before it starts.`
        : report.flaggedCramHours > 0
          ? `${h(report.flaggedCramHours)} of study sits in last-minute or late-night slots. Spread it over the earlier days instead.`
          : `No day is over your safe load. Keep each block between 30 and 90 minutes with a short break after it.`;

  const third =
    weakest !== undefined && weakest.retentionPct < 70
      ? `Give ${titles.get(weakest.taskId) ?? "your weakest subject"} (${String(weakest.retentionPct)}% ready) a short review on a separate day, and stop studying by 22:00.`
      : `Stop studying by 22:00 and keep deep work under ${h(settings.dailyCapHours)} a day. Average readiness is ${String(report.averageRetentionPct)}%.`;

  return [first, second, third];
}
