import { describe, expect, it } from "vitest";

import { createRateLimiter } from "./rate-limit";

describe("createRateLimiter", () => {
  it("allows max calls per window per client, then recovers", () => {
    const allow = createRateLimiter(2, 1000);
    expect([allow("a", 0), allow("a", 10), allow("a", 20), allow("b", 20)]).toEqual([
      true,
      true,
      false,
      true,
    ]);
    expect(allow("a", 1005)).toBe(true);
  });
});
