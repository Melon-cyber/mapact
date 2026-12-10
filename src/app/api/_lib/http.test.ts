import { describe, expect, it } from "vitest";
import { z } from "zod";

import { clientIdOf, readJson } from "./http";

const requestWith = (headers: Record<string, string>) =>
  new Request("http://localhost/api/tts", { method: "POST", headers });

describe("clientIdOf", () => {
  it("prefers the Vercel header over a client-supplied x-forwarded-for", () => {
    expect(
      clientIdOf(
        requestWith({ "x-forwarded-for": "198.51.100.9", "x-vercel-forwarded-for": "192.0.2.1" }),
      ),
    ).toBe("192.0.2.1");
    expect(
      clientIdOf(requestWith({ "x-forwarded-for": "1.1.1.1", "x-real-ip": "192.0.2.7" })),
    ).toBe("192.0.2.7");
  });

  it("falls back to x-forwarded-for, then to a local id", () => {
    expect(clientIdOf(requestWith({ "x-forwarded-for": "192.0.2.3, 10.0.0.1" }))).toBe("192.0.2.3");
    expect(clientIdOf(requestWith({}))).toBe("local");
  });
});

describe("readJson", () => {
  const schema = z.object({ note: z.string() });
  /** Тело потоком, без Content-Length: размер виден только при чтении. */
  const streamed = (text: string) =>
    new Request("http://localhost/api/triage", {
      method: "POST",
      body: new Blob([text]).stream(),
      duplex: "half",
    } as RequestInit);

  it("counts UTF-8 bytes, not characters, when there is no Content-Length", async () => {
    // 17 000 × 4 байта ≈ 66 КиБ, но всего 34 000 единиц UTF-16.
    const result = await readJson(streamed(JSON.stringify({ note: "🍀".repeat(17_000) })), schema);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.response.status).toBe(413);
  });

  it("accepts a multi-byte body under the limit", async () => {
    const result = await readJson(streamed(JSON.stringify({ note: "🍀".repeat(1_000) })), schema);
    expect(result.ok).toBe(true);
  });

  it("rejects a declared length over the limit before reading", async () => {
    const request = new Request("http://localhost/api/triage", {
      method: "POST",
      headers: { "content-length": String(70 * 1024) },
      body: "{}",
    });
    const result = await readJson(request, schema);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.response.status).toBe(413);
  });
});
