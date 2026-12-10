/**
 * Stackra file contract:
 * Purpose: `RunwayUpRow`, one line of the summary `runway up` (STA-3856) prints at the end of a run: the stage, its
 *          gap when it came from one, its status this run and the sentence that explains it.
 * Boundary: type only; names, never a value.
 * Runtime: isomorphic
 * Governing contract: STA-3856.
 */
import type { RunwayUpStageName } from "#core/types/runway-up-stage-name.type";
import type { RunwayUpStatus } from "#core/types/runway-up-status.type";

/** One summary line. */
export interface RunwayUpRow {
  /** The stage. */
  readonly stage: RunwayUpStageName;

  /** What the stage does, in a few words. */
  readonly title: string;

  /** The plan gap that builds it (`G4`), when it came from one. */
  readonly gap?: string;

  /** Its status this run. */
  readonly status: RunwayUpStatus;

  /** The sentence for the summary; empty for a stage the run never reached. */
  readonly detail: string;

  /** For a plan run, the names the stage would create or touch. */
  readonly names?: readonly string[];
}
