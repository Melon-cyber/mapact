/**
 * Детерминированный разбор brain dump без LLM: части текста → задачи по словарю.
 * «IELTS Writing Task 2 + 2 mock tests + physics quiz by Friday» → 3 задачи с дедлайнами.
 */
import { MAX_DECOMPOSED_TASKS } from "@/shared/contracts/ai";
import type { CognitiveType, TaskInput } from "@/shared/contracts/task";
import { weekdayOf } from "@/shared/time";

const WEEKDAYS = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"] as const;
/** Названия дней недели (полные и короткие), по индексу getUTCDay. */
const WEEKDAY_PATTERNS: readonly RegExp[] = [
  /\b(sunday|sun)\b/,
  /\b(monday|mon)\b/,
  /\b(tuesday|tue|tues)\b/,
  /\b(wednesday|wed)\b/,
  /\b(thursday|thu|thurs)\b/,
  /\b(friday|fri)\b/,
  /\b(saturday|sat)\b/,
];

const SUBJECTS: readonly (readonly [RegExp, string])[] = [
  [/\bielts\b/i, "IELTS"],
  [/\b(sat|act)\b/i, "SAT/ACT"],
  [/\bcalc(ulus)?\b/i, "Calculus"],
  [/\balgebra\b/i, "Algebra"],
  [/\b(math|maths|geometry|statistics)\b/i, "Math"],
  [/\bphysics\b/i, "Physics"],
  [/\bchem(istry)?\b/i, "Chemistry"],
  [/\bbio(logy)?\b/i, "Biology"],
  [/\bhistory\b/i, "History"],
  [/\b(english|literature|essay)\b/i, "English"],
  [/\b(code|coding|hackathon|app|project)\b/i, "Project"],
];

const EXAM = /\b(exam|test|quiz|final|midterm|mock)s?\b/i;
const DEEP = /\b(essay|write|writing|project|build|problem|lab|report|code|coding|research)\b/i;
const ADMIN = /\b(email|print|form|register|book|submit|sign|buy|pay)\b/i;

type Draft = Readonly<{ text: string; deadlineDay: number | undefined }>;

/** «by friday» / «tomorrow» / «in 3 days» → deadlineDay относительно дня 0. */
function deadlineOf(text: string, startDateIso: string, horizonDays: number): number | undefined {
  const lower = text.toLowerCase();
  const clampDay = (d: number): number => Math.min(horizonDays, Math.max(1, d));
  if (/\btomorrow\b/.test(lower)) return 1;
  const inDays = /\bin (\d) days?\b/.exec(lower);
  if (inDays?.[1] !== undefined) return clampDay(Number(inDays[1]));
  const today = WEEKDAYS.findIndex((w) => w === weekdayOf(startDateIso).toLowerCase());
  const named = WEEKDAY_PATTERNS.findIndex((re) => re.test(lower));
  if (named < 0 || today < 0) return undefined;
  const ahead = (named - today + 7) % 7;
  return clampDay(ahead === 0 ? 7 : ahead);
}

function hoursOf(text: string, kind: CognitiveType, isExam: boolean, count: number): number {
  const hours = /(\d+\.?\d*)\s*(h|hrs?|hours?)\b/i.exec(text);
  const minutes = /(\d+)\s*(m|mins?|minutes?)\b/i.exec(text);
  const raw =
    hours?.[1] !== undefined
      ? Number(hours[1])
      : minutes?.[1] !== undefined
        ? Number(minutes[1]) / 60
        : isExam
          ? Math.max(4, count * 1.5)
          : kind === "deep"
            ? 3
            : kind === "review"
              ? 2
              : 0.5;
  return Math.min(20, Math.max(0.5, Math.round(raw * 2) / 2));
}

const sentenceCase = (s: string): string => (s === "" ? s : s.charAt(0).toUpperCase() + s.slice(1));

const subjectOf = (text: string): string | undefined => SUBJECTS.find(([re]) => re.test(text))?.[1];

function toTask(draft: Draft, subject: string, fallbackDeadline: number): TaskInput {
  const isExam = EXAM.test(draft.text);
  const kind: CognitiveType = ADMIN.test(draft.text)
    ? "admin"
    : DEEP.test(draft.text)
      ? "deep"
      : isExam
        ? "deep"
        : "review";
  const count = Number(/^(\d)\s+\D/.exec(draft.text)?.[1] ?? "1");
  const title = sentenceCase(
    draft.text
      .replace(/\b(by|before|on|due)\s+\w+day\b|\btomorrow\b|\bin \d days?\b/gi, "")
      .replace(/\s+/g, " ")
      .trim(),
  );
  return {
    title: (title === "" ? subject : title).slice(0, 80),
    subject: subject.slice(0, 40),
    requiredHours: hoursOf(draft.text, kind, isExam, count),
    cognitiveType: kind,
    priority: isExam ? 5 : kind === "deep" ? 4 : kind === "review" ? 3 : 2,
    deadlineDay: draft.deadlineDay ?? fallbackDeadline,
    isExam,
  };
}

export function fallbackDecompose(
  text: string,
  horizonDays: number,
  startDateIso: string,
): readonly TaskInput[] {
  const parts = text
    .split(/\n|;|,|\+|•|\band\b|\balso\b/i)
    .map((p) => p.replace(/^\s*(?:[-*]|\d+[.)])\s*/, "").trim())
    .filter((p) => /[a-z]/i.test(p) && p.length >= 3);
  const drafts: readonly Draft[] = parts.map((p) => ({
    text: p,
    deadlineDay: deadlineOf(p, startDateIso, horizonDays),
  }));
  // Дата в конце списка («… by Friday») относится ко всем частям без своей даты.
  const shared = drafts.at(-1)?.deadlineDay ?? horizonDays;
  // Часть без предмета («2 mock tests») наследует предмет предыдущей части («IELTS Writing»).
  const subjects = drafts.reduce<readonly string[]>(
    (acc, d) => [...acc, subjectOf(d.text) ?? acc.at(-1) ?? "General"],
    [],
  );
  return drafts
    .slice(0, MAX_DECOMPOSED_TASKS)
    .map((d, i) => toTask(d, subjects[i] ?? "General", shared));
}
