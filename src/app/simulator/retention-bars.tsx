/** Retention / Readiness по задачам: полоса сейчас, засечка — значение плана «До». */
import type { BurnoutReport } from "@/shared/contracts/report";
import type { Task } from "@/shared/contracts/task";

type Props = Readonly<{
  tasks: readonly Task[];
  report: BurnoutReport;
  before: BurnoutReport | undefined;
  colors: ReadonlyMap<string, string>;
  dayName: (dayIndex: number) => string;
}>;

export function RetentionBars({ tasks, report, before, colors, dayName }: Props) {
  const previous = new Map(before?.retention.map((r) => [r.taskId, r.retentionPct]));
  if (tasks.length === 0)
    return <p className="text-sm text-muted">Add a task to see how ready you will be for it.</p>;
  return (
    <ul className="space-y-4">
      {report.retention.map((r) => {
        const task = tasks.find((t) => t.id === r.taskId);
        if (task === undefined) return null;
        const was = previous.get(r.taskId);
        return (
          <li key={r.taskId}>
            <div className="flex items-baseline justify-between gap-3 text-sm">
              <span className="min-w-0 truncate">
                <span className="font-medium">{task.title}</span>
                {task.isExam && (
                  <span className="ml-2 rounded-full bg-night px-1.5 py-0.5 text-[11px] font-semibold text-sheet">
                    Exam
                  </span>
                )}
              </span>
              <span className="shrink-0 font-display font-semibold">
                {was !== undefined && was !== r.retentionPct && (
                  <span className="mr-1 font-normal text-muted line-through">{was}%</span>
                )}
                {r.retentionPct}%
              </span>
            </div>
            <div className="relative mt-1.5 h-1.5 rounded-full bg-linen">
              <div
                className="h-full rounded-full"
                style={{
                  width: `${String(r.retentionPct)}%`,
                  background: colors.get(task.subject),
                }}
              />
              {was !== undefined && (
                <span
                  className="absolute -top-1 h-3.5 w-0.5 bg-ink/60"
                  style={{ left: `${String(was)}%` }}
                  aria-hidden
                />
              )}
            </div>
            <p className="mt-0.5 text-xs text-muted">
              {task.deadlineDay >= report.days.length
                ? "Due after the week"
                : `Due ${dayName(task.deadlineDay)}`}
              {" · "}
              {r.studyDays === 1 ? "1 study day" : `${String(r.studyDays)} study days`}
            </p>
          </li>
        );
      })}
    </ul>
  );
}
