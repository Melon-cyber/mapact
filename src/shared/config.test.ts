import { describe, expect, it } from "vitest";

import { DEFAULT_AI_TIMEOUT_MS, DEFAULT_GEMINI_MODEL, loadSettings } from "./config";

describe("loadSettings", () => {
  it("works without any keys", () => {
    const settings = loadSettings({});
    expect(settings.geminiApiKey).toBeUndefined();
    expect(settings.geminiModels[0]).toBe(DEFAULT_GEMINI_MODEL);
    expect(settings.aiTimeoutMs).toBe(DEFAULT_AI_TIMEOUT_MS);
  });

  it("trims values, dedupes models and ignores a bad timeout", () => {
    const settings = loadSettings({
      GEMINI_API_KEY: "  k  ",
      GEMINI_MODEL: "m",
      GEMINI_FALLBACK_MODEL: "m",
      AI_TIMEOUT_MS: "-3",
    });
    expect(settings).toEqual({
      geminiApiKey: "k",
      geminiModels: ["m"],
      aiTimeoutMs: DEFAULT_AI_TIMEOUT_MS,
    });
  });
});
