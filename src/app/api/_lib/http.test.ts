import { describe, expect, it } from "vitest";

import { clientIdOf } from "./http";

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
