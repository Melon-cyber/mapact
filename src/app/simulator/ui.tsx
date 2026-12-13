/** Мелкие общие элементы UI: панель с заголовком, цвета уровней и предметов. */
import type { ReactNode } from "react";

import type { BurnoutLevel } from "@/shared/contracts/report";
import type { Task } from "@/shared/contracts/task";

export const LEVEL_COLOR: Readonly<Record<BurnoutLevel, string>> = {
  SAFE: "var(--color-calm)",
  STRAINED: "var(--color-strain)",
  CRITICAL: "var(--color-crit)",
};

const SUBJECT_PALETTE = [
  "#5b74c9",
  "#3f8a7f",
  "#9a62b3",
  "#b77a3c",
  "#4b8bbd",
  "#a4576f",
  "#6c7a2f",
] as const;

/** Цвет предмета по порядку первого появления среди задач — стабилен между пересчётами. */
export function subjectColors(tasks: readonly Task[]): ReadonlyMap<string, string> {
  const subjects = [...new Set(tasks.map((t) => t.subject))];
  return new Map(
    subjects.map((s, i) => [s, SUBJECT_PALETTE[i % SUBJECT_PALETTE.length] ?? "#5b74c9"]),
  );
}

export function Panel({
  title,
  aside,
  children,
  className = "",
}: Readonly<{ title: string; aside?: ReactNode; children: ReactNode; className?: string }>) {
  return (
    <section
      className={`min-w-0 rounded-3xl bg-sheet p-5 shadow-[0_1px_2px_rgb(35_33_59/0.06),0_0_0_1px_rgb(35_33_59/0.05)] sm:p-7 ${className}`}
      aria-label={title}
    >
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 className="text-sm font-semibold tracking-wide text-muted">{title}</h2>
        {aside}
      </div>
      {children}
    </section>
  );
}
