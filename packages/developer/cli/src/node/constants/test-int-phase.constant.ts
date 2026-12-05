/**
 * Stackra file contract:
 * Purpose: `TEST_INT_PHASE`, the integration tier of `stackra check`, opt-in with the unit tier (`--with-tests`, or named
 *          in `--only`): `turbo run test:int`, each member's `.int.test.ts` files and the tests gen writes into
 *          `.stackra/tests` (the tenant-isolation test, a package's migrations) on a real Postgres through
 *          Testcontainers. One finding per failed task. Before 0.34.0 an app's CI ran this tier as its own workflow
 *          step; `stackra verify` and the generated Quality Gate now run it here, so CI and a terminal run the same
 *          tiers. The `tiers` phase fails when a member with integration tests declares no `test:int`, so none is
 *          skipped in silence.
 * Boundary: starts turbo through `turboTaskPhase`; needs Docker for the containers. Skipped when turbo is not installed.
 * Runtime: node
 * Governing contract: ADR 0182 (decision 1: the test tiers); ADR 0239 (decision 1: the tenant-isolation test); the CI/CD
 *                     ownership design of 2026-12-04 (STA-3278).
 */
import { turboTaskPhase } from "#node/functions/turbo-task-phase.function";
import type { CheckPhase } from "#node/types/check-phase.type";

/** The `test-int` phase: the integration tier. */
export const TEST_INT_PHASE: CheckPhase = turboTaskPhase("test-int", "test:int", "vitest", "0182");
