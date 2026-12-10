import { describe, expect, it } from "vitest";

import { sleepByDay } from "./core/load_model";
import { retentionFor } from "./core/retention_model";

describe("continuous values before report rounding", () => {
  it("computes the exact sleep recurrence and derived cap", () => {
    const [first, second, third] = sleepByDay(
      { sleepHours: 5.5, dailyCapHours: 5, chronotype: "balanced" },
      3,
    );
    expect(first).toEqual({ sleepDebt: 2.5, efficiency: 0.8, effectiveCap: 4 });
    expect(second).toEqual({ sleepDebt: 3.75, efficiency: 0.7, effectiveCap: 3.5 });
    expect(third?.efficiency).toBeCloseTo(0.65);
  });

  it("keeps coverage and the consolidation threshold separate", () => {
    const task = {
      id: "review",
      title: "Review",
      subject: "Math",
      requiredHours: 1,
      priority: 1,
      deadlineDay: 1,
      cognitiveType: "review",
      isExam: true,
    } as const;
    const blocks = [
      { id: "morning", taskId: task.id, dayIndex: 1, startMinute: 420, endMinute: 480 },
    ];
    expect(retentionFor(task, blocks, [1, 0.8], 6.5)).toEqual({
      taskId: task.id,
      studyDays: 1,
      coverage: 0.8,
      retentionPct: 80,
    });
    expect(retentionFor(task, blocks, [1, 0.8], 6).retentionPct).toBe(70);
  });
});
