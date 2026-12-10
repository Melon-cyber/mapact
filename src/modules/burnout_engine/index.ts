// STUB — заменяется веткой agent/chatgpt/0001-mapact-engine (зона ChatGPT, спека 0001 раздел 4).
// Детерминированная «живая» заглушка, чтобы UI собирался до слияния движка: грубые формулы,
// жадная раскладка вместо EDF + Spaced-Day Diversity, .ics без свёртки строк. Контракт — ADR 0003.
import type {
  ApplyCuts,
  BurnoutEngine,
  ExportIcs,
  Rebalance,
  Simulate,
} from "@/shared/contracts/engine";
import type { Plan, StudyBlock } from "@/shared/contracts/plan";
import type { Cut, CutReasonCode, PrefixCheck } from "@/shared/contracts/rebalance";
import type { BurnoutLevel, DayLoad, Reason, RetentionItem } from "@/shared/contracts/report";
import { CHRONOTYPE_WINDOWS, STUDY_DAY, type SimSettings } from "@/shared/contracts/settings";
import { COGNITIVE_WEIGHTS, type Task } from "@/shared/contracts/task";
import { addDaysIso, roundHalf } from "@/shared/time";

const hoursOf = (b: StudyBlock): number => (b.endMinute - b.startMinute) / 60;
const sum = (xs: readonly number[]): number => xs.reduce((a, x) => a + x, 0);
const clamp = (x: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, x));
const range = (n: number): number[] => Array.from({ length: n }, (_, i) => i);
const r2 = (x: number): number => Math.round(x * 100) / 100;

function sleepSeries(settings: SimSettings, days: number): { debt: number[]; eff: number[] } {
  const deficit = Math.max(0, 8 - settings.sleepHours);
  const debt = range(days).reduce<number[]>(
    (acc, d) => [...acc, (acc[d - 1] ?? 0) * 0.5 + deficit],
    [],
  );
  return { debt, eff: debt.map((x) => clamp(1 - 0.08 * x, 0.5, 1)) };
}

const PARTS = [
  ["morning", 420, 720],
  ["afternoon", 720, 1020],
  ["evening", 1020, 1320],
] as const;
const overlapH = (b: StudyBlock, s: number, e: number): number =>
  Math.max(0, Math.min(b.endMinute, e) - Math.max(b.startMinute, s)) / 60;

const levelOf = (score: number): BurnoutLevel =>
  score >= 70 ? "CRITICAL" : score >= 40 ? "STRAINED" : "SAFE";

const simulate: Simulate = (plan, settings) => {
  const tasks = new Map(plan.tasks.map((t) => [t.id, t]));
  const blocks = plan.blocks.filter((b) => tasks.has(b.taskId));
  const { debt, eff } = sleepSeries(settings, plan.horizonDays);
  const days: DayLoad[] = range(plan.horizonDays).map((d) => {
    const own = blocks.filter((b) => b.dayIndex === d);
    const subjects = new Set(own.map((b) => tasks.get(b.taskId)?.subject));
    const switchTax = subjects.size >= 2 ? Math.min(1.5, (subjects.size - 1) * 0.25) : 0;
    const weighted = sum(
      own.map((b) => hoursOf(b) * COGNITIVE_WEIGHTS[tasks.get(b.taskId)?.cognitiveType ?? "deep"]),
    );
    const effectiveCap = settings.dailyCapHours * (eff[d] ?? 1);
    const [morning, afternoon, evening] = PARTS.map(([, s, e]) =>
      sum(own.map((b) => overlapH(b, s, e))),
    );
    const scheduledHours = sum(own.map(hoursOf));
    const byPart = { morning: morning ?? 0, afternoon: afternoon ?? 0, evening: evening ?? 0 };
    return {
      dayIndex: d,
      scheduledHours,
      weightedLoad: r2(weighted + switchTax),
      switchTax,
      sleepDebt: r2(debt[d] ?? 0),
      efficiency: r2(eff[d] ?? 1),
      effectiveCap: r2(effectiveCap),
      overHours: r2(Math.max(0, weighted + switchTax - effectiveCap)),
      byPart: { ...byPart, night: Math.max(0, scheduledHours - sum(Object.values(byPart))) },
    };
  });
  const overs = days.map((x) => x.overHours);
  const overload = Math.min(
    50,
    Math.max(0, ...overs.map((o) => o ** 1.5 * 12)) + (sum(overs) / days.length) * 8,
  );
  const sleep = Math.min(30, (sum(debt) / days.length) * 7.5);
  const total = sum(blocks.map(hoursOf));
  const cram = new Set<string>(
    blocks.filter((b) => b.endMinute > STUDY_DAY.endMinute).map((b) => b.id),
  );
  for (const task of tasks.values()) {
    const own = blocks.filter((b) => b.taskId === task.id);
    const late = own.filter((b) => b.dayIndex >= task.deadlineDay - 1);
    if (sum(late.map(hoursOf)) > 0.5 * sum(own.map(hoursOf))) late.forEach((b) => cram.add(b.id));
  }
  const flaggedCramHours = sum(blocks.filter((b) => cram.has(b.id)).map(hoursOf));
  const cramPenalty = total === 0 ? 0 : Math.min(20, (flaggedCramHours / total) * 20);
  const score = clamp(Math.round(overload + sleep + cramPenalty), 0, 100);
  const retention: RetentionItem[] = plan.tasks.map((task) => {
    const own = blocks.filter((b) => b.taskId === task.id);
    const studyDays = new Set(own.map((b) => b.dayIndex));
    const coverage = clamp(
      sum(own.map((b) => hoursOf(b) * (eff[b.dayIndex] ?? 1))) / task.requiredHours,
      0,
      1,
    );
    const last = Math.max(-1, ...studyDays);
    const stability = Math.min(14, 1.5 * 1.85 ** Math.max(0, studyDays.size - 1));
    const factor =
      (settings.sleepHours < 6.5 ? 0.88 : 1) *
      Math.exp(-Math.max(0, task.deadlineDay - last) / stability);
    const retentionPct = own.length === 0 ? 0 : Math.round(100 * coverage * factor);
    return { taskId: task.id, retentionPct, studyDays: studyDays.size, coverage: r2(coverage) };
  });
  const weights = sum(plan.tasks.map((t) => t.priority));
  const avg =
    weights === 0
      ? 0
      : sum(retention.map((r, i) => r.retentionPct * (plan.tasks[i]?.priority ?? 0))) / weights;
  const reasons: Reason[] = [
    ...days
      .filter((x) => x.overHours > 0)
      .map((x) => ({ code: "day_over_cap" as const, dayIndex: x.dayIndex, hours: x.overHours })),
    ...(Math.max(...debt) >= 2
      ? [{ code: "sleep_debt" as const, hours: r2(Math.max(...debt)) }]
      : []),
    ...days
      .filter((x) => x.switchTax >= 0.5)
      .map((x) => ({
        code: "context_switching" as const,
        dayIndex: x.dayIndex,
        hours: x.switchTax,
      })),
    ...days
      .filter((x) => x.byPart.night > 0)
      .map((x) => ({
        code: "late_night_block" as const,
        dayIndex: x.dayIndex,
        hours: x.byPart.night,
      })),
    ...retention
      .filter((r) => r.studyDays === 0)
      .map((r) => ({ code: "task_unscheduled" as const, taskId: r.taskId })),
  ];
  return {
    burnoutScore: score,
    level: levelOf(score),
    penalties: { overload: r2(overload), sleep: r2(sleep), cram: r2(cramPenalty) },
    totalScheduledHours: total,
    days,
    retention,
    averageRetentionPct: Math.round(avg),
    cramBlockIds: [...cram],
    flaggedCramHours,
    reasons: reasons.slice(0, 40),
  };
};

/** Свободные 30-минутные слоты дня в [07:00, 22:00] минус занятость. */
function freeSlots(plan: Plan, day: number): number[] {
  const busy = plan.fixedBusyWindows.filter((w) => w.dayIndex === day);
  return range((STUDY_DAY.endMinute - STUDY_DAY.startMinute) / 30)
    .map((i) => STUDY_DAY.startMinute + i * 30)
    .filter((s) => !busy.some((w) => s < w.endMinute && w.startMinute < s + 30));
}

interface Layout {
  blocks: StudyBlock[];
  unplaced: Map<string, number>;
  capacity: number[];
}

function layout(plan: Plan, settings: SimSettings): Layout {
  const { eff } = sleepSeries(settings, plan.horizonDays);
  const win = CHRONOTYPE_WINDOWS[settings.chronotype];
  const inWin = (s: number): number => (s >= win.startMinute && s + 30 <= win.endMinute ? 0 : 1);
  const slots = range(plan.horizonDays).map((d) =>
    freeSlots(plan, d).sort((a, b) => inWin(a) - inWin(b) || a - b),
  );
  const capacity = slots.map((s, d) =>
    Math.min(Math.floor(settings.dailyCapHours * (eff[d] ?? 1) * 2) / 2, s.length / 2),
  );
  const left = [...capacity];
  const placed: StudyBlock[] = [];
  const unplaced = new Map<string, number>();
  const ordered = [...plan.tasks].sort(
    (a, b) => a.deadlineDay - b.deadlineDay || b.priority - a.priority,
  );
  const put = (task: Task, d: number, hours: number): number => {
    const take = Math.min(hours, left[d] ?? 0, 1.5);
    const daySlots = slots[d] ?? [];
    const chosen = daySlots.splice(0, take * 2).sort((a, b) => a - b);
    left[d] = (left[d] ?? 0) - take;
    chosen.forEach((s) =>
      placed.push({
        id: `${task.id}-r${String(d)}-${String(s)}`,
        taskId: task.id,
        dayIndex: d,
        startMinute: s,
        endMinute: s + 30,
      }),
    );
    return take;
  };
  for (const task of ordered) {
    const days = range(Math.min(task.deadlineDay, plan.horizonDays));
    const share = roundHalf(Math.ceil((task.requiredHours / Math.max(1, days.length)) * 2) / 2);
    let remaining = task.requiredHours;
    for (const d of days) remaining -= put(task, d, Math.min(share, remaining));
    for (const d of days)
      while (remaining > 0 && (left[d] ?? 0) > 0) {
        const t = put(task, d, remaining);
        if (t === 0) break;
        remaining -= t;
      }
    if (remaining > 0) unplaced.set(task.id, remaining);
  }
  return { blocks: merge(placed), unplaced, capacity };
}

/** Соседние 30-минутные куски одной задачи склеиваются в блоки до 90 минут. */
function merge(pieces: readonly StudyBlock[]): StudyBlock[] {
  const sorted = [...pieces].sort(
    (a, b) => a.dayIndex - b.dayIndex || a.startMinute - b.startMinute,
  );
  return sorted.reduce<StudyBlock[]>((acc, p) => {
    const last = acc.at(-1);
    if (
      last?.taskId === p.taskId &&
      last.dayIndex === p.dayIndex &&
      last.endMinute === p.startMinute &&
      p.endMinute - last.startMinute <= 90
    )
      return [...acc.slice(0, -1), { ...last, endMinute: p.endMinute }];
    return [...acc, p];
  }, []);
}

const KIND_ORDER = { admin: 0, review: 1, deep: 2 } as const;
const reasonFor = (task: Task, minPriority: number): CutReasonCode =>
  task.cognitiveType === "admin"
    ? "admin_task_first"
    : task.requiredHours >= 8
      ? "oversized_scope_in_bottleneck"
      : task.priority === minPriority
        ? "lowest_priority_in_bottleneck"
        : "review_before_deep";

const applyCuts: ApplyCuts = (plan, cuts) => {
  const cutBy = new Map<string, number>();
  cuts.forEach((c) => cutBy.set(c.taskId, (cutBy.get(c.taskId) ?? 0) + c.cutHours));
  const tasks = plan.tasks
    .map((t) => ({ ...t, requiredHours: roundHalf(t.requiredHours - (cutBy.get(t.id) ?? 0)) }))
    .filter((t) => t.requiredHours > 0);
  const ids = new Set(tasks.map((t) => t.id));
  return { ...plan, tasks, blocks: plan.blocks.filter((b) => ids.has(b.taskId)) };
};

const rebalance: Rebalance = (plan, settings) => {
  const first = layout(plan, settings);
  if (first.unplaced.size === 0)
    return {
      feasible: true,
      plan: { ...plan, blocks: first.blocks },
      capacityByDay: first.capacity,
    };
  const deadlines = [...new Set(plan.tasks.map((t) => t.deadlineDay))].sort((a, b) => a - b);
  const prefixChecks: PrefixCheck[] = deadlines.map((D) => {
    const requiredHours = sum(
      plan.tasks.filter((t) => t.deadlineDay <= D).map((t) => t.requiredHours),
    );
    const capacityHours = sum(first.capacity.slice(0, D));
    return {
      deadlineDay: D,
      requiredHours,
      capacityHours,
      deficitHours: Math.max(0, requiredHours - capacityHours),
    };
  });
  const cutHours = new Map<string, number>();
  let current = plan;
  for (let step = 0; step < 200 && layout(current, settings).unplaced.size > 0; step += 1) {
    const stuck = layout(current, settings).unplaced;
    const bottleneck = Math.min(
      ...current.tasks.filter((t) => stuck.has(t.id)).map((t) => t.deadlineDay),
    );
    const pick = current.tasks
      .filter((t) => t.deadlineDay <= bottleneck && t.requiredHours >= 1)
      .sort(
        (a, b) =>
          a.priority - b.priority ||
          KIND_ORDER[a.cognitiveType] - KIND_ORDER[b.cognitiveType] ||
          b.requiredHours - a.requiredHours,
      )[0];
    if (pick === undefined) break;
    cutHours.set(pick.id, (cutHours.get(pick.id) ?? 0) + 0.5);
    current = applyCuts(current, [
      {
        taskId: pick.id,
        taskTitle: pick.title,
        priority: pick.priority,
        currentHours: pick.requiredHours,
        cutHours: 0.5,
        newHours: pick.requiredHours - 0.5,
        bottleneckDeadlineDay: bottleneck,
        reasonCode: "lowest_priority_in_bottleneck",
      },
    ]);
  }
  const minPriority = Math.min(...plan.tasks.map((t) => t.priority));
  const recommendedCuts: Cut[] = plan.tasks.flatMap((t) => {
    const cut = cutHours.get(t.id);
    return cut === undefined
      ? []
      : [
          {
            taskId: t.id,
            taskTitle: t.title,
            priority: t.priority,
            currentHours: t.requiredHours,
            cutHours: cut,
            newHours: t.requiredHours - cut,
            bottleneckDeadlineDay: t.deadlineDay,
            reasonCode: reasonFor(t, minPriority),
          },
        ];
  });
  const unplacedTotal = sum([...first.unplaced.values()]);
  return {
    feasible: false,
    deficitHours: Math.max(
      0.5,
      Math.ceil(Math.max(unplacedTotal, ...prefixChecks.map((p) => p.deficitHours)) * 2) / 2,
    ),
    recommendedCuts: recommendedCuts.length > 0 ? recommendedCuts : [],
    prefixChecks,
    capacityByDay: first.capacity,
    partialPlan: { ...plan, blocks: first.blocks },
  };
};

const esc = (text: string): string =>
  text.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
const stamp = (dateIso: string, minute: number): string => {
  const date = minute >= 1440 ? addDaysIso(dateIso, 1) : dateIso;
  const m = minute % 1440;
  return `${date.replace(/-/g, "")}T${String(Math.floor(m / 60)).padStart(2, "0")}${String(m % 60).padStart(2, "0")}00`;
};

const exportIcs: ExportIcs = (plan, options) => {
  const tasks = new Map(plan.tasks.map((t) => [t.id, t]));
  const events = plan.blocks.flatMap((b) => {
    const task = tasks.get(b.taskId);
    const date = addDaysIso(plan.startDateIso, b.dayIndex);
    return task === undefined
      ? []
      : [
          "BEGIN:VEVENT",
          `UID:${b.id}-${plan.startDateIso}@mapact`,
          `DTSTAMP:${plan.startDateIso.replace(/-/g, "")}T000000Z`,
          `DTSTART:${stamp(date, b.startMinute)}`,
          `DTEND:${stamp(date, b.endMinute)}`,
          `SUMMARY:${esc(`${task.title} (${task.subject})`)}`,
          "END:VEVENT",
        ];
  });
  return [
    ...[
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//MaPact//Study Pact//EN",
      "CALSCALE:GREGORIAN",
      `X-WR-CALNAME:${esc(options.calendarName)}`,
    ],
    ...events,
    "END:VCALENDAR",
    "",
  ].join("\r\n");
};

export const burnoutEngine: BurnoutEngine = { simulate, rebalance, applyCuts, exportIcs };
export { applyCuts, exportIcs, rebalance, simulate };
