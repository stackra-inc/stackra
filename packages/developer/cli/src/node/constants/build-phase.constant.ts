/**
 * Stackra file contract:
 * Purpose: `BUILD_PHASE`, `stackra check`'s build: `turbo run build` over the workspace (only the affected members and
 *          their dependents with `--affected`), one finding per failed task. It replaces the Build step an app's
 *          hand-written CI ran, so the Quality Gate is `stackra check` alone. It runs after `typecheck`, whose
 *          `^build` dependencies turbo has usually built already, so most tasks are cache hits.
 * Boundary: starts turbo through `turboTaskPhase`; skipped when it is not installed. A build writes each member's
 *           `dist/`, which is gitignored.
 * Runtime: node
 * Governing contract: ADR 0282 (decision 3: the CLI runs every check); the CI/CD ownership design of 2026-12-04
 *                     (STA-3278).
 */
import { turboTaskPhase } from "#node/functions/turbo-task-phase.function";
import type { CheckPhase } from "#node/types/check-phase.type";

/** The `build` phase. */
export const BUILD_PHASE: CheckPhase = turboTaskPhase("build", "build", "turbo", "0282");
