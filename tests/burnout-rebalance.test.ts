import { describe, expect, it } from "vitest";

import { applyCuts, rebalance, simulate } from "@/modules/burnout_engine";
import { type Plan, PlanSchema } from "@/shared/contracts/plan";
import { RebalanceResultSchema } from "@/shared/contracts/rebalance";
import { PRESETS, presetById } from "@/shared/presets";

import { block, fromPreset, planOf, protectedSettings, studyTask } from "./mapact-fixtures";

const sumBlocks = (plan: Plan, taskId: string) =>
  plan.blocks.reduce(
    (hours, block) =>
      hours + (block.taskId === taskId ? (block.endMinute - block.startMinute) / 60 : 0),
    0,
  );

function verifyLayout(plan: Plan, capacity: readonly number[], complete: boolean) {
  expect(PlanSchema.safeParse(plan).success).toBe(true);
  const deadlines = new Map(plan.tasks.map((task) => [task.id, task.deadlineDay]));
  for (const [index, own] of plan.blocks.entries()) {
    expect(own.dayIndex).toBeLessThan(deadlines.get(own.taskId) ?? -1);
    expect(own.startMinute).toBeGreaterThanOrEqual(420);
    expect(own.endMinute).toBeLessThanOrEqual(1320);
    expect(
      plan.fixedBusyWindows.some(
        (other) =>
          other.dayIndex === own.dayIndex &&
          own.startMinute < other.endMinute &&
          other.startMinute < own.endMinute,
      ),
    ).toBe(false);
    const previous = plan.blocks.at(index - 1);
    if (index > 0 && previous?.dayIndex === own.dayIndex) {
      expect(previous.endMinute).toBeLessThanOrEqual(own.startMinute);
    }
  }
  for (const [day, cap] of capacity.entries()) {
    const used = plan.blocks
      .filter((item) => item.dayIndex === day)
      .reduce((hours, item) => hours + (item.endMinute - item.startMinute) / 60, 0);
    expect(used).toBeLessThanOrEqual(cap);
  }
  for (const task of plan.tasks) {
    const used = sumBlocks(plan, task.id);
    if (complete) expect(used).toBe(task.requiredHours);
    else expect(used).toBeLessThanOrEqual(task.requiredHours);
  }
}

describe("presets through the public engine", () => {
  it.each(PRESETS)("validates the protected schedule and proof for $id", (preset) => {
    const plan = fromPreset(preset);
    const settings = { ...preset.initialConfig, sleepHours: 8 };
    const result = RebalanceResultSchema.parse(rebalance(plan, settings));
    expect(result).toEqual(rebalance(plan, settings));
    verifyLayout(
      result.feasible ? result.plan : result.partialPlan,
      result.capacityByDay,
      result.feasible,
    );
    if (!result.feasible) {
      const trimmed = applyCuts(plan, result.recommendedCuts);
      const after = RebalanceResultSchema.parse(rebalance(trimmed, settings));
      expect(after.feasible).toBe(true);
      if (after.feasible) verifyLayout(after.plan, after.capacityByDay, true);
    }
  });

  it("starts Finals at CRITICAL and makes the sleep-protected plan safer and more ready", () => {
    const preset = presetById("finals-week-collapse");
    const plan = fromPreset(preset);
    const before = simulate(plan, preset.initialConfig);
    expect(before.level).toBe("CRITICAL");
    const settings = { ...preset.initialConfig, sleepHours: 8 };
    const result = rebalance(plan, settings);
    expect(result.feasible).toBe(true);
    if (!result.feasible) return;
    const after = simulate(result.plan, settings);
    expect(after.burnoutScore).toBeLessThan(before.burnoutScore);
    expect(after.averageRetentionPct).toBeGreaterThan(before.averageRetentionPct);
  });

  it("raises IELTS readiness by redistribution alone, at the same sleep setting", () => {
    const preset = presetById("ielts-sprint-7-days");
    const plan = fromPreset(preset);
    const result = rebalance(plan, preset.initialConfig);
    expect(result.feasible).toBe(true);
    if (!result.feasible) return;
    const after = simulate(result.plan, preset.initialConfig);
    expect(after.averageRetentionPct).toBeGreaterThan(
      simulate(plan, preset.initialConfig).averageRetentionPct,
    );
  });

  it("proves an exact 7.5-hour shortage for Hackathon at 8 hours of sleep", () => {
    const preset = presetById("hackathon-school-crunch");
    const plan = fromPreset(preset);
    const result = rebalance(plan, { ...preset.initialConfig, sleepHours: 8 });
    expect(result.feasible).toBe(false);
    if (result.feasible) return;
    expect(result.capacityByDay).toEqual([4.5, 4.5, 4.5, 4.5, 4.5]);
    expect(result.deficitHours).toBe(7.5);
    expect(result.prefixChecks.at(-1)).toEqual({
      deadlineDay: 5,
      requiredHours: 30,
      capacityHours: 22.5,
      deficitHours: 7.5,
    });
    expect(result.recommendedCuts.reduce((hours, cut) => hours + cut.cutHours, 0)).toBe(7.5);
  });
});

describe("AC-5: deadline prefixes and safe slot selection", () => {
  it("cuts within the earliest bottleneck, preferring admin then review on equal priority", () => {
    const plan = planOf({
      tasks: [
        studyTask("admin", { requiredHours: 1, deadlineDay: 1, cognitiveType: "admin" }),
        studyTask("review", { requiredHours: 2, deadlineDay: 1, cognitiveType: "review" }),
        studyTask("deep", { requiredHours: 1, deadlineDay: 1 }),
        studyTask("later", { requiredHours: 2, deadlineDay: 2, priority: 1 }),
      ],
      blocks: [block("admin", 0, 420), block("review", 0, 480, 90), block("later", 1, 420)],
      fixedBusyWindows: [{ dayIndex: 0, startMinute: 540, endMinute: 1320, label: "School" }],
    });
    const result = RebalanceResultSchema.parse(rebalance(plan, protectedSettings));
    expect(result.feasible).toBe(false);
    if (result.feasible) return;
    expect(result.deficitHours).toBe(2);
    expect(result.prefixChecks).toEqual([
      { deadlineDay: 1, requiredHours: 4, capacityHours: 2, deficitHours: 2 },
      { deadlineDay: 2, requiredHours: 6, capacityHours: 6, deficitHours: 0 },
    ]);
    expect(result.recommendedCuts).toMatchObject([
      {
        taskId: "admin",
        bottleneckDeadlineDay: 1,
        cutHours: 1,
        newHours: 0,
        reasonCode: "admin_task_first",
      },
      {
        taskId: "review",
        bottleneckDeadlineDay: 1,
        cutHours: 1,
        newHours: 1,
        reasonCode: "review_before_deep",
      },
    ]);
    const trimmed = applyCuts(plan, result.recommendedCuts);
    expect(trimmed.tasks.map((task) => task.id)).toEqual(["review", "deep", "later"]);
    expect(sumBlocks(trimmed, "review")).toBe(1);
    expect(trimmed.blocks.find((item) => item.taskId === "later")).toEqual(plan.blocks[2]);
    expect(applyCuts(trimmed, result.recommendedCuts)).toEqual(trimmed);
    expect(rebalance(trimmed, protectedSettings).feasible).toBe(true);
  });

  it("breaks cognitive-type ties by scope and covers a later deficit after cutting the early prefix", () => {
    const plan = planOf({
      tasks: [
        studyTask("large", { requiredHours: 4, deadlineDay: 1 }),
        studyTask("small", { requiredHours: 1, deadlineDay: 1 }),
        studyTask("later", { requiredHours: 8, deadlineDay: 2, priority: 1 }),
      ],
    });
    const result = RebalanceResultSchema.parse(rebalance(plan, protectedSettings));
    expect(result.feasible).toBe(false);
    if (result.feasible) return;
    expect(result.deficitHours).toBe(5);
    expect(result.recommendedCuts).toMatchObject([
      {
        taskId: "large",
        cutHours: 1,
        bottleneckDeadlineDay: 1,
        reasonCode: "oversized_scope_in_bottleneck",
      },
      {
        taskId: "later",
        cutHours: 4,
        bottleneckDeadlineDay: 2,
        reasonCode: "lowest_priority_in_bottleneck",
      },
    ]);
    expect(rebalance(applyCuts(plan, result.recommendedCuts), protectedSettings).feasible).toBe(
      true,
    );
  });

  it("uses aligned slots around overlapping windows and treats chronotype as a preference", () => {
    const task = studyTask("urgent", { deadlineDay: 1, requiredHours: 1 });
    const plan = planOf({
      tasks: [task],
      fixedBusyWindows: [
        { dayIndex: 0, startMinute: 0, endMinute: 431, label: "Early" },
        { dayIndex: 0, startMinute: 473, endMinute: 1000, label: "School" },
        { dayIndex: 0, startMinute: 975, endMinute: 1290, label: "Club" },
      ],
    });
    const result = RebalanceResultSchema.parse(rebalance(plan, protectedSettings));
    expect(result.feasible).toBe(false);
    if (result.feasible) return;
    expect(result.capacityByDay[0]).toBe(0.5);
    expect(result.partialPlan.blocks).toMatchObject([{ startMinute: 1290, endMinute: 1320 }]);
    expect(result.prefixChecks[0]?.deficitHours).toBe(0.5);

    const open = planOf({ tasks: [task] });
    for (const [chronotype, startMinute] of [
      ["morning", 420],
      ["balanced", 900],
      ["night_owl", 1020],
    ] as const) {
      const choice = rebalance(open, { ...protectedSettings, chronotype });
      expect(choice.feasible).toBe(true);
      if (choice.feasible) expect(choice.plan.blocks[0]?.startMinute).toBe(startMinute);
    }
  });

  it("keeps the eve under half until older days are filled", () => {
    const task = studyTask("exam", { deadlineDay: 2, requiredHours: 5 });
    const settings = { ...protectedSettings, dailyCapHours: 3 };
    const open = rebalance(planOf({ tasks: [task] }), settings);
    const hoursOnEve = (plan: Plan) =>
      sumBlocks({ ...plan, blocks: plan.blocks.filter((item) => item.dayIndex === 1) }, task.id);
    expect(open.feasible).toBe(true);
    if (open.feasible) expect(hoursOnEve(open.plan)).toBe(2.5);
    const squeezed = rebalance(
      planOf({
        tasks: [task],
        fixedBusyWindows: [{ dayIndex: 0, startMinute: 540, endMinute: 1320, label: "School" }],
      }),
      settings,
    );
    expect(squeezed.feasible).toBe(true);
    if (squeezed.feasible) expect(hoursOnEve(squeezed.plan)).toBe(3);
  });

  it("supports the pure deadline-0 edge from the specification before 09:00", () => {
    const outsideSchema = {
      ...planOf(),
      tasks: [studyTask("same-day", { deadlineDay: 0, requiredHours: 2.5 })],
    };
    expect(PlanSchema.safeParse(outsideSchema).success).toBe(false);
    const result = rebalance(outsideSchema, protectedSettings);
    expect(result.feasible).toBe(false);
    if (result.feasible) return;
    expect(result.prefixChecks).toEqual([
      { deadlineDay: 0, requiredHours: 2.5, capacityHours: 2, deficitHours: 0.5 },
    ]);
    expect(
      result.partialPlan.blocks.every((own) => own.dayIndex === 0 && own.endMinute <= 540),
    ).toBe(true);
  });
});
