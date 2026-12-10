import { describe, expect, it } from "vitest";

import { rebalance, simulate } from "@/modules/burnout_engine";
import {
  DecomposeResponseSchema,
  type TriageRequest,
  TriageResponseSchema,
} from "@/shared/contracts/ai";
import { presetById } from "@/shared/presets";

import { decompose, type LlmClient, triage } from "./service";

const llmReturning =
  (text: string | undefined): LlmClient =>
  () =>
    Promise.resolve(text);

function triageRequest(): TriageRequest {
  const preset = presetById("hackathon-school-crunch");
  const plan = {
    startDateIso: "2026-12-14",
    horizonDays: preset.horizonDays,
    tasks: preset.tasks,
    blocks: preset.initialBlocks,
    fixedBusyWindows: preset.fixedBusyWindows,
  };
  const settings = { ...preset.initialConfig, sleepHours: 8 };
  return {
    settings,
    tasks: preset.tasks,
    report: simulate(plan, settings),
    rebalance: rebalance(plan, settings),
  };
}

const dump = {
  text: "IELTS Writing Task 2 + 2 mock tests + physics quiz by Friday",
  horizonDays: 7,
  startDateIso: "2026-12-14",
};

describe("decompose", () => {
  it("falls back deterministically without a key", async () => {
    const res = await decompose(dump, undefined);
    expect(res.aiMode).toBe("fallback");
    expect(DecomposeResponseSchema.safeParse(res).success).toBe(true);
    expect(res.tasks).toHaveLength(3);
    expect(await decompose(dump, undefined)).toEqual(res);
  });

  it("uses valid model output and normalises hours to half-hour steps", async () => {
    const text = JSON.stringify({
      tasks: [
        {
          title: "Physics quiz",
          subject: "Physics",
          requiredHours: 2.3,
          cognitiveType: "deep",
          priority: 9,
          deadlineDay: 12,
          isExam: true,
        },
      ],
    });
    const res = await decompose(dump, llmReturning(text));
    expect(res.aiMode).toBe("gemini");
    expect(res.tasks[0]).toMatchObject({ requiredHours: 2.5, priority: 5, deadlineDay: 7 });
  });

  it("falls back on garbage or a failed model call", async () => {
    expect((await decompose(dump, llmReturning("not json"))).aiMode).toBe("fallback");
    expect((await decompose(dump, llmReturning(undefined))).aiMode).toBe("fallback");
  });
});

describe("triage", () => {
  it("returns three calm steps from report numbers without a key", async () => {
    const res = await triage(triageRequest(), undefined);
    expect(res.aiMode).toBe("fallback");
    expect(TriageResponseSchema.safeParse(res).success).toBe(true);
  });

  it("accepts model steps that only cite known numbers", async () => {
    const req = triageRequest();
    const score = String(req.report.burnoutScore);
    const text = JSON.stringify({
      steps: [
        `Your risk is ${score} out of 100.`,
        "Keep sleep fixed and stop by 22:00.",
        "Move one block to a lighter day.",
      ],
    });
    expect((await triage(req, llmReturning(text))).aiMode).toBe("gemini");
  });

  it("rejects a step with an invented number", async () => {
    const text = JSON.stringify({
      steps: ["Study 13.7 hours on Day 2.", "Keep sleep fixed.", "Take a short walk after lunch."],
    });
    expect((await triage(triageRequest(), llmReturning(text))).aiMode).toBe("fallback");
  });
});
