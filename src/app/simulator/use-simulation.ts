"use client";

/** Пересчёт отчёта движком на клиенте с замером времени (спека: < 10 мс, без сети). */
import { useMemo } from "react";

import { simulate } from "@/modules/burnout_engine";
import type { Plan } from "@/shared/contracts/plan";
import type { BurnoutReport } from "@/shared/contracts/report";
import type { SimSettings } from "@/shared/contracts/settings";

export type Simulation = Readonly<{ report: BurnoutReport; elapsedMs: number }>;

/**
 * Замер вынесен из тела хука: отчёт детерминирован, а время — только подпись для судей
 * («Recalculated in 0.4 ms»), на состояние оно не влияет.
 */
function timedSimulate(plan: Plan, settings: SimSettings): Simulation {
  const started = performance.now();
  const report = simulate(plan, settings);
  return { report, elapsedMs: performance.now() - started };
}

export function useSimulation(plan: Plan, settings: SimSettings): Simulation {
  return useMemo(() => timedSimulate(plan, settings), [plan, settings]);
}
