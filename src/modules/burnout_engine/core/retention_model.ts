import type { StudyBlock } from "@/shared/contracts/plan";
import type { RetentionItem } from "@/shared/contracts/report";
import type { Task } from "@/shared/contracts/task";

type StudyDay = Readonly<{ dayIndex: number; hours: number }>;

export const hoursOf = (block: StudyBlock): number => (block.endMinute - block.startMinute) / 60;
export const sum = (values: readonly number[]): number =>
  values.reduce((total, value) => total + value, 0);

export function retentionFor(
  task: Task,
  blocks: readonly StudyBlock[],
  efficiency: readonly number[],
  sleepHours: number,
): RetentionItem {
  const days: readonly StudyDay[] = [...new Set(blocks.map((block) => block.dayIndex))].map(
    (dayIndex) => ({
      dayIndex,
      hours: sum(blocks.filter((block) => block.dayIndex === dayIndex).map(hoursOf)),
    }),
  );
  if (days.length === 0 || task.requiredHours <= 0) {
    return { taskId: task.id, retentionPct: 0, studyDays: 0, coverage: 0 };
  }

  const extraSameDayHours = sum(days.map(({ hours }) => Math.max(0, hours - 1)));
  const stability = Math.min(
    14,
    1.5 * 1.85 ** (days.length - 1) + Math.min(0.5, 0.1 * extraSameDayHours),
  );
  const completed = sum(days.map(({ dayIndex, hours }) => hours * (efficiency[dayIndex] ?? 1)));
  const coverage = Math.min(1, completed / task.requiredHours);
  const daysSinceStudy = Math.max(
    0,
    task.deadlineDay - Math.max(...days.map((day) => day.dayIndex)),
  );
  const sleepFactor = sleepHours < 6.5 ? 0.88 : 1;
  const retentionPct = Math.round(
    100 * coverage * sleepFactor * Math.exp(-daysSinceStudy / stability),
  );
  return { taskId: task.id, retentionPct, studyDays: days.length, coverage };
}
