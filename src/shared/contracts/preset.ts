/** Пресет: задачи, занятость, стартовые ползунки и готовое «Before»-расписание (спека 4.7, В7). */
import { z } from "zod";

import { BusyWindowSchema, StudyBlockSchema } from "./plan";
import { SimSettingsSchema } from "./settings";
import { MAX_HORIZON_DAYS, MIN_HORIZON_DAYS, TaskSchema } from "./task";

export const PRESET_IDS = [
  "finals-week-collapse",
  "ielts-sprint-7-days",
  "hackathon-school-crunch",
] as const;
export const PresetIdSchema = z.enum(PRESET_IDS);
export type PresetId = z.infer<typeof PresetIdSchema>;

export const PresetSchema = z
  .object({
    id: PresetIdSchema,
    title: z.string().min(1),
    summary: z.string().min(1),
    horizonDays: z.number().int().min(MIN_HORIZON_DAYS).max(MAX_HORIZON_DAYS),
    tasks: z.array(TaskSchema).readonly(),
    fixedBusyWindows: z.array(BusyWindowSchema).readonly(),
    initialConfig: SimSettingsSchema,
    /** «Before»: план студента со стаками и поздними блоками; «After» строит решатель. */
    initialBlocks: z.array(StudyBlockSchema).readonly(),
  })
  .strict()
  .readonly();
export type Preset = z.infer<typeof PresetSchema>;
