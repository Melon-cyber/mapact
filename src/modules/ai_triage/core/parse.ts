/** Ответ модели → Zod → нормализация. Мусор даёт undefined (тогда сработает fallback). */
import { z } from "zod";

import { MAX_DECOMPOSED_TASKS, TRIAGE_STEP_MAX_CHARS } from "@/shared/contracts/ai";
import { CognitiveTypeSchema, TaskInputSchema, type TaskInput } from "@/shared/contracts/task";

const LooseTaskSchema = z.object({
  title: z.string(),
  subject: z.string().optional(),
  requiredHours: z.number(),
  cognitiveType: CognitiveTypeSchema.catch("review"),
  priority: z.number().optional(),
  deadlineDay: z.number().optional(),
  isExam: z.boolean().optional(),
  notes: z.string().optional(),
});

const clamp = (x: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, x));
const toHalf = (x: number): number => clamp(Math.round(x * 2) / 2, 0.5, 20);

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text.replace(/^```(?:json)?\s*|\s*```$/g, "")) as unknown;
  } catch {
    return undefined;
  }
}

export function parseDecompose(
  text: string,
  horizonDays: number,
): readonly TaskInput[] | undefined {
  const parsed = z.object({ tasks: z.array(z.unknown()) }).safeParse(parseJson(text));
  if (!parsed.success) return undefined;
  const tasks = parsed.data.tasks.flatMap((raw) => {
    const loose = LooseTaskSchema.safeParse(raw);
    if (!loose.success) return [];
    const t = loose.data;
    const notes = t.notes?.trim().slice(0, 240);
    const subject = t.subject?.trim() ?? "";
    const candidate = {
      title: t.title.trim().slice(0, 80),
      subject: (subject === "" ? (t.title.trim().split(/\s+/)[0] ?? "General") : subject).slice(
        0,
        40,
      ),
      requiredHours: toHalf(t.requiredHours),
      cognitiveType: t.cognitiveType,
      priority: clamp(Math.round(t.priority ?? 3), 1, 5),
      deadlineDay: clamp(Math.round(t.deadlineDay ?? horizonDays), 1, horizonDays),
      isExam: t.isExam ?? false,
      ...(notes === undefined || notes === "" ? {} : { notes }),
    };
    const valid = TaskInputSchema.safeParse(candidate);
    return valid.success ? [valid.data] : [];
  });
  return tasks.length === 0 ? undefined : tasks.slice(0, MAX_DECOMPOSED_TASKS);
}

export function parseTriage(text: string): readonly [string, string, string] | undefined {
  const parsed = z
    .object({ steps: z.tuple([z.string(), z.string(), z.string()]) })
    .safeParse(parseJson(text));
  if (!parsed.success) return undefined;
  const steps = parsed.data.steps.map((s) => s.trim());
  if (steps.some((s) => s.length < 8 || s.length > TRIAGE_STEP_MAX_CHARS)) return undefined;
  const [a = "", b = "", c = ""] = steps;
  return [a, b, c];
}

/** Один шаг-совет модели для невыполнимой недели: {"step": string}. */
export function parseCoachStep(text: string): string | undefined {
  const parsed = z.object({ step: z.string() }).safeParse(parseJson(text));
  if (!parsed.success) return undefined;
  const step = parsed.data.step.trim();
  return step.length < 8 || step.length > TRIAGE_STEP_MAX_CHARS ? undefined : step;
}
