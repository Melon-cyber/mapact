/** Контракты /api/decompose и /api/triage (спека 2, AC-6). HTTP 200 и при fallback. */
import { z } from "zod";

import { IsoDateSchema } from "./plan";
import { RebalanceResultSchema } from "./rebalance";
import { BurnoutReportSchema } from "./report";
import { SimSettingsSchema } from "./settings";
import { MAX_HORIZON_DAYS, MIN_HORIZON_DAYS, TaskInputSchema, TaskSchema } from "./task";

export const AI_MODES = ["gemini", "fallback"] as const;
export const AiModeSchema = z.enum(AI_MODES);
export type AiMode = z.infer<typeof AiModeSchema>;

export const MAX_BRAIN_DUMP_CHARS = 2000;
export const MAX_DECOMPOSED_TASKS = 10;

export const DecomposeRequestSchema = z
  .object({
    text: z.string().trim().min(3).max(MAX_BRAIN_DUMP_CHARS),
    horizonDays: z.number().int().min(MIN_HORIZON_DAYS).max(MAX_HORIZON_DAYS),
    /** День 0 плана: нужен, чтобы «by Friday» стало deadlineDay. */
    startDateIso: IsoDateSchema,
  })
  .strict()
  .readonly();
export type DecomposeRequest = z.infer<typeof DecomposeRequestSchema>;

export const DecomposeResponseSchema = z
  .object({
    aiMode: AiModeSchema,
    tasks: z.array(TaskInputSchema).max(MAX_DECOMPOSED_TASKS).readonly(),
  })
  .strict()
  .readonly();
export type DecomposeResponse = z.infer<typeof DecomposeResponseSchema>;

export const TriageRequestSchema = z
  .object({
    settings: SimSettingsSchema,
    tasks: z.array(TaskSchema).max(24).readonly(),
    report: BurnoutReportSchema,
    rebalance: RebalanceResultSchema.optional(),
  })
  .strict()
  .readonly();
export type TriageRequest = z.infer<typeof TriageRequestSchema>;

export const TRIAGE_STEP_MAX_CHARS = 280;
export const TriageResponseSchema = z
  .object({
    aiMode: AiModeSchema,
    steps: z.tuple([z.string(), z.string(), z.string()]).readonly(),
  })
  .strict()
  .readonly();
export type TriageResponse = z.infer<typeof TriageResponseSchema>;
