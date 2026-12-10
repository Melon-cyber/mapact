import type { ApplyCuts, Rebalance } from "@/shared/contracts/engine";
import {
  MAX_BLOCK_MINUTES,
  MIN_BLOCK_MINUTES,
  type Plan,
  type StudyBlock,
} from "@/shared/contracts/plan";
import type { Cut, CutReasonCode, PrefixCheck } from "@/shared/contracts/rebalance";
import {
  CHRONOTYPE_WINDOWS,
  DEADLINE_MINUTE,
  STUDY_DAY,
  type SimSettings,
} from "@/shared/contracts/settings";
import type { CognitiveType, Task } from "@/shared/contracts/task";

import { sleepByDay } from "./load_model";
import { hoursOf, sum } from "./retention_model";

type DaySlots = Readonly<{ dayIndex: number; free: readonly number[]; capacity: number }>;
type Layout = Readonly<{ days: readonly DaySlots[]; blocks: readonly StudyBlock[] }>;

const slotMinutes = MIN_BLOCK_MINUTES;

function availableDays(plan: Plan, settings: SimSettings): readonly DaySlots[] {
  const preferred = CHRONOTYPE_WINDOWS[settings.chronotype];
  const preferredRank = (start: number) =>
    start >= preferred.startMinute && start + slotMinutes <= preferred.endMinute ? 0 : 1;
  const starts = Array.from(
    { length: (STUDY_DAY.endMinute - STUDY_DAY.startMinute) / slotMinutes },
    (_, index) => STUDY_DAY.startMinute + index * slotMinutes,
  );
  return sleepByDay(settings, plan.horizonDays).map(({ effectiveCap }, dayIndex) => {
    const busy = plan.fixedBusyWindows.filter((window) => window.dayIndex === dayIndex);
    const free = starts
      .filter(
        (start) =>
          !busy.some(
            (window) => start < window.endMinute && start + slotMinutes > window.startMinute,
          ),
      )
      .toSorted((a, b) => preferredRank(a) - preferredRank(b) || a - b);
    return { dayIndex, free, capacity: Math.min(Math.floor(effectiveCap * 2), free.length) };
  });
}

const earlySlots = (day: DaySlots): readonly number[] =>
  day.free.filter((start) => start + slotMinutes <= DEADLINE_MINUTE);

function prefixChecks(tasks: readonly Task[], days: readonly DaySlots[]): readonly PrefixCheck[] {
  const deadlines = [...new Set(tasks.map((task) => task.deadlineDay))].toSorted((a, b) => a - b);
  const first = days[0];
  return deadlines.map((deadlineDay) => {
    const requiredHours = sum(
      tasks.filter((task) => task.deadlineDay <= deadlineDay).map((task) => task.requiredHours),
    );
    const capacitySlots =
      deadlineDay === 0 && first !== undefined
        ? Math.min(first.capacity, earlySlots(first).length)
        : sum(days.slice(0, deadlineDay).map((day) => day.capacity));
    const capacityHours = capacitySlots / 2;
    return {
      deadlineDay,
      requiredHours,
      capacityHours,
      deficitHours: Math.max(0, requiredHours - capacityHours),
    };
  });
}

const blockOrder = (a: StudyBlock, b: StudyBlock): number =>
  a.dayIndex - b.dayIndex || a.startMinute - b.startMinute;

function toBlocks(task: Task, dayIndex: number, starts: readonly number[]): readonly StudyBlock[] {
  return starts
    .toSorted((a, b) => a - b)
    .reduce<readonly StudyBlock[]>((blocks, startMinute) => {
      const endMinute = startMinute + slotMinutes;
      const previous = blocks.at(-1);
      if (
        previous?.endMinute === startMinute &&
        endMinute - previous.startMinute <= MAX_BLOCK_MINUTES
      ) {
        return [...blocks.slice(0, -1), { ...previous, endMinute }];
      }
      return [
        ...blocks,
        {
          id: `${task.id}-d${String(dayIndex)}-${String(startMinute)}`,
          taskId: task.id,
          dayIndex,
          startMinute,
          endMinute,
        },
      ];
    }, []);
}

function placeTask(layout: Layout, task: Task): Layout {
  const usable = layout.days.map((day) => {
    if (task.deadlineDay === 0) return day.dayIndex === 0 ? earlySlots(day) : [];
    return day.dayIndex < task.deadlineDay ? day.free : [];
  });
  const limits = layout.days.map((day, index) =>
    Math.min(day.capacity, usable[index]?.length ?? 0),
  );
  const requiredSlots = task.requiredHours * 2;
  const count = Math.min(requiredSlots, sum(limits));
  const lastDay = task.deadlineDay - 1;
  const softLimit = Math.floor(requiredSlots / 2);

  // EDF orders tasks. Within each task a day with fewer sessions wins; among ties
  // choose the latest day for recall. Reopen the eve only when all earlier days are full.
  const assigned = Array.from({ length: count }).reduce<readonly number[]>(
    (current) => {
      const open = limits.flatMap((limit, index) => (limit > (current[index] ?? 0) ? [index] : []));
      const earlierSpace = open.some((day) => day < lastDay);
      const preferred =
        task.deadlineDay >= 2 && earlierSpace
          ? open.filter((day) => day !== lastDay || (current[day] ?? 0) < softLimit)
          : open;
      const nextDay = preferred.reduce(
        (best, candidate) =>
          best < 0 || (current[candidate] ?? 0) <= (current[best] ?? 0) ? candidate : best,
        -1,
      );
      return current.map((used, index) => used + Number(index === nextDay));
    },
    limits.map(() => 0),
  );

  const selected = usable.map((slots, index) => slots.slice(0, assigned[index] ?? 0));
  return {
    days: layout.days.map((day, index) => {
      const starts = selected[index] ?? [];
      const used = new Set(starts);
      return {
        ...day,
        free: day.free.filter((start) => !used.has(start)),
        capacity: day.capacity - starts.length,
      };
    }),
    blocks: [
      ...layout.blocks,
      ...selected.flatMap((starts, index) => toBlocks(task, index, starts)),
    ],
  };
}

const cutRank: Readonly<Record<CognitiveType, number>> = { admin: 0, review: 1, deep: 2 };
const compareId = (a: Task, b: Task) => Number(a.id > b.id) - Number(a.id < b.id);
const cutOrder = (a: Task, b: Task): number =>
  a.priority - b.priority ||
  cutRank[a.cognitiveType] - cutRank[b.cognitiveType] ||
  b.requiredHours - a.requiredHours ||
  compareId(a, b);

function cutReason(task: Task, candidates: readonly Task[]): CutReasonCode {
  const peers = candidates.filter(
    (other) => other.id !== task.id && other.priority === task.priority,
  );
  if (task.cognitiveType === "admin" && peers.some((other) => other.cognitiveType !== "admin")) {
    return "admin_task_first";
  }
  if (task.cognitiveType === "review" && peers.some((other) => other.cognitiveType === "deep")) {
    return "review_before_deep";
  }
  if (
    peers.some(
      (other) =>
        other.cognitiveType === task.cognitiveType && other.requiredHours < task.requiredHours,
    )
  ) {
    return "oversized_scope_in_bottleneck";
  }
  return "lowest_priority_in_bottleneck";
}

type CutState = Readonly<{ tasks: readonly Task[]; cuts: readonly Cut[] }>;

function recommendCuts(
  plan: Plan,
  days: readonly DaySlots[],
  deficitHours: number,
): readonly Cut[] {
  // Each cut removes one slot from the earliest deficient prefix and every later prefix.
  return Array.from({ length: deficitHours * 2 }).reduce<CutState>(
    (state) => {
      const bottleneck = prefixChecks(state.tasks, days).find((prefix) => prefix.deficitHours > 0);
      if (bottleneck === undefined) return state;
      const candidates = state.tasks
        .filter((task) => task.deadlineDay <= bottleneck.deadlineDay && task.requiredHours >= 0.5)
        .toSorted(cutOrder);
      const task = candidates[0];
      if (task === undefined) return state;
      const newHours = task.requiredHours - 0.5;
      const previous = state.cuts.find((cut) => cut.taskId === task.id);
      const cut: Cut =
        previous === undefined
          ? {
              taskId: task.id,
              taskTitle: task.title,
              priority: task.priority,
              currentHours: task.requiredHours,
              cutHours: 0.5,
              newHours,
              bottleneckDeadlineDay: bottleneck.deadlineDay,
              reasonCode: cutReason(task, candidates),
            }
          : { ...previous, cutHours: previous.cutHours + 0.5, newHours };
      return {
        tasks: state.tasks.map((other) =>
          other.id === task.id ? { ...other, requiredHours: newHours } : other,
        ),
        cuts:
          previous === undefined
            ? [...state.cuts, cut]
            : state.cuts.map((item) => (item === previous ? cut : item)),
      };
    },
    { tasks: plan.tasks, cuts: [] },
  ).cuts;
}

export const rebalance: Rebalance = (plan, settings) => {
  const days = availableDays(plan, settings);
  const tasks = plan.tasks.toSorted(
    (a, b) => a.deadlineDay - b.deadlineDay || b.priority - a.priority || compareId(a, b),
  );
  const layout = tasks.reduce(placeTask, { days, blocks: [] });
  const balanced = { ...plan, blocks: layout.blocks.toSorted(blockOrder) };
  const capacityByDay = days.map((day) => day.capacity / 2);
  const checks = prefixChecks(tasks, days);
  const deficitHours =
    Math.ceil(Math.max(0, ...checks.map((prefix) => prefix.deficitHours)) * 2) / 2;
  if (deficitHours === 0) return { feasible: true, plan: balanced, capacityByDay };
  return {
    feasible: false,
    deficitHours,
    recommendedCuts: recommendCuts(plan, days, deficitHours),
    prefixChecks: checks,
    capacityByDay,
    partialPlan: balanced,
  };
};

export const applyCuts: ApplyCuts = (plan, cuts) => {
  if (cuts.length === 0) return plan;
  const cutIds = new Set(cuts.map((cut) => cut.taskId));
  const tasks = plan.tasks.flatMap((task) => {
    const requiredHours = Math.min(
      task.requiredHours,
      ...cuts.filter((cut) => cut.taskId === task.id).map((cut) => cut.newHours),
    );
    return requiredHours <= 0 ? [] : [{ ...task, requiredHours }];
  });
  const byTask = new Map(tasks.map((task) => [task.id, task]));
  const { blocks } = plan.blocks
    .toSorted(blockOrder)
    .reduce<Readonly<{ remaining: ReadonlyMap<string, number>; blocks: readonly StudyBlock[] }>>(
      (result, block) => {
        const task = byTask.get(block.taskId);
        if (task === undefined) return result;
        if (!cutIds.has(task.id)) return { ...result, blocks: [...result.blocks, block] };
        const left = result.remaining.get(task.id) ?? task.requiredHours;
        const duration = Math.min(left, hoursOf(block));
        if (duration <= 0) return result;
        return {
          remaining: new Map([...result.remaining, [task.id, left - duration]]),
          blocks: [...result.blocks, { ...block, endMinute: block.startMinute + duration * 60 }],
        };
      },
      { blocks: [], remaining: new Map() },
    );
  return { ...plan, tasks, blocks };
};
