import { describe, expect, it } from "vitest";

import { simulate } from "@/modules/burnout_engine";
import { BurnoutReportSchema } from "@/shared/contracts/report";
import { PRESETS } from "@/shared/presets";

import { block, fromPreset, planOf, protectedSettings, studyTask } from "./mapact-fixtures";

describe("AC-3: deterministic load and memory", () => {
  it("implements cognitive weights, part-of-day splitting and a per-subject switch tax", () => {
    const deep = studyTask("deep", { deadlineDay: 7 });
    const review = studyTask("review", {
      deadlineDay: 7,
      cognitiveType: "review",
      subject: deep.subject,
    });
    const admin = studyTask("admin", { deadlineDay: 7, cognitiveType: "admin" });
    const plan = planOf({
      tasks: [deep, review, admin],
      blocks: [block(deep.id, 0, 390), block(review.id, 0, 690), block(admin.id, 0, 990)],
    });
    const report = BurnoutReportSchema.parse(simulate(plan, protectedSettings));
    expect(report.days[0]).toMatchObject({
      byPart: { morning: 1, afternoon: 1, evening: 0.5, night: 0.5 },
      scheduledHours: 3,
      switchTax: 0.25,
    });
    expect(report.days[0]?.weightedLoad).toBeCloseTo(2.25);
    expect(report.reasons.some((reason) => reason.code === "late_night_block")).toBe(false);
    expect(report.reasons).toContainEqual({ code: "context_switching", dayIndex: 0, hours: 0.25 });
    expect(simulate(plan, protectedSettings)).toEqual(report);
  });

  it("increases overload on subject switches and worsens risk and retention as sleep is reduced", () => {
    const one = studyTask("one");
    const two = studyTask("two", { requiredHours: 2 });
    const blocks = [
      block(one.id, 0, 420, 90),
      block(one.id, 0, 510, 90),
      block(two.id, 0, 600, 90),
    ];
    const switched = planOf({ tasks: [one, two], blocks });
    const same = planOf({ tasks: [one, { ...two, subject: one.subject }], blocks });
    const rest = simulate(switched, protectedSettings);
    const mono = simulate(same, protectedSettings);
    const under = simulate(switched, { ...protectedSettings, sleepHours: 6 });
    const sleepLess = simulate(switched, { ...protectedSettings, sleepHours: 5 });
    expect(rest.penalties.overload).toBeGreaterThan(mono.penalties.overload);
    expect(under.burnoutScore).toBeGreaterThan(rest.burnoutScore);
    expect(under.averageRetentionPct).toBeLessThan(rest.averageRetentionPct);
    expect(sleepLess.burnoutScore).toBeGreaterThanOrEqual(under.burnoutScore);
    expect(sleepLess.averageRetentionPct).toBeLessThanOrEqual(under.averageRetentionPct);
    expect(under.days.slice(0, 3).map((day) => day.sleepDebt)).toEqual([2, 3, 3.5]);
  });

  it("raises readiness with spaced practice and keeps same-day stability invariant to cuts", () => {
    const task = studyTask("exam", { deadlineDay: 4 });
    const get = (blocks: ReturnType<typeof block>[]) =>
      simulate(planOf({ tasks: [task], blocks }), protectedSettings).retention[0];
    const spaced = get([1, 2, 3].map((day) => block(task.id, day, 900)));
    const crammed = get([900, 990].map((start) => block(task.id, 3, start, 90)));
    const split = get(
      [900, 930, 960, 990, 1020, 1050].map((start) => block(task.id, 3, start, 30)),
    );
    expect(spaced).toEqual({ taskId: task.id, studyDays: 3, coverage: 1, retentionPct: 82 });
    expect(crammed).toEqual({ taskId: task.id, studyDays: 1, coverage: 1, retentionPct: 56 });
    expect(split).toEqual(crammed);
  });

  it("flags the union of late and cram blocks, and does not flag a last-minute share of exactly half", () => {
    const exam = studyTask("exam", { requiredHours: 3, deadlineDay: 3 });
    const other = studyTask("other", { requiredHours: 2, deadlineDay: 3 });
    const both = block(exam.id, 2, 1290, 90);
    const morning = block(exam.id, 3, 420, 30);
    const onlyNight = block(other.id, 0, 1320);
    const plan = planOf({
      tasks: [exam, other],
      blocks: [block(exam.id, 1, 420), both, morning, onlyNight, block(other.id, 2, 420)],
    });
    const report = BurnoutReportSchema.parse(simulate(plan, protectedSettings));
    expect(report.cramBlockIds).toEqual([both.id, morning.id, onlyNight.id]);
    expect(report.flaggedCramHours).toBe(3);
    expect(report.penalties.cram).toBe(12);
    expect(report.reasons).toContainEqual({ code: "late_night_block", dayIndex: 2, hours: 1 });
  });

  it("weights readiness by task priority, includes unscheduled work and bounds the score", () => {
    const active = studyTask("exam", { requiredHours: 1, priority: 5 });
    const empty = studyTask("empty", { requiredHours: 1, priority: 1 });
    const plan = planOf({ tasks: [active, empty], blocks: [block(active.id, 0, 900)] });
    const report = BurnoutReportSchema.parse(simulate(plan, protectedSettings));
    expect(report.averageRetentionPct).toBe(12);
    expect(report.reasons).toContainEqual({ code: "task_unscheduled", taskId: empty.id, hours: 1 });
    expect(simulate(planOf(), protectedSettings)).toMatchObject({
      burnoutScore: 0,
      averageRetentionPct: 0,
    });
    const max = planOf({
      tasks: [active],
      blocks: Array.from({ length: 400 }, () => block(active.id, 2, 1320, 90)),
    });
    expect(
      BurnoutReportSchema.parse(
        simulate(max, {
          ...protectedSettings,
          sleepHours: 5,
        }),
      ).burnoutScore,
    ).toBe(100);
  });
});

describe("AC-2/3: preset hot-path performance and schema", () => {
  it.each(PRESETS)("simulates $id with p95 below 10 ms on this host", (preset) => {
    const plan = fromPreset(preset);
    const settings = preset.initialConfig;
    const reference = BurnoutReportSchema.parse(simulate(plan, settings));
    expect(simulate(plan, settings)).toEqual(reference);
    for (let warmup = 0; warmup < 32; warmup++) simulate(plan, settings);
    const durations = Array.from({ length: 200 }, () => {
      const start = performance.now();
      simulate(plan, settings);
      return performance.now() - start;
    }).sort((a, b) => a - b);
    expect(durations[189]).toBeLessThan(10);
  });
});
