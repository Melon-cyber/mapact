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
const triageBody: TriageRequest = {
  settings,
  tasks: plan.tasks,
  report: simulate(plan, settings),
  rebalance: rebalance(plan, settings),
};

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
    expect(steps.steps.join(" ")).toContain("7.5");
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

  it("admits 12 AI-backed requests across routes in one client window and restores the quota", async () => {
    vi.stubEnv("GEMINI_API_KEY", "qa-only-synthetic-key");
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
    const steps = ["Review scope.", "Keep bedtime.", "Take a break."];
    const dumpRequest = JSON.stringify(dump);
    const triageRequest = JSON.stringify(triageBody);
    for (let pass = 0; pass < 6; pass++) {
      fetchMock.mockResolvedValueOnce(geminiReply({ tasks: [task] }));
      const split = await decompose(request("decompose", dumpRequest));
      expect(DecomposeResponseSchema.parse(await split.json()).aiMode).toBe("gemini");
      fetchMock.mockResolvedValueOnce(geminiReply({ steps }));
      const calm = await triage(request("triage", triageRequest));
      expect(TriageResponseSchema.parse(await calm.json())).toEqual({ aiMode: "gemini", steps });
    }

    now.mockReturnValue(1_599_999);
    const limited = await triage(request("triage", triageRequest));
    expect(limited.status).toBe(200);
    expect(TriageResponseSchema.parse(await limited.json()).aiMode).toBe("fallback");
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
