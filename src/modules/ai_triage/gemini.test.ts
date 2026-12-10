import { describe, expect, it } from "vitest";

import { createGeminiClient, generateJson, type GeminiDeps, thinkingFor } from "./adapters/gemini";

type Call = Readonly<{ url: string; init: RequestInit | undefined }>;

const urlOf = (input: string | URL | Request): string =>
  typeof input === "string" ? input : input instanceof URL ? input.href : input.url;

function fakeFetch(responses: readonly (Response | Error)[]) {
  const calls: Call[] = [];
  const impl: typeof fetch = (input, init) => {
    calls.push({ url: urlOf(input), init });
    const next = responses[calls.length - 1];
    if (next === undefined) return Promise.reject(new Error("unexpected call"));
    return next instanceof Error ? Promise.reject(next) : Promise.resolve(next);
  };
  return { fetch: impl, calls };
}

const ok = (text: string) =>
  Response.json({ candidates: [{ content: { parts: [{ text }] } }] }, { status: 200 });
const status = (code: number) => new Response("{}", { status: code });
const request = { system: "sys", prompt: "go", temperature: 0.5 };
const deps = (f: typeof fetch): GeminiDeps => ({
  fetch: f,
  apiKey: "test-key",
  models: ["model-a", "model-b"],
  timeoutMs: 1000,
});

describe("generateJson", () => {
  it("sends the key only in the header and asks for JSON", async () => {
    const fake = fakeFetch([ok('{"question":"Why?"}')]);
    const outcome = await generateJson(deps(fake.fetch), request);
    expect(outcome).toEqual({ ok: true, text: '{"question":"Why?"}', model: "model-a" });
    const call = fake.calls[0];
    expect(call?.url).toContain("/models/model-a:generateContent");
    expect(call?.url).not.toContain("test-key");
    expect(new Headers(call?.init?.headers).get("x-goog-api-key")).toBe("test-key");
    const body = call?.init?.body;
    expect(typeof body === "string" ? body : "").toContain('"responseMimeType":"application/json"');
  });

  it("falls through to the next model on 429", async () => {
    const fake = fakeFetch([status(429), ok("{}")]);
    const outcome = await generateJson(deps(fake.fetch), request);
    expect(outcome.ok && outcome.model).toBe("model-b");
  });

  it("stops on a rejected key without trying other models", async () => {
    const fake = fakeFetch([status(403)]);
    expect(await generateJson(deps(fake.fetch), request)).toEqual({
      ok: false,
      reason: "rejected",
    });
    expect(fake.calls).toHaveLength(1);
  });

  it("reports rate limiting when every model is exhausted", async () => {
    const fake = fakeFetch([status(429), status(429)]);
    expect(await generateJson(deps(fake.fetch), request)).toEqual({
      ok: false,
      reason: "rate_limited",
    });
  });

  it("treats a network error and an empty reply as failures", async () => {
    const fake = fakeFetch([new TypeError("offline"), ok("  ")]);
    expect(await generateJson(deps(fake.fetch), request)).toEqual({ ok: false, reason: "empty" });
  });

  it("skips thought parts", async () => {
    const body = {
      candidates: [{ content: { parts: [{ text: "hmm", thought: true }, { text: "{}" }] } }],
    };
    const fake = fakeFetch([Response.json(body)]);
    const outcome = await generateJson(deps(fake.fetch), request);
    expect(outcome.ok && outcome.text).toBe("{}");
  });
});

describe("createGeminiClient", () => {
  it("returns undefined and reports the reason on failure", async () => {
    const reasons: string[] = [];
    const client = createGeminiClient(deps(fakeFetch([status(429), status(500)]).fetch), (r) =>
      reasons.push(r),
    );
    expect(await client(request)).toBeUndefined();
    expect(reasons).toEqual(["server_error"]);
  });
});

describe("thinkingFor", () => {
  it("lowers thinking only for Gemini 3.x models", () => {
    expect(thinkingFor("gemini-3.5-flash")).toEqual({ thinkingConfig: { thinkingLevel: "low" } });
    expect(thinkingFor("gemini-2.5-flash")).toEqual({});
  });
});
