"use client";

/** Оркестратор симулятора: состояние, вызовы движка на клиенте, API триажа и раскладка панелей. */
import { useCallback, useMemo, useState } from "react";

import { applyCuts, exportIcs, rebalance, simulate } from "@/modules/burnout_engine";
import { PROTECTED_SLEEP_HOURS } from "@/shared/contracts/settings";
import { MAX_TASKS } from "@/shared/contracts/task";
import { PRESETS, presetById } from "@/shared/presets";
import { addDaysIso, localDateIso, weekdayOf } from "@/shared/time";

import { requestTriage } from "./api";
import { BeforeAfterDiff } from "./before-after-diff";
import { BrainDump } from "./brain-dump";
import { BurnoutGauge } from "./burnout-gauge";
import { DISCLAIMER, reasonText } from "./copy";
import { ExportBar } from "./export-bar";
import { pactMarkdown } from "./export/pact-markdown";
import { PresetBar } from "./preset-bar";
import { RetentionBars } from "./retention-bars";
import { planOf, unplacedHours } from "./state";
import { TaskEditor } from "./task-editor";
import { TriageCard } from "./triage-card";
import { Panel, subjectColors } from "./ui";
import { usePersistedState } from "./use-persisted-state";
import { useSimulation } from "./use-simulation";
import { WeekRibbon } from "./week-ribbon";
import { WhatIfSliders } from "./what-if-sliders";

export function Simulator() {
  const [state, dispatch] = usePersistedState();
  const [triageState, setTriageState] = useState<"idle" | "loading" | "error">("idle");
  const plan = useMemo(() => planOf(state), [state]);
  const { report, elapsedMs } = useSimulation(plan, state.settings);
  const colors = useMemo(() => subjectColors(state.tasks), [state.tasks]);

  const dayName = useCallback(
    (d: number) => {
      const date = addDaysIso(state.startDateIso, d);
      return `${weekdayOf(date)} ${String(Number(date.slice(8)))}`;
    },
    [state.startDateIso],
  );
  const taskTitle = (id: string): string => state.tasks.find((t) => t.id === id)?.title ?? id;

  const before = useMemo(() => {
    if (state.baseline === null) return undefined;
    const basePlan = { ...plan, tasks: state.baseline.tasks, blocks: state.baseline.blocks };
    return {
      report: simulate(basePlan, state.baseline.settings),
      settings: state.baseline.settings,
      blocks: state.baseline.blocks,
    };
  }, [plan, state.baseline]);

  const protect = () => {
    const settings = {
      ...state.settings,
      sleepHours: Math.max(state.settings.sleepHours, PROTECTED_SLEEP_HOURS),
    };
    const result = rebalance(plan, settings);
    dispatch({
      type: "rebalanced",
      plan: result.feasible ? result.plan : result.partialPlan,
      settings,
      result,
    });
  };

  const cutAndRebalance = () => {
    if (state.lastRebalance === null || state.lastRebalance.feasible) return;
    // Срезы — только из расчёта на текущих настройках, а не из сохранённого результата (MPQA-003).
    const fresh = rebalance(plan, state.settings);
    const result = fresh.feasible
      ? fresh
      : rebalance(applyCuts(plan, fresh.recommendedCuts), state.settings);
    dispatch({
      type: "rebalanced",
      plan: result.feasible ? result.plan : result.partialPlan,
      settings: state.settings,
      result,
    });
  };

  const askTriage = async () => {
    setTriageState("loading");
    try {
      const triage = await requestTriage({
        settings: state.settings,
        tasks: state.tasks,
        report,
        ...(state.lastRebalance === null ? {} : { rebalance: state.lastRebalance }),
      });
      dispatch({ type: "set-triage", triage });
      setTriageState("idle");
    } catch {
      setTriageState("error");
    }
  };

  const scheduled = new Set(state.blocks.map((b) => b.taskId));
  // Самые тяжёлые причины первыми: по часам, затем в порядке движка.
  const reasons = [...report.reasons].sort((a, b) => (b.hours ?? 0) - (a.hours ?? 0)).slice(0, 4);

  return (
    <main className="mx-auto max-w-[1240px] px-4 pt-6 pb-12 sm:px-6 lg:pt-10">
      <header className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h1 className="font-display text-4xl font-bold tracking-tight sm:text-5xl">MaPact</h1>
          <p className="mt-1 max-w-[52ch] text-muted">
            See what this week costs you before it starts. Move the sleep slider, then let the
            planner rebuild the week around your sleep.
          </p>
        </div>
        <PresetBar
          presets={PRESETS}
          active={state.presetId}
          onPick={(id) => {
            dispatch({
              type: "load-preset",
              preset: presetById(id),
              startDateIso: localDateIso(new Date()),
            });
            setTriageState("idle");
          }}
        />
      </header>

      <div className="mt-6 grid gap-4 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1fr)_minmax(0,1.1fr)]">
        <Panel title="This week's burnout risk">
          <BurnoutGauge
            report={report}
            elapsedMs={elapsedMs}
            shortHours={
              state.lastRebalance?.feasible === false ? state.lastRebalance.deficitHours : 0
            }
            unplacedHours={unplacedHours(state.tasks, state.blocks)}
          />
        </Panel>
        <Panel title="What if">
          <WhatIfSliders
            settings={state.settings}
            onChange={(settings) => {
              dispatch({ type: "set-settings", settings });
            }}
            onProtect={protect}
          />
        </Panel>
        <Panel title="Before and after">
          <BeforeAfterDiff
            before={before}
            after={{ report, settings: state.settings, blocks: state.blocks }}
          />
          {reasons.length > 0 && (
            <div className="mt-4 border-t border-rule pt-3">
              <h3 className="text-sm font-semibold">Why the risk is {report.burnoutScore}</h3>
              <ul className="mt-1 space-y-1 text-sm text-muted">
                {reasons.map((r) => (
                  <li key={`${r.code}-${String(r.dayIndex)}-${String(r.taskId)}`}>
                    {reasonText(r, dayName, taskTitle)}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </Panel>
      </div>

      <Panel title="Your week, hour by hour" className="mt-4">
        <WeekRibbon
          plan={plan}
          report={report}
          sleepHours={state.settings.sleepHours}
          colors={colors}
          dayName={dayName}
        />
      </Panel>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Panel title="Retention and readiness">
          <RetentionBars
            tasks={state.tasks}
            report={report}
            before={before?.report}
            colors={colors}
            dayName={dayName}
          />
        </Panel>
        <Panel title="Triage">
          <TriageCard
            result={state.lastRebalance}
            triage={state.triage}
            triageState={triageState}
            dayName={dayName}
            onApplyCuts={cutAndRebalance}
            onAskTriage={() => void askTriage()}
          />
        </Panel>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <Panel title="Tasks">
          <TaskEditor
            tasks={state.tasks}
            horizonDays={state.horizonDays}
            scheduled={scheduled}
            dayName={dayName}
            onUpdate={(id, patch) => {
              dispatch({ type: "update-task", id, patch });
            }}
            onRemove={(id) => {
              dispatch({ type: "remove-task", id });
            }}
            onAdd={(task) => {
              dispatch({ type: "add-tasks", tasks: [task] });
            }}
          />
        </Panel>
        <div className="grid content-start gap-4">
          <Panel title="Brain dump">
            <BrainDump
              horizonDays={state.horizonDays}
              startDateIso={state.startDateIso}
              room={MAX_TASKS - state.tasks.length}
              onTasks={(tasks) => {
                dispatch({ type: "add-tasks", tasks });
              }}
            />
          </Panel>
          <Panel title="Take it with you">
            <ExportBar
              fileStem={`mapact-${state.startDateIso}`}
              ics={() => exportIcs(plan, { calendarName: "MaPact study week" })}
              markdown={() => pactMarkdown(plan, state.settings, report)}
            />
          </Panel>
        </div>
      </div>

      <footer className="mt-8 max-w-[80ch] text-sm text-muted">{DISCLAIMER}</footer>
    </main>
  );
}
