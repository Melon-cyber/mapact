import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { rebalance, simulate } from "@/modules/burnout_engine";
import {
  DecomposeResponseSchema,
  TriageResponseSchema,
  type TriageRequest,
} from "@/shared/contracts/ai";
import { presetById } from "@/shared/presets";

import { fromPreset } from "./mapact-fixtures";

vi.mock("server-only", () => ({}));

const fetchMock = vi.fn<typeof fetch>();
const dump = {
  text: "IELTS Writing Task 2 + 2 mock tests + physics quiz by Friday",
  startDateIso: "2026-12-10",
  horizonDays: 5,
};
const preset = presetById("hackathon-school-crunch");
const plan = fromPreset(preset);
const settings = { ...preset.initialConfig, sleepHours: 8 };
const rebalanced = rebalance(plan, settings);
const triageBody: TriageRequest = {
  settings,
  tasks: plan.tasks,
  report: simulate(rebalanced.feasible ? rebalanced.plan : rebalanced.partialPlan, settings),
  rebalance: rebalanced,
};

const smokeSteps = [
  "Your schedule has a deficit of 7.5 hours for the week, primarily driven by Day 1 exceeding the daily cap hours of 4.5.",
  "To balance your workload, apply the recommended cuts of 2 hours on English reading log, 2 hours on Pitch slides polish, and 3 hours on Demo video and submission write-up.",
  "Maintain your 8 hours of sleep and ensure all study sessions finish before 22:00 to keep your burnout score at 0.",
] as const;

function expectHackathonFacts([cause, cuts]: readonly [string, string, string]): void {
  expect(cause).toContain("Over the whole week your tasks need 30 h, but only 22.5 h fit");
  expect(cause).toContain("7.5 h too much");
  expect(cuts).toContain("Cut 7.5 h in total");
  expect(cuts).toContain("English reading log by 2 h");
  expect(cuts).toContain("Pitch slides polish by 2 h");
  expect(cuts).toContain("Demo video and submission write-up by 3 h");
  expect(cuts).toContain("Hackathon MVP build by 0.5 h");
  const hours = cuts
    .split(" by ")
    .slice(1)
    .map((entry) => Number(entry.split(" h", 1)[0]));
  expect(hours.reduce((total, value) => total + value, 0)).toBe(7.5);
}

beforeEach(() => {
  vi.resetModules();
  fetchMock.mockReset();
  fetchMock.mockRejectedValue(new Error("QA test did not configure an upstream response"));
  vi.stubGlobal("fetch", fetchMock);
  vi.stubEnv("GEMINI_API_KEY", "");
  vi.stubEnv("GEMINI_MODEL", "qa-primary");
  vi.stubEnv("GEMINI_FALLBACK_MODEL", "qa-secondary");
  vi.spyOn(console, "warn").mockImplementation(() => undefined);
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const routes = async () => ({
  decompose: (await import("@/app/api/decompose/route")).POST,
  triage: (await import("@/app/api/triage/route")).POST,
});

function request(route: "decompose" | "triage", body: string, client = "192.0.2.1"): Request {
  return new Request(`http://localhost/api/${route}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-vercel-forwarded-for": client },
    body,
  });
}

function geminiReply(payload: unknown): Response {
  return Response.json({
    candidates: [{ content: { parts: [{ text: JSON.stringify(payload) }] } }],
  });
}

describe("AC-6: ai_triage at the HTTP boundary", () => {
  it("returns schema-valid deterministic 200 fallbacks for both routes with no key", async () => {
    const { decompose, triage } = await routes();
    const split = () => decompose(request("decompose", JSON.stringify(dump)));
    const calm = () => triage(request("triage", JSON.stringify(triageBody)));
    const result = await split();
    const advice = await calm();
    expect([result.status, advice.status]).toEqual([200, 200]);
    const tasks = DecomposeResponseSchema.parse(await result.json());
    const steps = TriageResponseSchema.parse(await advice.json());
    expect(tasks.aiMode).toBe("fallback");
    expect(tasks.tasks).toHaveLength(3);
    expect(tasks.tasks.at(-1)?.deadlineDay).toBe(1);
    expect(steps.aiMode).toBe("fallback");
    expect(steps.steps).toHaveLength(3);
    expectHackathonFacts(steps.steps);
    expect(steps.steps.join(" ")).not.toContain("burnout score at 0");
    expect(await (await split()).json()).toEqual(tasks);
    expect(await (await calm()).json()).toEqual(steps);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it.each([
    {
      failure: "429",
      respond: () => Promise.resolve(new Response(null, { status: 429 })),
    },
    {
      failure: "timeout",
      respond: () => Promise.reject(new DOMException("QA timeout", "TimeoutError")),
    },
  ])("returns fallback for both routes after $failure on both models", async ({ respond }) => {
    vi.stubEnv("GEMINI_API_KEY", "qa-only-synthetic-key");
    fetchMock.mockImplementation(respond);
    const { decompose, triage } = await routes();
    const result = await decompose(request("decompose", JSON.stringify(dump)));
    const advice = await triage(request("triage", JSON.stringify(triageBody)));
    expect([result.status, advice.status]).toEqual([200, 200]);
    expect(DecomposeResponseSchema.parse(await result.json()).aiMode).toBe("fallback");
    expect(TriageResponseSchema.parse(await advice.json()).aiMode).toBe("fallback");
    expect(
      fetchMock.mock.calls.map(
        ([input]) => new URL(input instanceof Request ? input.url : input).pathname,
      ),
    ).toEqual([
      "/v1beta/models/qa-primary:generateContent",
      "/v1beta/models/qa-secondary:generateContent",
      "/v1beta/models/qa-primary:generateContent",
      "/v1beta/models/qa-secondary:generateContent",
    ]);
  });

  it.each([
    { label: "the recorded three-step reply (MPQA-007)", reply: { steps: smokeSteps } },
    { label: "its risk promise in the new format (MPQA-007)", reply: { step: smokeSteps[2] } },
    { label: "a clock time (MPQA-008)", reply: { step: "Wrap up by 22:00." } },
    {
      label: "hours written in digits (MPQA-008)",
      reply: { step: "Protect your 8 hours of sleep." },
    },
    {
      label: "hours written in words (MPQA-008)",
      reply: { step: "Protect your eight hours of sleep." },
    },
  ])("preserves solver facts and uses fallback after $label", async ({ reply }) => {
    const { triage } = await routes();
    const send = () => triage(request("triage", JSON.stringify(triageBody)));
    const offline = TriageResponseSchema.parse(await (await send()).json());
    expect(offline.aiMode).toBe("fallback");

    vi.stubEnv("GEMINI_API_KEY", "qa-only-synthetic-key");
    fetchMock.mockResolvedValueOnce(geminiReply(reply));
    const response = await send();
    expect(response.status).toBe(200);
    const result = TriageResponseSchema.parse(await response.json());
    expect(result).toEqual(offline);
    expectHackathonFacts(result.steps);
    expect(result.steps.join(" ")).not.toContain("burnout score at 0");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("sends only safe remaining Hackathon titles and keeps solver steps in both modes", async () => {
    const { triage } = await routes();
    const send = () => triage(request("triage", JSON.stringify(triageBody)));
    const offline = TriageResponseSchema.parse(await (await send()).json());
    expectHackathonFacts(offline.steps);
    expect(triageBody.tasks.map((task) => task.title)).toContain("Algebra II test");

    vi.stubEnv("GEMINI_API_KEY", "qa-only-synthetic-key");
    const step = "Focus on the task in front of you.";
    fetchMock.mockResolvedValueOnce(geminiReply({ step }));
    const accepted = TriageResponseSchema.parse(await (await send()).json());
    expect(accepted).toEqual({ aiMode: "gemini", steps: [...offline.steps.slice(0, 2), step] });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const body = fetchMock.mock.calls[0]?.[1]?.body;
    if (typeof body !== "string") throw new Error("Expected a JSON body for Gemini");
    expect(body).not.toContain("Algebra II test");
    const payload = JSON.parse(body) as { contents: [{ parts: [{ text: string }] }] };
    expect(JSON.parse(payload.contents[0].parts[0].text)).toMatchObject({
      tasksAfterCuts: ["Chemistry unit test", "Hackathon MVP build"],
    });

    fetchMock.mockResolvedValueOnce(geminiReply({ step: "Start with Algebra II test." }));
    expect(TriageResponseSchema.parse(await (await send()).json())).toEqual(offline);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("uses fallback when Gemini spells out sixty (MPQA-008)", async () => {
    const { triage } = await routes();
    vi.stubEnv("GEMINI_API_KEY", "qa-only-synthetic-key");
    const step = "Take a sixty minute break before your evening stop.";
    fetchMock.mockResolvedValueOnce(geminiReply({ step }));

    const response = await triage(request("triage", JSON.stringify(triageBody)));
    expect(response.status).toBe(200);
    const result = TriageResponseSchema.parse(await response.json());
    expect(result.aiMode).toBe("fallback");
  });

  it("uses fallback for a lowercase Roman chapter number (MPQA-008)", async () => {
    const { triage } = await routes();
    vi.stubEnv("GEMINI_API_KEY", "qa-only-synthetic-key");
    fetchMock.mockResolvedValueOnce(
      geminiReply({ step: "Finish chapter iv before the evening stop." }),
    );

    const response = await triage(request("triage", JSON.stringify(triageBody)));
    expect(response.status).toBe(200);
    expect(TriageResponseSchema.parse(await response.json()).aiMode).toBe("fallback");
  });

  it("admits 12 AI-backed requests across routes in one client window and restores the quota", async () => {
    const now = vi.spyOn(Date, "now").mockReturnValue(1_000_000);
    const { decompose, triage } = await routes();
    const task = {
      title: "Review",
      subject: "Physics",
      priority: 4,
      deadlineDay: 1,
      requiredHours: 1,
      cognitiveType: "review",
      isExam: true,
    };
    const step = "Take a short break after each study block.";
    const dumpRequest = JSON.stringify(dump);
    const triageRequest = JSON.stringify(triageBody);
    const offline = TriageResponseSchema.parse(
      await (await triage(request("triage", triageRequest))).json(),
    );
    expect(offline.aiMode).toBe("fallback");
    expectHackathonFacts(offline.steps);
    vi.stubEnv("GEMINI_API_KEY", "qa-only-synthetic-key");

    for (let pass = 0; pass < 6; pass++) {
      fetchMock.mockResolvedValueOnce(geminiReply({ tasks: [task] }));
      const split = await decompose(request("decompose", dumpRequest));
      expect(DecomposeResponseSchema.parse(await split.json()).aiMode).toBe("gemini");
      fetchMock.mockResolvedValueOnce(geminiReply({ step }));
      const calm = await triage(request("triage", triageRequest));
      expect(calm.status).toBe(200);
      expect(TriageResponseSchema.parse(await calm.json())).toEqual({
        aiMode: "gemini",
        steps: [offline.steps[0], offline.steps[1], step],
      });
    }

    now.mockReturnValue(1_599_999);
    const limited = await triage(request("triage", triageRequest));
    expect(limited.status).toBe(200);
    expect(TriageResponseSchema.parse(await limited.json())).toEqual(offline);
    expect(fetchMock).toHaveBeenCalledTimes(12);

    fetchMock.mockResolvedValueOnce(geminiReply({ tasks: [task] }));
    const other = await decompose(request("decompose", dumpRequest, "192.0.2.2"));
    expect(DecomposeResponseSchema.parse(await other.json()).aiMode).toBe("gemini");
    now.mockReturnValue(1_600_000);
    fetchMock.mockResolvedValueOnce(geminiReply({ tasks: [task] }));
    const reopened = await decompose(request("decompose", dumpRequest));
    expect(DecomposeResponseSchema.parse(await reopened.json()).aiMode).toBe("gemini");
    expect(fetchMock).toHaveBeenCalledTimes(14);
  });

  it("rejects malformed, oversized and out-of-contract requests before calling Gemini", async () => {
    vi.stubEnv("GEMINI_API_KEY", "qa-only-synthetic-key");
    const { decompose, triage } = await routes();
    const boundary = await decompose(
      request("decompose", JSON.stringify({ ...dump, text: "a".repeat(2000) }), "192.0.2.8"),
    );
    expect(boundary.status).toBe(200);
    fetchMock.mockClear();
    const tooLong = await decompose(
      request("decompose", JSON.stringify({ ...dump, text: "a".repeat(2001) })),
    );
    const oversize = await triage(request("triage", "a".repeat(65_537)));
    const jsonError = await decompose(request("decompose", "{"));
    const shapeError = await triage(request("triage", "{}"));
    expect([tooLong.status, oversize.status, jsonError.status, shapeError.status]).toEqual([
      400, 413, 400, 400,
    ]);
    expect(await jsonError.json()).toEqual({ error: "invalid_json" });
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
