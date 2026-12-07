/**
 * Stackra file contract:
 * Purpose: test config of @stackra/identity: the decorators vitest preset (the configuration's schema and kind base come
 *          from sources that apply legacy decorators; the hook tests opt into jsdom per file) plus the shared coverage
 *          gate. `test` runs the unit tier (`<subject>.test.ts(x)` in `__tests__/`); the infixed tiers (`.int`,
 *          `.contract`, `.e2e`, `.load`, `.worker`) run under their own tasks.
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
        exclude: ["**/*.{int,contract,e2e,load,worker}.test.{ts,tsx}"],
      },
    }),
  ),
);
