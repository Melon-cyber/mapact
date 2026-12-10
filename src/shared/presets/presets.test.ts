import { describe, expect, it } from "vitest";

import { PlanSchema } from "../contracts/plan";
import { PresetSchema } from "../contracts/preset";
import { PRESETS } from "./index";

describe("presets", () => {
  it.each(PRESETS.map((p) => [p.id, p] as const))("%s is a valid preset and plan", (_, preset) => {
    expect(PresetSchema.safeParse(preset).success).toBe(true);
    const plan = PlanSchema.safeParse({
      startDateIso: "2026-12-14",
      horizonDays: preset.horizonDays,
      tasks: preset.tasks,
      blocks: preset.initialBlocks,
      fixedBusyWindows: preset.fixedBusyWindows,
    });
    expect(plan.error?.issues ?? []).toEqual([]);
  });

  it("has unique block ids and blocks that do not overlap busy windows or each other", () => {
    for (const preset of PRESETS) {
      const ids = preset.initialBlocks.map((b) => b.id);
      expect(new Set(ids).size).toBe(ids.length);
      const intervals = [...preset.initialBlocks, ...preset.fixedBusyWindows];
      for (const [i, a] of intervals.entries()) {
        for (const b of intervals.slice(i + 1)) {
          const overlap =
            a.dayIndex === b.dayIndex && a.startMinute < b.endMinute && b.startMinute < a.endMinute;
          expect(overlap, `${preset.id}: day ${String(a.dayIndex)}`).toBe(false);
        }
      }
    }
  });

  it("main exams of Finals and IELTS are due on day 2 or later (spec D2)", () => {
    for (const preset of PRESETS.filter((p) => p.id !== "hackathon-school-crunch")) {
      for (const task of preset.tasks.filter((t) => t.isExam))
        expect(task.deadlineDay).toBeGreaterThanOrEqual(2);
    }
  });
});
