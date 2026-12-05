/**
 * Stackra file contract:
 * Purpose: `TEST_PHASE`, the unit tier of `stackra check`, opt-in (`--with-tests`, or named in `--only`): `turbo run test`
 *          (only the affected members and their dependents with `--affected`), one finding per failed task. The
 *          integration tier is its own phase (`TEST_INT_PHASE`), opted in by the same flag.
 * Boundary: starts turbo through `turboTaskPhase`; skipped when it is not installed. Heavy runs belong on ci-box, not a
 *           laptop. The coverage floors (`test:coverage`) are not run here yet.
 * Runtime: node
 * Governing contract: ADR 0182 (test tiers and coverage).
 */
import { turboTaskPhase } from "#node/functions/turbo-task-phase.function";
import type { CheckPhase } from "#node/types/check-phase.type";

/** The `test` phase: every member's vitest suite. */
export const TEST_PHASE: CheckPhase = turboTaskPhase("test", "test", "vitest", "0182");
