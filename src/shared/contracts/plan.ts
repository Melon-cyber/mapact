/**
 * План недели: задачи, учебные блоки и фиксированная занятость (школа, работа).
 * Время — минуты от 00:00 дня dayIndex (0 = startDateIso). Дата старта передаётся явно:
 * движок не знает «сегодня».
 */
import { z } from "zod";

import { MAX_HORIZON_DAYS, MAX_TASKS, MIN_HORIZON_DAYS, TaskIdSchema, TaskSchema } from "./task";

const MINUTES_PER_DAY = 24 * 60;
export const MIN_BLOCK_MINUTES = 30;
export const MAX_BLOCK_MINUTES = 90;

const dayIndex = z
  .number()
  .int()
  .min(0)
  .max(MAX_HORIZON_DAYS - 1);
const minute = z.number().int().min(0).max(MINUTES_PER_DAY);

export const IsoDateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

/** Учебный блок: 0.5–1.5 ч, начало и длина кратны 30 мин (спека 4.7). */
export const StudyBlockSchema = z
  .object({
    id: z.string().min(1).max(60),
    taskId: TaskIdSchema,
    dayIndex,
    startMinute: minute,
    endMinute: minute,
  })
  .strict()
  .readonly()
  .refine((b) => b.startMinute % 30 === 0 && b.endMinute % 30 === 0, "block_not_on_half_hour")
  .refine((b) => {
    const length = b.endMinute - b.startMinute;
    return length >= MIN_BLOCK_MINUTES && length <= MAX_BLOCK_MINUTES;
  }, "block_length_out_of_range");
export type StudyBlock = z.infer<typeof StudyBlockSchema>;

export const BusyWindowSchema = z
  .object({
    dayIndex,
    startMinute: minute,
    endMinute: minute,
    label: z.string().trim().min(1).max(40),
  })
  .strict()
  .readonly()
  .refine((w) => w.endMinute > w.startMinute, "busy_window_empty");
export type BusyWindow = z.infer<typeof BusyWindowSchema>;

export const PlanSchema = z
  .object({
    startDateIso: IsoDateSchema,
    horizonDays: z.number().int().min(MIN_HORIZON_DAYS).max(MAX_HORIZON_DAYS),
    tasks: z.array(TaskSchema).max(MAX_TASKS).readonly(),
    blocks: z.array(StudyBlockSchema).max(400).readonly(),
    fixedBusyWindows: z.array(BusyWindowSchema).max(80).readonly(),
  })
  .strict()
  .readonly()
  .superRefine((plan, ctx) => {
    const taskIds = new Set(plan.tasks.map((t) => t.id));
    if (taskIds.size !== plan.tasks.length)
      ctx.addIssue({ code: "custom", message: "duplicate_task_id" });
    if (plan.tasks.some((t) => t.deadlineDay > plan.horizonDays))
      ctx.addIssue({ code: "custom", message: "deadline_after_horizon" });
    if (plan.blocks.some((b) => b.dayIndex >= plan.horizonDays || !taskIds.has(b.taskId)))
      ctx.addIssue({ code: "custom", message: "block_outside_plan" });
    if (plan.fixedBusyWindows.some((w) => w.dayIndex >= plan.horizonDays))
      ctx.addIssue({ code: "custom", message: "busy_window_after_horizon" });
  });
export type Plan = z.infer<typeof PlanSchema>;
