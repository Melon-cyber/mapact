import path from "node:path";
import { defineConfig } from "vitest/config";

// Юнит-тесты ядра лежат рядом с кодом (src/**/*.test.ts), сценарные — в tests/ (зона QA).
export default defineConfig({
  resolve: { alias: { "@": path.resolve(import.meta.dirname, "src") } },
  test: {
    include: ["src/**/*.test.{ts,tsx}", "tests/**/*.test.{ts,tsx}"],
    environment: "node",
  },
});
