/** Burnout Risk 0–100: полукруг с зонами Safe / Strained / Critical и стрелкой-дугой текущего значения. */
import type { BurnoutReport } from "@/shared/contracts/report";

import { hours, LEVEL_HINT, LEVEL_LABEL, partialPlanHint, unplacedHint } from "./copy";
import { LEVEL_COLOR } from "./ui";

const R = 80;
const CX = 100;
const CY = 96;

/** Точка дуги для доли 0..1 (слева направо по верхней полуокружности). */
function point(fraction: number): readonly [number, number] {
  const angle = Math.PI * (1 - fraction);
  return [CX + R * Math.cos(angle), CY - R * Math.sin(angle)];
}

function arc(from: number, to: number): string {
  const [x1, y1] = point(from);
  const [x2, y2] = point(to);
  return `M ${x1.toFixed(2)} ${y1.toFixed(2)} A ${String(R)} ${String(R)} 0 0 1 ${x2.toFixed(2)} ${y2.toFixed(2)}`;
}

const ZONES = [
  [0, 0.39, "var(--color-calm)"],
  [0.4, 0.69, "var(--color-strain)"],
  [0.7, 1, "var(--color-crit)"],
] as const;

export function BurnoutGauge({
  report,
  elapsedMs,
  shortHours,
  unplacedHours,
}: Readonly<{
  report: BurnoutReport;
  elapsedMs: number;
  /** Дефицит полного объёма после «Protect sleep»; > 0 — план частичный. */
  shortHours: number;
  /** Часы задач без блоков в текущем плане. */
  unplacedHours: number;
}>) {
  const score = report.burnoutScore;
  const color = LEVEL_COLOR[report.level];
  const peakDebt = Math.max(0, ...report.days.map((d) => d.sleepDebt));
  const [nx, ny] = point(score / 100);
  return (
    <div className="flex flex-col items-center text-center">
      <svg
        viewBox="0 0 200 112"
        className="w-full max-w-[260px]"
        role="img"
        aria-label={`Burnout risk ${String(score)} out of 100, ${LEVEL_LABEL[report.level]}`}
      >
        {ZONES.map(([from, to, zone]) => (
          <path
            key={from}
            d={arc(from, to)}
            stroke={zone}
            strokeOpacity={0.22}
            strokeWidth={14}
            fill="none"
          />
        ))}
        {score > 0 && (
          <path
            d={arc(0, score / 100)}
            stroke={color}
            strokeWidth={14}
            strokeLinecap="round"
            fill="none"
          />
        )}
        <circle cx={nx} cy={ny} r={9} fill="var(--color-sheet)" stroke={color} strokeWidth={4} />
        <text
          x={CX}
          y={86}
          textAnchor="middle"
          className="font-display"
          fontSize={42}
          fontWeight={700}
          fill="var(--color-ink)"
        >
          {score}
        </text>
        <text x={CX} y={106} textAnchor="middle" fontSize={11} fill="var(--color-muted)">
          burnout risk of 100
        </text>
      </svg>
      <p className="mt-2 font-display text-xl font-semibold" style={{ color }}>
        {LEVEL_LABEL[report.level]}
      </p>
      <p className="mt-1 max-w-[30ch] text-sm text-muted">
        {shortHours > 0
          ? partialPlanHint(shortHours)
          : unplacedHours > 0 && report.level === "SAFE"
            ? unplacedHint(unplacedHours)
            : LEVEL_HINT[report.level]}
      </p>
      <dl className="mt-4 grid w-full grid-cols-2 gap-2 text-left text-sm">
        <div className="rounded-lg bg-linen px-3 py-2">
          <dt className="text-muted">Peak sleep debt</dt>
          <dd className="font-display text-lg font-semibold">{hours(peakDebt)}</dd>
        </div>
        <div className="rounded-lg bg-linen px-3 py-2">
          <dt className="text-muted">Exam readiness</dt>
          <dd className="font-display text-lg font-semibold">{report.averageRetentionPct}%</dd>
        </div>
      </dl>
      {/* Время замера разное на сервере и в браузере — это подпись, а не данные. */}
      <p className="mt-3 text-xs text-muted" aria-live="polite" suppressHydrationWarning>
        Recalculated on your device in {elapsedMs < 0.1 ? "under 0.1" : elapsedMs.toFixed(1)} ms
      </p>
    </div>
  );
}
