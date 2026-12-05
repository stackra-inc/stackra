/**
 * Stackra file contract:
 * Purpose: the one root Vitest config, for editors: its `projects` are every member's own `vitest.config.ts`, so the
 *          VS Code Vitest extension (`vitest.rootConfig` in .vscode/settings.json) loads one config instead of one per
 *          member, and `pnpm exec vitest list` at the root lists every member's tests. A member config loads before
 *          `stackra gen` has run (`loadGeneratedConfig` from `@stackra/vitest-config/generated`), so this works on a
 *          fresh checkout (STA-2939).
 * Boundary: discovery only; it adds no test option of its own. `pnpm test` still runs each member through turbo
 *           (gen and the dependency builds first), which is what CI runs; this file never replaces that.
 * Runtime: node
 * Governing contract: ADR 0182 (test tiers); ADR 0295 (decision 5: gen writes every tool file into `.stackra/`);
 *                     STA-2939.
 */
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    // The pnpm workspace globs (pnpm-workspace.yaml). A member with no authored root config gets gen's shim, so it
    // joins once gen has run.
    projects: [
      "apps/*/vitest.config.ts",
      "packages/*/*/vitest.config.ts",
      "services/*/vitest.config.ts",
      "templates/*/vitest.config.ts",
      "workers/*/vitest.config.ts",
    ],
  },
});
