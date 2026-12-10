/** Ползунки «Что если»: сон, потолок глубокой работы, хронотип + главное действие недели. */
import {
  CHRONOTYPES,
  DAILY_CAP_RANGE,
  PROTECTED_SLEEP_HOURS,
  type SimSettings,
  SLEEP_RANGE,
} from "@/shared/contracts/settings";

import { CHRONOTYPE_HINT, CHRONOTYPE_LABEL, hours } from "./copy";

type Props = Readonly<{
  settings: SimSettings;
  onChange: (patch: Partial<SimSettings>) => void;
  onProtect: () => void;
}>;

function Slider({
  id,
  label,
  value,
  range,
  note,
  onValue,
}: Readonly<{
  id: string;
  label: string;
  value: number;
  range: Readonly<{ min: number; max: number; step: number }>;
  note: string;
  onValue: (value: number) => void;
}>) {
  return (
    <div>
      <div className="flex items-baseline justify-between">
        <label htmlFor={id} className="font-medium">
          {label}
        </label>
        <output htmlFor={id} className="font-display text-xl font-semibold">
          {hours(value)}
        </output>
      </div>
      <input
        id={id}
        type="range"
        className="w-full"
        min={range.min}
        max={range.max}
        step={range.step}
        value={value}
        onChange={(e) => {
          onValue(Number(e.target.value));
        }}
      />
      <p className="text-xs text-muted">{note}</p>
    </div>
  );
}

export function WhatIfSliders({ settings, onChange, onProtect }: Props) {
  const short = settings.sleepHours < PROTECTED_SLEEP_HOURS;
  return (
    <div className="flex flex-col gap-4">
      <Slider
        id="sleep"
        label="Sleep per night"
        value={settings.sleepHours}
        range={SLEEP_RANGE}
        note={
          short
            ? `${hours(PROTECTED_SLEEP_HOURS - settings.sleepHours)} below the 8 h your memory consolidates on`
            : "Enough to consolidate what you study"
        }
        onValue={(sleepHours) => {
          onChange({ sleepHours });
        }}
      />
      <Slider
        id="cap"
        label="Deep work limit per day"
        value={settings.dailyCapHours}
        range={DAILY_CAP_RANGE}
        note="Focused hours before returns drop off"
        onValue={(dailyCapHours) => {
          onChange({ dailyCapHours });
        }}
      />
      <fieldset>
        <legend className="font-medium">When you focus best</legend>
        <div className="mt-1 grid grid-cols-3 gap-1 rounded-xl bg-linen p-1">
          {CHRONOTYPES.map((c) => (
            <label
              key={c}
              className={`cursor-pointer rounded-lg px-2 py-1.5 text-center text-sm ${settings.chronotype === c ? "bg-sheet font-semibold shadow-[0_1px_0_var(--color-rule)]" : "text-muted"}`}
            >
              <input
                type="radio"
                name="chronotype"
                className="sr-only"
                checked={settings.chronotype === c}
                onChange={() => {
                  onChange({ chronotype: c });
                }}
              />
              {CHRONOTYPE_LABEL[c]}
            </label>
          ))}
        </div>
        <p className="mt-1 text-xs text-muted">{CHRONOTYPE_HINT[settings.chronotype]}</p>
      </fieldset>
      <button
        type="button"
        onClick={onProtect}
        className="mt-1 rounded-xl bg-lamp px-4 py-3 font-display text-lg font-semibold text-ink shadow-[inset_0_-3px_0_var(--color-lamp-deep)] hover:brightness-105 active:translate-y-px"
      >
        Protect sleep &amp; rebalance
      </button>
      <p className="-mt-2 text-xs text-muted">
        {short
          ? "Raises sleep to 8 h, then rebuilds the week before 22:00."
          : "Rebuilds the week before 22:00 around your sleep."}
      </p>
    </div>
  );
}
