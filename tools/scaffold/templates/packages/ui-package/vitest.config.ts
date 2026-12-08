/**
 * Stackra file contract:
 * Purpose: test config of {{PACKAGE}}: the React (jsdom) vitest preset. `test` runs the unit tier
 *          (`<subject>.test.ts(x)` in `__tests__/`); the infixed tiers (`.int`, `.contract`, `.e2e`, `.load`) run
 *          under their own tasks.
 * Boundary: test configuration only. Authored because a UI package's entries are hand-written shell entries
 *           (`src/console.tsx`, `src/landing.tsx`, `src/native.tsx`) that gen's generated config does not know yet
 *           (STA-339); gen keeps an authored file.
 * Runtime: node
 * Governing contract: ADR 0182 (testing strategy); ADR 0022 (test placement); ADR 0295 (decision 5).
 */
import { stackraVitestReact } from "@stackra/vitest-config/preset-react";
import { defineConfig, mergeConfig } from "vitest/config";

export default mergeConfig(
  stackraVitestReact,
  defineConfig({
    test: {
      include: ["src/**/__tests__/**/*.test.{ts,tsx}"],
      exclude: ["**/*.{int,contract,e2e,load}.test.{ts,tsx}"],
    },
  }),
);
