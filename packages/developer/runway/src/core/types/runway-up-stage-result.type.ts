/**
 * Stackra file contract:
 * Purpose: `RunwayUpStageResult`, what one stage of `runway up` (STA-3856) answers from its `apply` or `verify`: its
 *          status, one short sentence for the summary, and, when it has them, the names it acted on, which the resume
 *          file keeps (the DNS stage compares them to decide that the owner already applied the same records).
 * Boundary: type only; names, ids and counts, never a secret value.
 * Runtime: isomorphic
 * Governing contract: STA-3856.
 */
import type { RunwayUpStatus } from "#core/types/runway-up-status.type";

/** One stage's answer. */
export interface RunwayUpStageResult {
  /** What happened; a stage answers only `done`, `skipped`, `waiting`, `unavailable` or `failed`. */
  readonly status: Extract<
    RunwayUpStatus,
    "done" | "skipped" | "waiting" | "unavailable" | "failed"
  >;

  /** One short sentence for the summary line (`3 databases unchanged`, `2 records wait for the owner`). */
  readonly detail: string;

  /** The names the stage acted on or listed, kept in the resume file; never a value. */
  readonly names?: readonly string[];
}
