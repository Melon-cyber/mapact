/**
 * Неделя как лента «день — ночь»: учебные блоки по времени суток, занятость штриховкой и ночная
 * полоса сна, которая растёт и сжимается вместе с ползунком. Блок, залезший в сон, виден сразу.
 */
import type { Plan } from "@/shared/contracts/plan";
import type { BurnoutReport } from "@/shared/contracts/report";
import { DEADLINE_MINUTE, STUDY_DAY } from "@/shared/contracts/settings";
import { minutesToClock } from "@/shared/time";

import { hours } from "./copy";
import { LEVEL_COLOR } from "./ui";

/** Шкала ленты: 06:00 — 02:00 следующего дня. */
const T0 = 6 * 60;
const T1 = 26 * 60;
const pct = (minute: number): string =>
  `${String(((Math.min(T1, Math.max(T0, minute)) - T0) / (T1 - T0)) * 100)}%`;
const width = (from: number, to: number): string =>
  `${String(((Math.min(T1, to) - Math.max(T0, from)) / (T1 - T0)) * 100)}%`;
const TICKS = [6, 10, 14, 18, 22, 26] as const;

type Props = Readonly<{
  plan: Plan;
  report: BurnoutReport;
  sleepHours: number;
  colors: ReadonlyMap<string, string>;
  dayName: (dayIndex: number) => string;
}>;

export function WeekRibbon({ plan, report, sleepHours, colors, dayName }: Props) {
  const tasks = new Map(plan.tasks.map((t) => [t.id, t]));
  const cram = new Set(report.cramBlockIds);
  const bedtime = STUDY_DAY.startMinute + 24 * 60 - sleepHours * 60;
  const dueAfter = plan.tasks.filter((t) => t.deadlineDay >= plan.horizonDays);
  return (
    <div>
      <div className="mb-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
        <span className="flex items-center gap-1.5">
          <span className="inline-block h-3 w-5 rounded-sm bg-night" /> Sleep, from{" "}
          {minutesToClock(bedtime % (24 * 60))}
        </span>
        <span className="flex items-center gap-1.5">
          <span className="busy-hatch inline-block h-3 w-5 rounded-sm border border-rule" /> Classes
          and exams
        </span>
        <span className="flex items-center gap-1.5">
          <span className="inline-block h-3 w-5 rounded-sm border-2 border-dashed border-crit" />{" "}
          Cramming
        </span>
        {[...colors].map(([subject, color]) => (
          <span key={subject} className="flex items-center gap-1.5">
            <span className="inline-block h-3 w-3 rounded-full" style={{ background: color }} />{" "}
            {subject}
          </span>
        ))}
      </div>
      <div className="grid gap-x-3 sm:grid-cols-[8.5rem_1fr]">
        <div className="hidden sm:block" />
        <div className="relative mb-1 h-4 text-[11px] text-muted" aria-hidden>
          {TICKS.map((h) => (
            <span
              key={h}
              className="absolute -translate-x-1/2 first:translate-x-0 last:-translate-x-full"
              style={{ left: pct(h * 60) }}
            >
              {String(h % 24).padStart(2, "0")}:00
            </span>
          ))}
        </div>
        {report.days.map((day) => {
          const blocks = plan.blocks.filter((b) => b.dayIndex === day.dayIndex);
          const busy = plan.fixedBusyWindows.filter((w) => w.dayIndex === day.dayIndex);
          const exams = plan.tasks.filter((t) => t.deadlineDay === day.dayIndex);
          const loadColor =
            day.overHours > 0.5
              ? LEVEL_COLOR.CRITICAL
              : day.overHours > 0
                ? LEVEL_COLOR.STRAINED
                : LEVEL_COLOR.SAFE;
          return (
            <div key={day.dayIndex} className="contents">
              <div className="mt-3 flex items-baseline justify-between gap-2 sm:mt-0 sm:block sm:py-1.5">
                <p className="font-display font-semibold leading-tight">{dayName(day.dayIndex)}</p>
                <p className="text-xs" style={{ color: loadColor }}>
                  {hours(day.weightedLoad)} load of {hours(day.effectiveCap)} safe
                </p>
              </div>
              <div
                className="relative my-1 h-11 overflow-hidden rounded-lg bg-linen"
                role="img"
                aria-label={`${dayName(day.dayIndex)}: ${hours(day.scheduledHours)} of study, ${hours(day.byPart.night)} after 22:00`}
              >
                {TICKS.slice(1, -1).map((h) => (
                  <span
                    key={h}
                    className="absolute inset-y-0 w-px bg-rule"
                    style={{ left: pct(h * 60) }}
                  />
                ))}
                <span
                  className="night-band absolute inset-y-0 bg-night/90"
                  style={{ left: pct(bedtime), right: 0 }}
                />
                <span
                  className="absolute inset-y-0 left-0 bg-night/90"
                  style={{ width: width(T0, STUDY_DAY.startMinute) }}
                />
                {busy.map((w) => (
                  <span
                    key={`${String(w.startMinute)}-${w.label}`}
                    className="busy-hatch absolute inset-y-1 flex items-center overflow-hidden rounded-md px-1.5 text-[11px] whitespace-nowrap text-muted"
                    style={{ left: pct(w.startMinute), width: width(w.startMinute, w.endMinute) }}
                    title={`${w.label} ${minutesToClock(w.startMinute)}–${minutesToClock(w.endMinute)}`}
                  >
                    <span className="hidden md:inline">{w.label}</span>
                  </span>
                ))}
                {blocks.map((b) => {
                  const task = tasks.get(b.taskId);
                  const late = b.endMinute > bedtime;
                  return (
                    <span
                      key={b.id}
                      className={`absolute inset-y-1.5 rounded-md ${cram.has(b.id) ? "outline-2 outline-offset-1 outline-crit outline-dashed" : ""} ${late ? "ring-2 ring-lamp" : ""}`}
                      style={{
                        left: pct(b.startMinute),
                        width: `calc(${width(b.startMinute, b.endMinute)} - 2px)`,
                        background: colors.get(task?.subject ?? ""),
                      }}
                      title={`${task?.title ?? b.taskId}, ${minutesToClock(b.startMinute)}–${minutesToClock(b.endMinute)}`}
                    />
                  );
                })}
                {exams.map((t, i) => (
                  <span
                    key={t.id}
                    className="absolute top-0 h-full w-0.5 bg-ink"
                    style={{ left: `calc(${pct(DEADLINE_MINUTE)} + ${String(i * 4)}px)` }}
                    title={`${t.title} at 09:00`}
                  />
                ))}
              </div>
            </div>
          );
        })}
      </div>
      {dueAfter.length > 0 && (
        <p className="mt-2 text-xs text-muted">
          Due the morning after: {dueAfter.map((t) => t.title).join(", ")}.
        </p>
      )}
    </div>
  );
}
