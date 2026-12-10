/** Все тексты интерфейса: фразы из кодов движка собираются здесь, числа берутся из отчёта. */
import type { CutReasonCode } from "@/shared/contracts/rebalance";
import type { BurnoutLevel, Reason } from "@/shared/contracts/report";
import type { Chronotype } from "@/shared/contracts/settings";
import type { CognitiveType } from "@/shared/contracts/task";

export const hours = (x: number): string => `${String(Math.round(x * 10) / 10)} h`;

export const LEVEL_LABEL: Readonly<Record<BurnoutLevel, string>> = {
  SAFE: "Safe",
  STRAINED: "Strained",
  CRITICAL: "Critical",
};

export const LEVEL_HINT: Readonly<Record<BurnoutLevel, string>> = {
  SAFE: "This week fits inside your sleep and focus limits.",
  STRAINED: "Doable, but some days run past what you can focus on.",
  CRITICAL: "This plan borrows from sleep it will not get back.",
};

/** Подпись риска, когда полный объём не помещается: уровень относится только к размещённым блокам. */
export const partialPlanHint = (shortHours: number): string =>
  `Risk of the blocks that fit. ${hours(shortHours)} of your tasks still need cuts.`;

/** SAFE при задачах без блоков: риск низкий потому, что часть работы ещё не стоит в неделе. */
export const unplacedHint = (unplaced: number): string =>
  `Risk of the blocks that are placed. ${hours(unplaced)} of your tasks have no study time yet.`;

export const CHRONOTYPE_LABEL: Readonly<Record<Chronotype, string>> = {
  morning: "Morning",
  balanced: "Balanced",
  night_owl: "Night owl",
};

export const CHRONOTYPE_HINT: Readonly<Record<Chronotype, string>> = {
  morning: "Deep work first: 07:00–11:30",
  balanced: "Afternoon focus: 15:00–20:30",
  night_owl: "Evening focus: 17:00–21:30",
};

export const KIND_LABEL: Readonly<Record<CognitiveType, string>> = {
  deep: "Deep work",
  review: "Review",
  admin: "Admin",
};

export const CUT_REASON: Readonly<Record<CutReasonCode, string>> = {
  lowest_priority_in_bottleneck: "lowest priority in the tight stretch",
  admin_task_first: "admin work goes first",
  review_before_deep: "review trims before deep work",
  oversized_scope_in_bottleneck: "largest scope in the tight stretch",
};

/** Одна строка причины из кода отчёта; dayName даёт «Tue 15» для dayIndex. */
export function reasonText(
  reason: Reason,
  dayName: (dayIndex: number) => string,
  taskTitle: (taskId: string) => string,
): string {
  const day = reason.dayIndex === undefined ? "" : dayName(reason.dayIndex);
  const h = reason.hours === undefined ? "" : hours(reason.hours);
  const task = reason.taskId === undefined ? "" : taskTitle(reason.taskId);
  switch (reason.code) {
    case "day_over_cap":
      return `${day} runs ${h} past your safe focus load.`;
    case "sleep_debt":
      return `Sleep debt builds to ${h} by the end of the week.`;
    case "context_switching":
      return `${day} switches between many subjects, which costs ${h} of focus.`;
    case "late_night_block":
      return `${day} has ${h} of study after 22:00.`;
    case "last_minute_cram":
      return `${task} is mostly crammed into the last day.`;
    case "task_unscheduled":
      return `${task} has no study time yet.`;
    case "task_undercovered":
      return `${task} gets less time than it needs.`;
  }
}

export const DISCLAIMER =
  "MaPact is an educational workload simulator, not a medical tool. If you feel exhausted or unwell for days, talk to someone you trust or a health professional.";
