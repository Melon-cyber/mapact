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

type Tab = "overview" | "tasks";

export function Simulator() {
  const [state, dispatch] = usePersistedState();
  const [tab, setTab] = useState<Tab>("overview");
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

  const tabs: readonly (readonly [Tab, string])[] = [
    ["overview", "Overview"],
    ["tasks", `Tasks & Brain dump · ${String(state.tasks.length)}`],
  ];

  return (
    <main className="mx-auto max-w-[1180px] px-4 pt-8 pb-16 sm:px-6 lg:pt-12">
      <header className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h1 className="font-display text-4xl font-bold tracking-tight sm:text-5xl">MaPact</h1>
          <p className="mt-1 text-muted">A study week that keeps your sleep.</p>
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

      <div
        role="tablist"
        aria-label="Views"
        className="mt-8 inline-flex max-w-full gap-1 rounded-full bg-sheet p-1 shadow-[0_0_0_1px_rgb(35_33_59/0.06)]"
        onKeyDown={(e) => {
          // Стрелки, Home и End переключают вкладку и переносят фокус (MPQA-010).
          const index = tabs.findIndex(([id]) => id === tab);
          const next =
            e.key === "ArrowRight"
              ? (index + 1) % tabs.length
              : e.key === "ArrowLeft"
                ? (index - 1 + tabs.length) % tabs.length
                : e.key === "Home"
                  ? 0
                  : e.key === "End"
                    ? tabs.length - 1
                    : -1;
          const target = tabs[next]?.[0];
          if (target === undefined) return;
          e.preventDefault();
          setTab(target);
          document.getElementById(`tab-${target}`)?.focus();
        }}
      >
        {tabs.map(([id, label]) => (
          <button
            key={id}
            id={`tab-${id}`}
            type="button"
            role="tab"
            aria-selected={tab === id}
            aria-controls={`panel-${id}`}
            tabIndex={tab === id ? 0 : -1}
            onClick={() => {
              setTab(id);
            }}
            className={`shrink-0 rounded-full px-4 py-1.5 text-sm font-semibold whitespace-nowrap ${tab === id ? "bg-night text-sheet" : "text-muted hover:text-ink"}`}
          >
            {label}
          </button>
        ))}
      </div>

      <div
        id="panel-overview"
        role="tabpanel"
        aria-labelledby="tab-overview"
        hidden={tab !== "overview"}
      >
        <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
          <Panel title="Burnout risk this week">
            <BurnoutGauge
              report={report}
              elapsedMs={elapsedMs}
              shortHours={
                state.lastRebalance?.feasible === false ? state.lastRebalance.deficitHours : 0
              }
              unplacedHours={unplacedHours(state.tasks, state.blocks)}
            />
            <div className="mt-5 border-t border-rule/70 pt-4">
              <BeforeAfterDiff
                before={before}
                after={{ report, settings: state.settings, blocks: state.blocks }}
              />
              {reasons.length > 0 && (
                <details className="group mt-3 text-center text-sm">
                  <summary className="mx-auto w-fit cursor-pointer list-none rounded-full px-3 py-1 font-semibold text-night hover:bg-linen">
                    Why?
                  </summary>
                  <ul className="mx-auto mt-2 max-w-[48ch] space-y-1 text-left text-muted">
                    {reasons.map((r) => (
                      <li key={`${r.code}-${String(r.dayIndex)}-${String(r.taskId)}`}>
                        {reasonText(r, dayName, taskTitle)}
                      </li>
                    ))}
                  </ul>
                </details>
              )}
            </div>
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
        </div>

        <Panel title="Your week, hour by hour" className="mt-6">
          <WeekRibbon
            plan={plan}
            report={report}
            sleepHours={state.settings.sleepHours}
            colors={colors}
            dayName={dayName}
          />
        </Panel>

        <div className="mt-6 grid items-start gap-6 lg:grid-cols-2">
          <Panel title="Readiness">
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

        <div className="mt-6">
          <ExportBar
            fileStem={`mapact-${state.startDateIso}`}
            ics={() => exportIcs(plan, { calendarName: "MaPact study week" })}
            markdown={() => pactMarkdown(plan, state.settings, report)}
          />
        </div>
      </div>
      <div
        id="panel-tasks"
        role="tabpanel"
        aria-labelledby="tab-tasks"
        hidden={tab !== "tasks"}
        className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]"
      >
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
        <Panel title="Brain dump" className="self-start">
          <BrainDump
            horizonDays={state.horizonDays}
            startDateIso={state.startDateIso}
            room={MAX_TASKS - state.tasks.length}
            onTasks={(tasks) => {
              dispatch({ type: "add-tasks", tasks });
            }}
          />
        </Panel>
      </div>

      <footer className="mt-10 max-w-[80ch] text-xs text-muted">{DISCLAIMER}</footer>
    </main>
  );
}
