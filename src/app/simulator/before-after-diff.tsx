/** До → После: цифры плана студента против сна-безопасного плана решателя. */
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

const blockKey = (b: StudyBlock): string =>
  `${b.taskId}|${String(b.dayIndex)}|${String(b.startMinute)}|${String(b.endMinute)}`;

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
  if (before === undefined)
    return (
      <p className="text-sm text-muted">
        Press <span className="font-semibold text-ink">Protect sleep &amp; rebalance</span> to
        compare this plan with one that keeps your sleep and ends every day by 22:00.
      </p>
    );
  const kept = new Set(before.blocks.map(blockKey));
  const moved = after.blocks.filter((b) => !kept.has(blockKey(b))).length;
  return (
    <div>
      <table className="w-full text-sm">
        <thead>
          <tr className="text-left text-xs text-muted">
            <th className="pb-1 font-normal">Your plan</th>
            <th className="pb-1 text-right font-normal">Before</th>
            <th className="pb-1 text-right font-normal">After</th>
          </tr>
        </thead>
        <tbody>
          {rows(before, after).map((r) => (
            <tr key={r.label} className="border-t border-rule">
              <th scope="row" className="py-1.5 text-left font-normal">
                {r.label}
              </th>
              <td className="py-1.5 text-right text-muted">{r.before}</td>
              <td
                className={`py-1.5 text-right font-display font-semibold ${r.better === true ? "text-calm" : r.better === false ? "text-crit" : ""}`}
              >
                {r.after}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-2 text-xs text-muted">
        {moved === 0
          ? "No blocks moved."
          : `${String(moved)} study ${moved === 1 ? "block" : "blocks"} placed differently.`}
      </p>
    </div>
  );
}
