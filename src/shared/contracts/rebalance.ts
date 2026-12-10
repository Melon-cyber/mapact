/**
 * Результат burnout_engine.rebalance (спека 4.7): безопасный план или доказательство
 * невыполнимости с ранжированным списком сокращений (Д4, Д5).
 */
import { z } from "zod";

import { PlanSchema } from "./plan";
import { TaskIdSchema } from "./task";

export const CUT_REASON_CODES = [
  "lowest_priority_in_bottleneck",
  "admin_task_first",
  "review_before_deep",
  "oversized_scope_in_bottleneck",
] as const;
export const CutReasonCodeSchema = z.enum(CUT_REASON_CODES);
export type CutReasonCode = z.infer<typeof CutReasonCodeSchema>;

const hours = z.number().min(0);

export const CutSchema = z
  .object({
    taskId: TaskIdSchema,
    taskTitle: z.string().min(1).max(80),
    priority: z.number().int().min(1).max(5),
    currentHours: hours,
    cutHours: z.number().min(0.5).multipleOf(0.5),
    newHours: hours,
    bottleneckDeadlineDay: z.number().int().min(0),
    reasonCode: CutReasonCodeSchema,
  })
  .strict()
  .readonly();
export type Cut = z.infer<typeof CutSchema>;

/** Строка доказательства: префикс дедлайнов до дня D против ёмкости дней 0..D-1. */
export const PrefixCheckSchema = z
  .object({
    deadlineDay: z.number().int().min(0),
    requiredHours: hours,
    capacityHours: hours,
    deficitHours: hours,
  })
  .strict()
  .readonly();
export type PrefixCheck = z.infer<typeof PrefixCheckSchema>;

export const RebalanceResultSchema = z.discriminatedUnion("feasible", [
  z
    .object({
      feasible: z.literal(true),
      plan: PlanSchema,
      /** solverDayCapacity_d по дням горизонта, часы. */
      capacityByDay: z.array(hours).readonly(),
    })
    .strict()
    .readonly(),
  z
    .object({
      feasible: z.literal(false),
      deficitHours: z.number().min(0.5).multipleOf(0.5),
      recommendedCuts: z.array(CutSchema).min(1).readonly(),
      prefixChecks: z.array(PrefixCheckSchema).readonly(),
      capacityByDay: z.array(hours).readonly(),
      /** Лучший план в пределах ёмкости: часть часов не поместилась. */
      partialPlan: PlanSchema,
    })
    .strict()
    .readonly(),
]);
export type RebalanceResult = z.infer<typeof RebalanceResultSchema>;
