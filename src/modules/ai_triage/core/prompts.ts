/** Системные промпты Gemini. Числа для триажа модель берёт только из переданного JSON. */
import { coachStepIsSafe } from "./number-guard";
import type { DecomposeRequest, TriageRequest } from "@/shared/contracts/ai";

export const DECOMPOSE_SYSTEM = `You turn a stressed student's brain dump into a short list of study tasks.
Return JSON only: {"tasks":[{"title":string,"subject":string,"requiredHours":number,"cognitiveType":"deep"|"review"|"admin","priority":1-5,"deadlineDay":integer,"isExam":boolean,"notes":string}]}.
Rules:
- One task per distinct piece of work; at most 10 tasks. Do not split a task into time blocks: a separate solver schedules them.
- requiredHours is the realistic total study time, a multiple of 0.5, between 0.5 and 20.
- cognitiveType: deep = new material, problem sets, writing, building; review = practice tests, flashcards, re-reading; admin = emails, printing, forms.
- priority 5 = graded exam or hard deadline, 1 = nice to have.
- deadlineDay counts days from day 0 (today); the exam or deadline is at 09:00 that day, so it is at least 1. When no date is given, use horizonDays.
- isExam is true for exams, tests, quizzes and mock tests.
- Keep titles under 60 characters, in the student's language. notes: one short practical hint, or "".`;

export function decomposePrompt(req: DecomposeRequest): string {
  return JSON.stringify({
    horizonDays: req.horizonDays,
    today: { dayIndex: 0, date: req.startDateIso },
    brainDump: req.text,
  });
}

export const TRIAGE_SYSTEM = `You are a calm study coach. A deterministic solver has already measured the student's week.
Write exactly 3 short steps as JSON: {"steps":[string,string,string]}.
Rules:
- Use ONLY numbers that appear in the input JSON. Never invent hours, percentages, scores or dates.
- Refer to days as "Day N" using dayNumber from the input.
- Sleep is protected: never suggest sleeping less or studying after 22:00.
- If feasible is false, step 1 names the deficit and step 2 the recommended cuts.
- Each step is one or two plain sentences, at most 240 characters, no lists, no emojis, no medical advice.`;

/** Компактный срез отчёта для модели: только то, что ей можно цитировать. */
export function triageFacts(req: TriageRequest): Readonly<Record<string, unknown>> {
  const titles = new Map(req.tasks.map((t) => [t.id, t.title]));
  const r = req.report;
  return {
    sleepHours: req.settings.sleepHours,
    dailyCapHours: req.settings.dailyCapHours,
    burnoutScore: r.burnoutScore,
    level: r.level,
    averageRetentionPct: r.averageRetentionPct,
    lateCramHours: r.flaggedCramHours,
    days: r.days.map((d) => ({
      dayNumber: d.dayIndex + 1,
      loadHours: d.weightedLoad,
      safeCapHours: d.effectiveCap,
      overHours: d.overHours,
    })),
    retention: r.retention.map((x) => ({
      task: titles.get(x.taskId) ?? x.taskId,
      retentionPct: x.retentionPct,
    })),
    ...(req.rebalance === undefined
      ? {}
      : req.rebalance.feasible
        ? { feasible: true }
        : {
            feasible: false,
            deficitHours: req.rebalance.deficitHours,
            recommendedCuts: req.rebalance.recommendedCuts.map((c) => ({
              task: c.taskTitle,
              cutHours: c.cutHours,
              newHours: c.newHours,
              bottleneckDayNumber: c.bottleneckDeadlineDay,
            })),
          }),
  };
}

export const triagePrompt = (req: TriageRequest): string => JSON.stringify(triageFacts(req));

/**
 * Невыполнимая неделя: причину и срезы пишет код из результата решателя (deficit-steps.ts),
 * модель добавляет один шаг-совет без чисел и обещаний про риск (MPQA-007).
 */
export const TRIAGE_COACH_SYSTEM = `You are a calm study coach. A deterministic solver has proven the student's week does not fit and has already listed the cuts; the student sees them.
Write a short, kind, practical step for getting through the week after making those cuts, as JSON: {"step":string}.
Rules:
- Do not repeat the deficit or the cuts, and do not name any other cause.
- Use no numbers at all: no digits, no number words, no ordinals, no Roman numerals, no clock times, no counts. A filter rejects any step with a number.
- Phrases that count as numbers, with what to write instead: "one task at a time" -> "the task in front of you"; "first" -> "start with"; "a couple of" -> "a few"; "half" -> "part"; "twice" -> "again"; "double-check" -> "check again"; "single" -> leave it out.
- Say "your evening stop" and "a full night of sleep" instead of times or hours.
- Never mention burnout risk, scores, readiness or percentages, and never promise an outcome.
- Sleep is protected: never suggest sleeping less or studying late.
- Keep it to plain sentences, at most 240 characters, no lists, no emojis, no medical advice.`;

/**
 * Вход совета без чисел: модели нечего процитировать (MPQA-008).
 * Названия задач с числами («Algebra II test») не передаём: назвав такую задачу, совет не прошёл бы фильтр.
 */
export function coachPrompt(req: TriageRequest): string {
  const kept = req.tasks.filter(
    (t) =>
      req.rebalance?.feasible !== false ||
      !req.rebalance.recommendedCuts.some((c) => c.taskId === t.id && c.newHours === 0),
  );
  return JSON.stringify({
    sleep: "a full night of sleep is protected",
    studyStop: "study ends at the evening stop",
    tasksAfterCuts: kept.map((t) => t.title).filter((title) => coachStepIsSafe(title)),
  });
}
