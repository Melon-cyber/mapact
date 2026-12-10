/** Редактор задач: правки в строке; новые задачи без блоков ждут «Protect sleep & rebalance». */
import {
  COGNITIVE_TYPES,
  type CognitiveType,
  MAX_TASKS,
  type Task,
  type TaskInput,
} from "@/shared/contracts/task";

import { KIND_LABEL } from "./copy";

type Props = Readonly<{
  tasks: readonly Task[];
  horizonDays: number;
  scheduled: ReadonlySet<string>;
  dayName: (dayIndex: number) => string;
  onUpdate: (id: string, patch: Partial<TaskInput>) => void;
  onRemove: (id: string) => void;
  onAdd: (task: TaskInput) => void;
}>;

const field = "w-full min-w-0 rounded-lg border border-rule bg-sheet px-2 py-1.5 text-sm";

export function TaskEditor({
  tasks,
  horizonDays,
  scheduled,
  dayName,
  onUpdate,
  onRemove,
  onAdd,
}: Props) {
  const deadlineLabel = (d: number): string => (d >= horizonDays ? "Morning after" : dayName(d));
  return (
    <div className="@container">
      <ul className="divide-y divide-rule">
        {tasks.map((t) => (
          <li
            key={t.id}
            className="grid grid-cols-2 gap-2 py-3 @xl:grid-cols-[4.5rem_7rem_4.5rem_minmax(8.5rem,1fr)_auto] @xl:items-center"
          >
            <label className="col-span-2 min-w-0 @xl:col-span-5">
              <span className="sr-only">Task</span>
              <input
                className={`${field} font-medium`}
                value={t.title}
                maxLength={80}
                onChange={(e) => {
                  if (e.target.value.trim() !== "") onUpdate(t.id, { title: e.target.value });
                }}
              />
              {!scheduled.has(t.id) && (
                <span className="mt-1 block text-xs text-strain">Not scheduled yet</span>
              )}
            </label>
            <label className="min-w-0 text-xs text-muted @xl:text-sm">
              <span className="@xl:sr-only">Hours</span>
              <input
                className={field}
                type="number"
                min={0.5}
                max={40}
                step={0.5}
                value={t.requiredHours}
                onChange={(e) => {
                  const v = Math.round(Number(e.target.value) * 2) / 2;
                  if (v >= 0.5 && v <= 40) onUpdate(t.id, { requiredHours: v });
                }}
              />
            </label>
            <label className="min-w-0 text-xs text-muted @xl:text-sm">
              <span className="@xl:sr-only">Kind</span>
              <select
                className={field}
                value={t.cognitiveType}
                onChange={(e) => {
                  onUpdate(t.id, { cognitiveType: e.target.value as CognitiveType });
                }}
              >
                {COGNITIVE_TYPES.map((k) => (
                  <option key={k} value={k}>
                    {KIND_LABEL[k]}
                  </option>
                ))}
              </select>
            </label>
            <label className="min-w-0 text-xs text-muted @xl:text-sm">
              <span className="@xl:sr-only">Priority</span>
              <select
                className={field}
                value={t.priority}
                onChange={(e) => {
                  onUpdate(t.id, { priority: Number(e.target.value) });
                }}
              >
                {[5, 4, 3, 2, 1].map((p) => (
                  <option key={p} value={p}>
                    P{p}
                  </option>
                ))}
              </select>
            </label>
            <label className="min-w-0 text-xs text-muted @xl:text-sm">
              <span className="@xl:sr-only">Due</span>
              <select
                className={field}
                value={t.deadlineDay}
                onChange={(e) => {
                  onUpdate(t.id, { deadlineDay: Number(e.target.value) });
                }}
              >
                {Array.from({ length: horizonDays }, (_, i) => i + 1).map((d) => (
                  <option key={d} value={d}>
                    {deadlineLabel(d)}
                  </option>
                ))}
              </select>
            </label>
            <div className="flex min-w-0 items-center justify-between gap-3 @xl:justify-end">
              <label className="flex items-center gap-1.5 text-sm">
                <input
                  type="checkbox"
                  checked={t.isExam}
                  onChange={(e) => {
                    onUpdate(t.id, { isExam: e.target.checked });
                  }}
                />
                Exam
              </label>
              <button
                type="button"
                className="rounded-lg px-2 py-1 text-sm text-muted hover:bg-linen hover:text-crit"
                aria-label={`Remove ${t.title}`}
                onClick={() => {
                  onRemove(t.id);
                }}
              >
                Remove
              </button>
            </div>
          </li>
        ))}
      </ul>
      <button
        type="button"
        disabled={tasks.length >= MAX_TASKS}
        className="mt-3 rounded-xl border border-dashed border-muted px-4 py-2 text-sm font-semibold hover:bg-linen disabled:opacity-50"
        onClick={() => {
          onAdd({
            title: "New task",
            subject: "General",
            requiredHours: 2,
            cognitiveType: "review",
            priority: 3,
            deadlineDay: horizonDays,
            isExam: false,
          });
        }}
      >
        Add a task
      </button>
    </div>
  );
}
