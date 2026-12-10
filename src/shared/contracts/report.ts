/**
 * Отчёт симуляции burnout_engine.simulate (спека 4.3–4.6). Причины — коды с числами,
 * готовые фразы собирает UI: движок не пишет текст и ничего не выдумывает.
 */
import { z } from "zod";

import { TaskIdSchema } from "./task";

export const BURNOUT_LEVELS = ["SAFE", "STRAINED", "CRITICAL"] as const;
export const BurnoutLevelSchema = z.enum(BURNOUT_LEVELS);
export type BurnoutLevel = z.infer<typeof BurnoutLevelSchema>;

const hours = z.number().min(0);
const pct = z.number().int().min(0).max(100);

/** Часы блоков по частям суток: утро 07–12, день 12–17, вечер 17–22, ночь — остальное. */
export const DayPartsSchema = z
  .object({ morning: hours, afternoon: hours, evening: hours, night: hours })
  .strict()
  .readonly();
export type DayParts = z.infer<typeof DayPartsSchema>;

export const DayLoadSchema = z
  .object({
    dayIndex: z.number().int().min(0),
    scheduledHours: hours,
    /** Σ часов × вес типа + switchTax. */
    weightedLoad: hours,
    switchTax: hours,
    sleepDebt: hours,
    efficiency: z.number().min(0.5).max(1),
    effectiveCap: hours,
    overHours: hours,
    byPart: DayPartsSchema,
  })
  .strict()
  .readonly();
export type DayLoad = z.infer<typeof DayLoadSchema>;

export const RetentionItemSchema = z
  .object({
    taskId: TaskIdSchema,
    retentionPct: pct,
    /** Число разных дней с блоками задачи (m в спеке 4.6). */
    studyDays: z.number().int().min(0),
    /** Покрытие объёма 0..1 с учётом КПД сна. */
    coverage: z.number().min(0).max(1),
  })
  .strict()
  .readonly();
export type RetentionItem = z.infer<typeof RetentionItemSchema>;

export const REASON_CODES = [
  "day_over_cap",
  "sleep_debt",
  "context_switching",
  "late_night_block",
  "last_minute_cram",
  "task_unscheduled",
  "task_undercovered",
] as const;
export const ReasonCodeSchema = z.enum(REASON_CODES);
export type ReasonCode = z.infer<typeof ReasonCodeSchema>;

export const ReasonSchema = z
  .object({
    code: ReasonCodeSchema,
    dayIndex: z.number().int().min(0).optional(),
    hours: hours.optional(),
    taskId: TaskIdSchema.optional(),
  })
  .strict()
  .readonly();
export type Reason = z.infer<typeof ReasonSchema>;

export const BurnoutReportSchema = z
  .object({
    burnoutScore: pct,
    level: BurnoutLevelSchema,
    penalties: z
      .object({
        overload: z.number().min(0).max(50),
        sleep: z.number().min(0).max(30),
        cram: z.number().min(0).max(20),
      })
      .strict()
      .readonly(),
    totalScheduledHours: hours,
    days: z.array(DayLoadSchema).readonly(),
    retention: z.array(RetentionItemSchema).readonly(),
    averageRetentionPct: pct,
    /** Блоки, помеченные как зубрёжка (окно накануне экзамена или после 22:00). */
    cramBlockIds: z.array(z.string()).readonly(),
    flaggedCramHours: hours,
    reasons: z.array(ReasonSchema).max(40).readonly(),
  })
  .strict()
  .readonly();
export type BurnoutReport = z.infer<typeof BurnoutReportSchema>;
