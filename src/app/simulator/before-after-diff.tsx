/** До → После одной строкой: цифры плана студента против сна-безопасного плана решателя. Только после Protect. */
import type { StudyBlock } from "@/shared/contracts/plan";
import type { BurnoutReport } from "@/shared/contracts/report";
import type { SimSettings } from "@/shared/contracts/settings";

import { hours } from "./copy";

type Side = Readonly<{
  report: BurnoutReport;
  settings: SimSettings;
  blocks: readonly StudyBlock[];
}>;

const lateHours = (blocks: readonly StudyBlock[]): number =>
  blocks.reduce(
    (sum, b) => sum + Math.max(0, b.endMinute - Math.max(b.startMinute, 22 * 60)) / 60,
    0,
  );

type Row = Readonly<{ label: string; before: string; after: string; better: boolean | undefined }>;

function rows(before: Side, after: Side): readonly Row[] {
  const cmp = (a: number, b: number, lowerIsBetter: boolean): boolean | undefined =>
    a === b ? undefined : lowerIsBetter ? b < a : b > a;
  const late = [lateHours(before.blocks), lateHours(after.blocks)] as const;
  return [
    {
      label: "Burnout risk",
      before: String(before.report.burnoutScore),
      after: String(after.report.burnoutScore),
      better: cmp(before.report.burnoutScore, after.report.burnoutScore, true),
    },
    {
      label: "Exam readiness",
      before: `${String(before.report.averageRetentionPct)}%`,
      after: `${String(after.report.averageRetentionPct)}%`,
      better: cmp(before.report.averageRetentionPct, after.report.averageRetentionPct, false),
    },
    {
      label: "Sleep per night",
      before: hours(before.settings.sleepHours),
      after: hours(after.settings.sleepHours),
      better: cmp(before.settings.sleepHours, after.settings.sleepHours, false),
    },
    {
      label: "Study after 22:00",
      before: hours(late[0]),
      after: hours(late[1]),
      better: cmp(late[0], late[1], true),
    },
    {
      label: "Last-minute cramming",
      before: hours(before.report.flaggedCramHours),
      after: hours(after.report.flaggedCramHours),
      better: cmp(before.report.flaggedCramHours, after.report.flaggedCramHours, true),
    },
  ];
}

export function BeforeAfterDiff({
  before,
  after,
}: Readonly<{ before: Side | undefined; after: Side }>) {
  if (before === undefined) return null;
  const shown = new Set(["Burnout risk", "Exam readiness", "Study after 22:00"]);
  const changed = rows(before, after).filter((r) => shown.has(r.label) && r.better !== undefined);
  if (changed.length === 0) return null;
  return (
    <dl
      aria-label="Before and after"
      className="flex flex-wrap justify-center gap-x-5 gap-y-1 text-sm"
    >
      {changed.map((r) => (
        <div key={r.label} className="flex items-baseline gap-1.5">
          <dt className="text-muted">{r.label}</dt>
          <dd>
            <span className="text-muted">{r.before}</span>
            <span aria-hidden className="mx-1 text-muted">
              →
            </span>
            <span className="sr-only"> to </span>
            <span
              className={`font-display font-semibold ${r.better === true ? "text-calm" : "text-crit"}`}
            >
              {r.after}
            </span>
          </dd>
        </div>
      ))}
    </dl>
  );
}
