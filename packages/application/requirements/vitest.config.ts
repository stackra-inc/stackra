/**
 * Stackra file contract:
 * Purpose: test config of @stackra/requirements: the decorators vitest preset (for the legacy decorators of
 *          @stackra/database, @stackra/model and @stackra/validation) plus the shared coverage gate. The console
 *          page's test opts into jsdom per file. `test` runs the unit tier (`<subject>.test.ts(x)` in `__tests__/`);
 *          the infixed tiers (`.int`, `.contract`, `.e2e`, `.load`) run under their own tasks, and
 *          `vitest.int.config.ts` imports this file for the integration tier.
 * Boundary: test configuration only; merges gen's `./.stackra/vitest.config` (the decorators preset, the coverage
 *           gate, the unit tier, the generated setup) under this package's own include and coverage, so gen keeps
 *           this file and writes no root shim (ADR 0295 decision 5; STA-1296, STA-1299). Authored and tracked, not
 *           the gitignored shim: knip loads `vitest.int.config.ts`, whose `./vitest.config` import failed whenever a
 *           turbo cache hit left the shim off disk (STA-3764).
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
