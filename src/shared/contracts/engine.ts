/**
 * Публичный интерфейс burnout_engine (ADR 0003). Реализует ChatGPT в src/modules/burnout_engine/;
 * UI, ai_triage и роуты зависят только от этих сигнатур. Все функции чистые и детерминированные.
 */
import type { Plan } from "./plan";
import type { Cut, RebalanceResult } from "./rebalance";
import type { BurnoutReport } from "./report";
import type { SimSettings } from "./settings";

export type Simulate = (plan: Plan, settings: SimSettings) => BurnoutReport;
export type Rebalance = (plan: Plan, settings: SimSettings) => RebalanceResult;
/** Урезает requiredHours задач и убирает лишние блоки; задачи с newHours = 0 удаляются. */
export type ApplyCuts = (plan: Plan, cuts: readonly Cut[]) => Plan;
/** RFC 5545: плавающее время, CRLF, экранирование, детерминированные UID. */
export type ExportIcs = (plan: Plan, options: Readonly<{ calendarName: string }>) => string;

export type BurnoutEngine = Readonly<{
  simulate: Simulate;
  rebalance: Rebalance;
  applyCuts: ApplyCuts;
  exportIcs: ExportIcs;
}>;
