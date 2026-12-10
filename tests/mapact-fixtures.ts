import { PlanSchema, type Plan, type StudyBlock } from "@/shared/contracts/plan";
import type { Preset } from "@/shared/contracts/preset";
import type { SimSettings } from "@/shared/contracts/settings";
import type { Task } from "@/shared/contracts/task";

export const protectedSettings: SimSettings = {
  sleepHours: 8,
  dailyCapHours: 4,
  chronotype: "balanced",
};

export function studyTask(id: string, overrides: Partial<Task> = {}): Task {
  return {
    id,
    title: id,
    subject: id,
    requiredHours: 3,
    deadlineDay: 3,
    cognitiveType: "deep",
    priority: 4,
    isExam: true,
    ...overrides,
  };
}

export function block(
  taskId: string,
  dayIndex: number,
  startMinute: number,
  minutes = 60,
): StudyBlock {
  return {
    id: `${taskId}-${String(dayIndex)}-${String(startMinute)}`,
    taskId,
    dayIndex,
    startMinute,
    endMinute: startMinute + minutes,
  };
}

export function planOf(overrides: Partial<Plan> = {}): Plan {
  return PlanSchema.parse({
    startDateIso: "2026-12-10",
    horizonDays: 7,
    tasks: [],
    blocks: [],
    fixedBusyWindows: [],
    ...overrides,
  });
}

export function fromPreset(preset: Preset): Plan {
  return planOf({
    horizonDays: preset.horizonDays,
    tasks: preset.tasks,
    blocks: preset.initialBlocks,
    fixedBusyWindows: preset.fixedBusyWindows,
  });
}
