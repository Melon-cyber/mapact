/** Ползунки «Что если» (спека 1.3) и окна хронотипа (спека 4.7). */
import { z } from "zod";

import { halfHours } from "./task";

export const SLEEP_RANGE = { min: 5.0, max: 9.5, step: 0.5 } as const;
export const DAILY_CAP_RANGE = { min: 2.0, max: 7.0, step: 0.5 } as const;
/** Сон, который защищает кнопка «Protect Sleep & Rebalance». */
export const PROTECTED_SLEEP_HOURS = 8.0;

export const CHRONOTYPES = ["morning", "balanced", "night_owl"] as const;
export const ChronotypeSchema = z.enum(CHRONOTYPES);
export type Chronotype = z.infer<typeof ChronotypeSchema>;

/** Приоритетные окна хронотипа в минутах от 00:00; не жёсткий запрет (спека 4.7, В4). */
export const CHRONOTYPE_WINDOWS: Readonly<
  Record<Chronotype, Readonly<{ startMinute: number; endMinute: number }>>
> = {
  morning: { startMinute: 7 * 60, endMinute: 11 * 60 + 30 },
  balanced: { startMinute: 15 * 60, endMinute: 20 * 60 + 30 },
  night_owl: { startMinute: 17 * 60, endMinute: 21 * 60 + 30 },
};

/** Учебный день: свободные интервалы [07:00, 22:00] минус занятость (спека 4.7). */
export const STUDY_DAY = { startMinute: 7 * 60, endMinute: 22 * 60 } as const;
/** Экзамен/дедлайн наступает в 09:00 дня deadlineDay (спека 4.2). */
export const DEADLINE_MINUTE = 9 * 60;

export const SimSettingsSchema = z
  .object({
    sleepHours: halfHours(SLEEP_RANGE.min, SLEEP_RANGE.max),
    dailyCapHours: halfHours(DAILY_CAP_RANGE.min, DAILY_CAP_RANGE.max),
    chronotype: ChronotypeSchema,
  })
  .strict()
  .readonly();
export type SimSettings = z.infer<typeof SimSettingsSchema>;
