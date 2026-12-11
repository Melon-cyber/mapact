import { describe, expect, it } from "vitest";

import { TRIAGE_STEP_MAX_CHARS } from "@/shared/contracts/ai";
import type { Cut } from "@/shared/contracts/rebalance";

import { cutsStep, deficitCauseStep } from "./core/deficit-steps";

const cut = (i: number, hours = 2): Cut => ({
  taskId: `task-${String(i)}`,
  taskTitle: `A fairly long task title number ${String(i)}`,
  priority: 2,
  currentHours: hours,
  cutHours: hours,
  newHours: 0,
  bottleneckDeadlineDay: 7,
  reasonCode: "lowest_priority_in_bottleneck",
});

describe("deficitCauseStep", () => {
  it("names the prefix with the largest deficit", () => {
    const step = deficitCauseStep(
      [
        { deadlineDay: 2, requiredHours: 9, capacityHours: 8, deficitHours: 1 },
        { deadlineDay: 4, requiredHours: 20, capacityHours: 14, deficitHours: 6 },
        { deadlineDay: 7, requiredHours: 24, capacityHours: 21, deficitHours: 3 },
      ],
      6,
      8,
      7,
    );
    expect(step).toBe(
      "Before the deadline on Day 5 your tasks need 20 h, but only 14 h fit before 22:00, even with 8 h of sleep. That is 6 h too much, so the fix is less scope, not less sleep.",
    );
  });
});

describe("cutsStep", () => {
  it("lists every cut and the full total when it fits", () => {
    expect(cutsStep([cut(1), cut(2, 0.5)])).toBe(
      "Cut 2.5 h in total: A fairly long task title number 1 by 2 h, A fairly long task title number 2 by 0.5 h. Then rebalance again to see the new risk.",
    );
  });

  it("keeps the full total and points to the list when many cuts do not fit", () => {
    const step = cutsStep(Array.from({ length: 20 }, (_, i) => cut(i)));
    expect(step.length).toBeLessThanOrEqual(TRIAGE_STEP_MAX_CHARS);
    expect(step).toContain("Cut 40 h in total");
    expect(step).toMatch(/and \d+ more listed above/);
  });

  it("gives a plain step when the solver has no cuts", () => {
    expect(cutsStep([])).toContain("lowest-priority task");
  });
});
