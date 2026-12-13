/** Brain Dump → задачи: свободный текст уходит в /api/decompose, ответ добавляется в список задач. */
import { useState } from "react";

import { MAX_BRAIN_DUMP_CHARS } from "@/shared/contracts/ai";
import { MAX_TASKS, type TaskInput } from "@/shared/contracts/task";

import { requestDecompose } from "./api";

type Props = Readonly<{
  horizonDays: number;
  startDateIso: string;
  /** Сколько задач ещё поместится в план (лимит MAX_TASKS). */
  room: number;
  onTasks: (tasks: readonly TaskInput[]) => void;
}>;

type Status = Readonly<
  { kind: "idle" | "loading" } | { kind: "done"; text: string } | { kind: "error"; text: string }
>;

export function BrainDump({ horizonDays, startDateIso, room, onTasks }: Props) {
  const [text, setText] = useState("");
  const [status, setStatus] = useState<Status>({ kind: "idle" });

  const submit = async () => {
    setStatus({ kind: "loading" });
    try {
      const res = await requestDecompose({ text, horizonDays, startDateIso });
      const added = res.tasks.slice(0, room);
      onTasks(added);
      setText("");
      const source = res.aiMode === "gemini" ? "Gemini" : "the offline parser";
      const left = res.tasks.slice(room).map((t) => t.title);
      setStatus({
        kind: "done",
        text:
          left.length === 0
            ? `Added ${added.length === 1 ? "1 task" : `${String(added.length)} tasks`} with ${source}. Check the hours, then rebalance.`
            : `Added ${String(added.length)} of ${String(res.tasks.length)} tasks with ${source}. A plan holds ${String(MAX_TASKS)} tasks, so these were left out: ${left.join(", ")}.`,
      });
    } catch {
      setStatus({
        kind: "error",
        text: "Could not read that list. Write one task per line or separate them with commas.",
      });
    }
  };

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void submit();
      }}
    >
      <label htmlFor="brain-dump" className="text-sm text-muted">
        Everything on your mind, in your own words. MaPact turns it into tasks with realistic hours.
      </label>
      <textarea
        id="brain-dump"
        className="mt-2 h-28 w-full resize-y rounded-xl border border-rule bg-sheet p-3 text-sm"
        placeholder="IELTS Writing Task 2 + 2 mock tests + physics quiz by Friday"
        maxLength={MAX_BRAIN_DUMP_CHARS}
        value={text}
        onChange={(e) => {
          setText(e.target.value);
        }}
      />
      <div className="mt-2 flex items-center justify-between gap-3">
        <span className="text-xs text-muted">
          {text.length}/{MAX_BRAIN_DUMP_CHARS}
        </span>
        <button
          type="submit"
          disabled={text.trim().length < 3 || status.kind === "loading" || room <= 0}
          className="rounded-xl bg-night px-4 py-2 font-semibold text-sheet hover:bg-night-soft disabled:opacity-50"
        >
          {status.kind === "loading" ? "Reading…" : "Turn into tasks"}
        </button>
      </div>
      {room <= 0 && (
        <p className="mt-2 text-sm text-strain" role="status">
          This plan already holds {MAX_TASKS} tasks. Remove one to add more.
        </p>
      )}
      {(status.kind === "done" || status.kind === "error") && (
        <p
          className={`mt-2 text-sm ${status.kind === "error" ? "text-crit" : "text-calm"}`}
          role="status"
        >
          {status.text}
        </p>
      )}
    </form>
  );
}
