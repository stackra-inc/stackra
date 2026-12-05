/**
 * Stackra file contract:
 * Purpose: `TEST_INT_PHASE`, the integration tier of `stackra check`, opt-in with the unit tier (`--with-tests`, or named
 *          in `--only`): `turbo run test:int`, each member's `.int.test.ts` files and the tests gen writes into
 *          `.stackra/tests` (the tenant-isolation test, a package's migrations) on a real Postgres through
 *          Testcontainers. One finding per failed task. Before 0.34.0 an app's CI ran this tier as its own workflow
 *          step; `stackra verify` and the generated Quality Gate now run it here, so CI and a terminal run the same
 *          tiers. The `tiers` phase fails when a member with integration tests declares no `test:int`, so none is
 *          skipped in silence.
 *          A workspace whose turbo config (`turbo.jsonc`, else `turbo.json`) defines no `test:int` task has no
 *          integration tier to run: turbo would stop with "could not find task", failing every pull request of an app
 *          without int tests. The phase is skipped then, with that reason; when a member does have int tests, the
 *          `tiers` phase names the missing task, so the skip never hides them.
 * Boundary: starts turbo through `turboTaskPhase`; needs Docker for the containers. Skipped when turbo is not installed.
 *           Reads the turbo config's text for the task key only.
 * Runtime: node
 * Governing contract: ADR 0182 (decision 1: the test tiers); ADR 0239 (decision 1: the tenant-isolation test); the CI/CD
 *                     ownership design of 2026-12-04 (STA-3278); its review (L6: no task, no failure).
 */
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { turboTaskPhase } from "#node/functions/turbo-task-phase.function";
import type { CheckPhase } from "#node/types/check-phase.type";

/** The turbo phase that runs the tier once a task exists. */
const TIER: CheckPhase = turboTaskPhase("test-int", "test:int", "vitest", "0182");

/** A `test:int` task in a turbo config: its key opening an object. */
const TURBO_TASK = /"test:int"\s*:\s*\{/;

/** The `test-int` phase: the integration tier. */
export const TEST_INT_PHASE: CheckPhase = {
  ...TIER,
  async run(run) {
    const config = ["turbo.jsonc", "turbo.json"].find((file) => existsSync(join(run.root, file)));
    if (config === undefined || !TURBO_TASK.test(readFileSync(join(run.root, config), "utf8")))
      return {
        findings: [],
        skipped: "no test:int task in the turbo config, so no integration tier to run",
      };
    return TIER.run(run);
  },
};
