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

/** Тот же отчёт без результата решателя: путь трёх шагов модели. */
function withoutRebalance(req: TriageRequest): TriageRequest {
  return { settings: req.settings, tasks: req.tasks, report: req.report };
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
    const req = withoutRebalance(triageRequest());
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
    const req = withoutRebalance(triageRequest());
    const text = JSON.stringify({
      steps: ["Study 13.7 hours on Day 2.", "Keep sleep fixed.", "Take a short walk after lunch."],
    });
    expect((await triage(req, llmReturning(text))).aiMode).toBe("fallback");
  });
});

describe("triage of an infeasible week (MPQA-007)", () => {
  /** Ответ Gemini из живого смоука: не то узкое место, срезы на 7 из 7.5 ч, обещание риска 0. */
  const smokeReply = JSON.stringify({
    steps: [
      "Your current schedule is not feasible due to a total deficit of 7.5 hours across the week.",
      "To bring your workload within the 4.5 daily cap, reduce English reading log by 2 hours, Pitch slides polish by 2 hours, Demo video and submission write-up by 3 hours.",
      "Focus on protecting your 8 hours of sleep each night and finishing all study sessions well before 22:00 to keep your burnout score at 0.",
    ],
  });

  it("states the bottleneck and every cut from the solver, whatever the model says", async () => {
    const req = triageRequest();
    if (req.rebalance === undefined || req.rebalance.feasible) throw new Error("expected deficit");
    const res = await triage(req, llmReturning(smokeReply));
    expect(res.aiMode).toBe("fallback");
    const [cause, cuts] = res.steps;
    expect(cause).toContain("Over the whole week your tasks need 30 h, but only 22.5 h fit");
    expect(cause).toContain("7.5 h");
    for (const c of req.rebalance.recommendedCuts)
      expect(cuts).toContain(`${c.taskTitle} by ${String(c.cutHours)} h`);
    expect(cuts).toContain("Cut 7.5 h in total");
    expect(res.steps.join(" ")).not.toMatch(/score|risk is 0/i);
    // Шаг 3 не советует повторять задачу, которую срезы убирают целиком.
    for (const c of req.rebalance.recommendedCuts.filter((x) => x.newHours === 0))
      expect(res.steps[2]).not.toContain(c.taskTitle);
  });

  it("keeps a number-free coach step from the model as step 3", async () => {
    const step =
      "Start each day with the task you dread most, take a short break after every block, and keep your evening stop and a full night of sleep.";
    const res = await triage(triageRequest(), llmReturning(JSON.stringify({ step })));
    expect(res.aiMode).toBe("gemini");
    expect(res.steps[2]).toBe(step);
    expect(res.steps[1]).toContain("Cut 7.5 h in total");
  });

  it("rejects a coach step that promises an outcome or cites other numbers", async () => {
    for (const step of [
      "Keep 8 h of sleep and stop by 22:00 to keep your burnout score at 0.",
      "Spend 3 hours on the demo first, then rest.",
      // MPQA-008: ответы живого ретеста — время и часы сна тоже числа.
      "Focus fully on one task at a time until your hard stop at 22:00, then protect your 8 hours of sleep.",
      "Wrap up by 22:00 so you can get your eight hours of sleep.",
      "Take a twenty minute walk after the hardest block.",
    ]) {
      const res = await triage(triageRequest(), llmReturning(JSON.stringify({ step })));
      expect(res.aiMode).toBe("fallback");
      expect(res.steps[2]).not.toBe(step);
    }
  });

  it("gives the model no numbers to quote in the coach prompt", async () => {
    const prompts: string[] = [];
    const llm: LlmClient = (req) => {
      prompts.push(req.system, req.prompt);
      return Promise.resolve(undefined);
    };
    await triage(triageRequest(), llm);
    const [, prompt = ""] = prompts;
    expect(prompt).not.toMatch(/\d/);
  });

  it("leaves task titles with numbers out of the coach prompt", async () => {
    const prompts: string[] = [];
    const llm: LlmClient = (req) => {
      prompts.push(req.prompt);
      return Promise.resolve(undefined);
    };
    const req = triageRequest();
    const [first, ...rest] = req.tasks;
    if (first === undefined) throw new Error("fixture has no tasks");
    for (const title of ["Algebra II test", "Algebra test"])
      await triage({ ...req, tasks: [{ ...first, title }, ...rest] }, llm);
    const titles = prompts.map(
      (p) => (JSON.parse(p) as { tasksAfterCuts: string[] }).tasksAfterCuts,
    );
    expect(titles[0]).not.toContain("Algebra II test");
    expect(titles[1]).toContain("Algebra test");
  });

  it("is the same offline, so the card reads the same without a key", async () => {
    const offline = await triage(triageRequest(), undefined);
    const online = await triage(triageRequest(), llmReturning(smokeReply));
    expect(offline.steps.slice(0, 2)).toEqual(online.steps.slice(0, 2));
  });
});
