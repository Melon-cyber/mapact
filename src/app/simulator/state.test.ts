import { describe, expect, it } from "vitest";

import type { RebalanceResult } from "@/shared/contracts/rebalance";
import { MAX_TASKS, type TaskInput } from "@/shared/contracts/task";
import { presetById } from "@/shared/presets";

import { reducer, repairStored, SimStateSchema, stateFromPreset, unplacedHours } from "./state";

const hackathon = () => stateFromPreset(presetById("hackathon-school-crunch"), "2026-12-14");

const input = (title: string): TaskInput => ({
  title,
  subject: "Extra",
  requiredHours: 1,
  deadlineDay: 3,
  cognitiveType: "review",
  priority: 2,
  isExam: false,
});

const infeasible: RebalanceResult = {
  feasible: false,
  partialPlan: { ...hackathon(), fixedBusyWindows: [], blocks: [] },
  deficitHours: 7.5,
  capacityByDay: [],
  prefixChecks: [],
  recommendedCuts: [],
} as unknown as RebalanceResult;

describe("set-settings (MPQA-003)", () => {
  it("drops the stale rebalance proof when a limit changes", () => {
    const withProof = { ...hackathon(), lastRebalance: infeasible };
    const next = reducer(withProof, { type: "set-settings", settings: { dailyCapHours: 7 } });
    expect(next.settings.dailyCapHours).toBe(7);
    expect(next.lastRebalance).toBeNull();
  });

  it("keeps the proof when nothing actually changes", () => {
    const withProof = { ...hackathon(), lastRebalance: infeasible };
    const same = withProof.settings.dailyCapHours;
    const next = reducer(withProof, { type: "set-settings", settings: { dailyCapHours: same } });
    expect(next).toBe(withProof);
  });
});

describe("task limit (MPQA-004)", () => {
  it("adds a batch only up to the plan limit", () => {
    const start = hackathon();
    const batch = Array.from({ length: 30 }, (_, i) => input(`Extra task ${String(i)}`));
    const next = reducer(start, { type: "add-tasks", tasks: batch });
    expect(next.tasks).toHaveLength(MAX_TASKS);
    expect(SimStateSchema.safeParse(next).success).toBe(true);
  });

  it("repairs a stored plan that was saved over the limit", () => {
    const start = hackathon();
    const extra = Array.from({ length: 20 }, (_, i) => ({
      ...input(`Extra ${String(i)}`),
      id: `extra-${String(i)}`,
    }));
    const stored = { ...start, tasks: [...start.tasks, ...extra], lastRebalance: infeasible };
    expect(SimStateSchema.safeParse(stored).success).toBe(false);
    const repaired = SimStateSchema.safeParse(repairStored(JSON.parse(JSON.stringify(stored))));
    expect(repaired.success).toBe(true);
    expect(repaired.data?.tasks).toHaveLength(MAX_TASKS);
    expect(repaired.data?.settings).toEqual(start.settings);
    expect(repaired.data?.lastRebalance).toBeNull();
  });

  it("leaves a valid stored plan untouched", () => {
    const start = hackathon();
    expect(repairStored(start)).toBe(start);
  });
});

describe("unplacedHours", () => {
  it("counts task hours without blocks", () => {
    const start = hackathon();
    expect(unplacedHours(start.tasks, [])).toBe(
      start.tasks.reduce((sum, t) => sum + t.requiredHours, 0),
    );
    expect(unplacedHours(start.tasks, start.blocks)).toBe(0.5);
  });
});
