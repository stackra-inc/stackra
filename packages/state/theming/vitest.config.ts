/**
 * Stackra file contract:
 * Purpose: test config of @stackra/theming: the decorators vitest preset (for @stackra/validation's legacy
 *          decorators) plus the shared coverage gate. The hook test opts into jsdom per file; the browser driver test
 *          stubs `matchMedia`; react-native is mocked in the native driver test. `test` runs the unit tier
 *          (`<subject>.test.ts(x)` in `__tests__/`); the infixed tiers (`.int`, `.contract`, `.e2e`, `.load`) run
 *          under their own tasks.
 * Boundary: test configuration only; merges gen's `./.stackra/vitest.config` (the decorators preset, the coverage
 *           gate, the unit tier, the generated setup) under this package's own include and coverage, so gen keeps
 *           this file and writes no root shim (ADR 0295 decision 5; STA-1296, STA-1299).
 * Runtime: node
 * Governing contract: ADR 0182 (test tiers and coverage); ADR 0022 (test placement).
 */
import { withCoverage } from "@stackra/vitest-config/coverage";
import { loadGeneratedConfig } from "@stackra/vitest-config/generated";
import { defineConfig, mergeConfig } from "vitest/config";

// gen's config; before `stackra gen` has run, the decorators preset stands in with a warning (STA-2939).
const generated = await loadGeneratedConfig(
  new URL("./.stackra/vitest.config.ts", import.meta.url),
);

export default mergeConfig(
  generated,
  defineConfig(
    withCoverage({
      test: {
        include: ["src/**/__tests__/**/*.test.{ts,tsx}"],
        exclude: ["**/*.{int,contract,e2e,load}.test.{ts,tsx}"],
      },
    }),
  ),
);
