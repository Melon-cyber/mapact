import type { Simulate } from "@/shared/contracts/engine";
import type { StudyBlock } from "@/shared/contracts/plan";
import type { BurnoutLevel, DayLoad, Reason } from "@/shared/contracts/report";
import { STUDY_DAY, type SimSettings } from "@/shared/contracts/settings";
import { COGNITIVE_WEIGHTS, type Task } from "@/shared/contracts/task";

import { hoursOf, retentionFor, sum } from "./retention_model";

type SleepDay = Readonly<{ sleepDebt: number; efficiency: number; effectiveCap: number }>;

export function sleepByDay(settings: SimSettings, count: number): readonly SleepDay[] {
  const deficit = Math.max(0, 8 - settings.sleepHours);
  return Array.from({ length: count }).reduce<readonly SleepDay[]>((days) => {
    const sleepDebt = (days.at(-1)?.sleepDebt ?? 0) * 0.5 + deficit;
    const efficiency = Math.max(0.5, 1 - 0.08 * sleepDebt);
    return [...days, { sleepDebt, efficiency, effectiveCap: settings.dailyCapHours * efficiency }];
  }, []);
}

const overlapHours = (block: StudyBlock, start: number, end: number): number =>
  Math.max(0, Math.min(block.endMinute, end) - Math.max(block.startMinute, start)) / 60;

function dayLoad(
  dayIndex: number,
  sleep: SleepDay,
  blocks: readonly StudyBlock[],
  tasks: ReadonlyMap<string, Task>,
): DayLoad {
  const subjects = new Set(blocks.map(({ taskId }) => tasks.get(taskId)?.subject));
  const switchTax = Math.min(1.5, Math.max(0, subjects.size - 1) * 0.25);
  const scheduledHours = sum(blocks.map(hoursOf));
  const weightedLoad =
    switchTax +
    sum(
      blocks.map((block) => {
        const task = tasks.get(block.taskId);
        return task === undefined ? 0 : hoursOf(block) * COGNITIVE_WEIGHTS[task.cognitiveType];
      }),
    );
  const morning = sum(blocks.map((block) => overlapHours(block, 7 * 60, 12 * 60)));
  const afternoon = sum(blocks.map((block) => overlapHours(block, 12 * 60, 17 * 60)));
  const evening = sum(blocks.map((block) => overlapHours(block, 17 * 60, STUDY_DAY.endMinute)));
  return {
    dayIndex,
    scheduledHours,
    weightedLoad,
    switchTax,
    ...sleep,
    overHours: Math.max(0, weightedLoad - sleep.effectiveCap),
    byPart: { morning, afternoon, evening, night: scheduledHours - morning - afternoon - evening },
  };
}

const levelOf = (score: number): BurnoutLevel =>
  score >= 70 ? "CRITICAL" : score >= 40 ? "STRAINED" : "SAFE";

export const simulate: Simulate = (plan, settings) => {
  const tasks = new Map(plan.tasks.map((task) => [task.id, task]));
  const blocks = plan.blocks.filter((block) => tasks.has(block.taskId));
  const byDay = (day: number) => blocks.filter((block) => block.dayIndex === day);
  const byTask = (taskId: string) => blocks.filter((block) => block.taskId === taskId);
  const sleepDays = sleepByDay(settings, plan.horizonDays);
  const efficiency = sleepDays.map((day) => day.efficiency);
  const days = sleepDays.map((sleep, index) => dayLoad(index, sleep, byDay(index), tasks));
  const over = days.map((day) => day.overHours);
  const overload = Math.min(
    50,
    Math.max(0, ...over.map((hours) => hours ** 1.5 * 12)) + (sum(over) / days.length) * 8,
  );
  const sleep = Math.min(30, (sum(days.map((day) => day.sleepDebt)) / days.length) * 7.5);

  const lateByTask = plan.tasks.flatMap((task) => {
    const own = byTask(task.id);
    const late = own.filter((block) => block.dayIndex >= task.deadlineDay - 1);
    const hours = sum(late.map(hoursOf));
    return hours > sum(own.map(hoursOf)) / 2 ? [{ taskId: task.id, hours, blocks: late }] : [];
  });
  const lastMinute = new Set(lateByTask.flatMap((item) => item.blocks));
  const flagged = blocks.filter(
    (block) => lastMinute.has(block) || block.endMinute > STUDY_DAY.endMinute,
  );
  const flaggedCramHours = sum(flagged.map(hoursOf));
  const totalScheduledHours = sum(blocks.map(hoursOf));
  const cram =
    totalScheduledHours === 0 ? 0 : Math.min(20, (flaggedCramHours / totalScheduledHours) * 20);
  const burnoutScore = Math.min(100, Math.max(0, Math.round(overload + sleep + cram)));

  const studied = plan.tasks
    .filter((task) => task.requiredHours > 0)
    .map((task) => ({
      task,
      result: retentionFor(task, byTask(task.id), efficiency, settings.sleepHours),
    }));
  const totalPriority = sum(studied.map(({ task }) => task.priority));
  const averageRetentionPct =
    totalPriority === 0
      ? 0
      : Math.round(
          sum(studied.map(({ task, result }) => task.priority * result.retentionPct)) /
            totalPriority,
        );

  const finalDebt = days.at(-1)?.sleepDebt ?? 0;
  const reasons: readonly Reason[] = [
    ...(finalDebt > 0 ? [{ code: "sleep_debt" as const, hours: finalDebt }] : []),
    ...days.flatMap((day): readonly Reason[] => {
      const lateHours = sum(
        byDay(day.dayIndex).map((block) => overlapHours(block, STUDY_DAY.endMinute, 24 * 60)),
      );
      return [
        ...(day.overHours > 0
          ? [{ code: "day_over_cap" as const, dayIndex: day.dayIndex, hours: day.overHours }]
          : []),
        ...(day.switchTax > 0
          ? [{ code: "context_switching" as const, dayIndex: day.dayIndex, hours: day.switchTax }]
          : []),
        ...(lateHours > 0
          ? [{ code: "late_night_block" as const, dayIndex: day.dayIndex, hours: lateHours }]
          : []),
      ];
    }),
    ...lateByTask.map(({ taskId, hours }): Reason => ({ code: "last_minute_cram", taskId, hours })),
    ...studied.flatMap(({ task, result }): readonly Reason[] => {
      if (result.studyDays === 0) {
        return [{ code: "task_unscheduled", taskId: task.id, hours: task.requiredHours }];
      }
      return result.coverage < 1
        ? [
            {
              code: "task_undercovered",
              taskId: task.id,
              hours: task.requiredHours * (1 - result.coverage),
            },
          ]
        : [];
    }),
  ];

  return {
    burnoutScore,
    level: levelOf(burnoutScore),
    penalties: { overload, sleep, cram },
    totalScheduledHours,
    days,
    retention: studied.map(({ result }) => result),
    averageRetentionPct,
    cramBlockIds: [...new Set(flagged.map((block) => block.id))],
    flaggedCramHours,
    reasons: reasons.slice(0, 40),
  };
};
