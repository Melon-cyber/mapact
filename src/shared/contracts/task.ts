/**
 * Задачи студента: ввод пользователя и ответ /api/decompose (TaskInput), задача плана (Task).
 * Спека 0001, раздел 4.2 и Д1/Д6: deadlineDay >= 1, isExam, часы с шагом 0.5.
 */
import { z } from "zod";

export const MIN_HORIZON_DAYS = 3;
export const MAX_HORIZON_DAYS = 7;
export const MAX_TASKS = 24;

export const COGNITIVE_TYPES = ["deep", "review", "admin"] as const;
export const CognitiveTypeSchema = z.enum(COGNITIVE_TYPES);
export type CognitiveType = z.infer<typeof CognitiveTypeSchema>;

/** Веса когнитивной интенсивности (спека 4.1) — данные контракта, их использует движок и UI. */
export const COGNITIVE_WEIGHTS: Readonly<Record<CognitiveType, number>> = {
  deep: 1.0,
  review: 0.65,
  admin: 0.35,
};

/** Число в диапазоне с шагом 0.5 (часы). */
export const halfHours = (min: number, max: number) => z.number().min(min).max(max).multipleOf(0.5);

export const TaskInputSchema = z
  .object({
    title: z.string().trim().min(1).max(80),
    subject: z.string().trim().min(1).max(40),
    requiredHours: halfHours(0.5, 40),
    cognitiveType: CognitiveTypeSchema,
    priority: z.number().int().min(1).max(5),
    /** День экзамена/дедлайна: наступает в 09:00 этого дня, 1..horizonDays. */
    deadlineDay: z.number().int().min(1).max(MAX_HORIZON_DAYS),
    isExam: z.boolean(),
    notes: z.string().trim().max(240).optional(),
  })
  .strict()
  .readonly();
export type TaskInput = z.infer<typeof TaskInputSchema>;

export const TaskIdSchema = z
  .string()
  .min(1)
  .max(40)
  .regex(/^[a-z0-9-]+$/);

export const TaskSchema = z
  .object({ ...TaskInputSchema.unwrap().shape, id: TaskIdSchema })
  .strict()
  .readonly();
export type Task = z.infer<typeof TaskSchema>;
