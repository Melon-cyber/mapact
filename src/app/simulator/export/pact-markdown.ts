/** Markdown «Study Pact»: обещания недели, план по дням и цифры отчёта. Чистая функция. */
import type { Plan } from "@/shared/contracts/plan";
import type { BurnoutReport } from "@/shared/contracts/report";
import type { SimSettings } from "@/shared/contracts/settings";
import { addDaysIso, minutesToClock, weekdayOf } from "@/shared/time";

import { CHRONOTYPE_LABEL, hours, LEVEL_LABEL } from "../copy";

export function pactMarkdown(plan: Plan, settings: SimSettings, report: BurnoutReport): string {
  const titles = new Map(plan.tasks.map((t) => [t.id, t.title]));
  const days = Array.from({ length: plan.horizonDays }, (_, d) => {
    const date = addDaysIso(plan.startDateIso, d);
    const blocks = plan.blocks
      .filter((b) => b.dayIndex === d)
      .sort((a, b) => a.startMinute - b.startMinute)
      .map(
        (b) =>
          `- ${minutesToClock(b.startMinute)}–${minutesToClock(b.endMinute)} ${titles.get(b.taskId) ?? b.taskId}`,
      );
    return [
      `### ${weekdayOf(date)} ${date}`,
      ...(blocks.length > 0 ? blocks : ["- Rest day"]),
    ].join("\n");
  });
  const readiness = report.retention.map(
    (r) => `- ${titles.get(r.taskId) ?? r.taskId}: ${String(r.retentionPct)}%`,
  );
  return [
    "# My Study Pact",
    "",
    `- I sleep ${hours(settings.sleepHours)} every night.`,
    `- I keep deep work under ${hours(settings.dailyCapHours)} a day and stop by 22:00.`,
    `- Focus window: ${CHRONOTYPE_LABEL[settings.chronotype]}.`,
    "",
    `Burnout risk: ${String(report.burnoutScore)}/100 (${LEVEL_LABEL[report.level]}). Average readiness: ${String(report.averageRetentionPct)}%.`,
    "",
    "## Week",
    "",
    days.join("\n\n"),
    "",
    "## Readiness by task",
    "",
    ...readiness,
    "",
    "_Made with MaPact. An educational workload simulator, not a medical tool._",
    "",
  ].join("\n");
}
