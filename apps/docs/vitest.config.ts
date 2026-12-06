/**
 * Stackra file contract:
 * Purpose: test config of @figentra/docs — the shared vitest preset over the docs scripts' tests (the system-map
 *          renderer in `scripts/system-map/__tests__`, and the task guides' examples and page drift check in
 *          `scripts/guides/`, STA-2843 and STA-2852) and the Worker script's (`worker/__tests__`); the site itself
 *          has no TypeScript runtime to test.
 * Boundary: test configuration only.
 * Runtime: node
 * Governing contract: ADR 0182 (testing strategy); ADR 0300 (published tooling presets); ADR 0452 (the system map).
 * Owner: the app owner · Secrets: forbidden
 */
import { stackraVitest } from "@stackra/vitest-config";
import { defineConfig, mergeConfig } from "vitest/config";

export default mergeConfig(
  stackraVitest,
  defineConfig({
    test: { include: ["scripts/**/__tests__/**/*.test.ts", "worker/**/__tests__/**/*.test.ts"] },
  }),
);
