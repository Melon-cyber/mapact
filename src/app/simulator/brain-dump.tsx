/** Brain Dump → задачи: свободный текст уходит в /api/decompose, ответ добавляется в список задач. */
import { useState } from "react";

import { MAX_BRAIN_DUMP_CHARS } from "@/shared/contracts/ai";
import type { TaskInput } from "@/shared/contracts/task";

import { requestDecompose } from "./api";

type Props = Readonly<{
  horizonDays: number;
  startDateIso: string;
  onTasks: (tasks: readonly TaskInput[]) => void;
}>;

type Status = Readonly<
  { kind: "idle" | "loading" } | { kind: "done"; text: string } | { kind: "error"; text: string }
>;

export function BrainDump({ horizonDays, startDateIso, onTasks }: Props) {
  const [text, setText] = useState("");
  const [status, setStatus] = useState<Status>({ kind: "idle" });

  const submit = async () => {
    setStatus({ kind: "loading" });
    try {
      const res = await requestDecompose({ text, horizonDays, startDateIso });
      onTasks(res.tasks);
      setText("");
      const source = res.aiMode === "gemini" ? "Gemini" : "the offline parser";
      setStatus({
        kind: "done",
        text: `Added ${String(res.tasks.length)} tasks with ${source}. Check the hours, then rebalance.`,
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
          disabled={text.trim().length < 3 || status.kind === "loading"}
          className="rounded-xl bg-night px-4 py-2 font-semibold text-sheet hover:bg-night-soft disabled:opacity-50"
        >
          {status.kind === "loading" ? "Reading…" : "Turn into tasks"}
        </button>
      </div>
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
