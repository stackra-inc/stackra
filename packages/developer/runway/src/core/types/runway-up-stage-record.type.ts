/**
 * Stackra file contract:
 * Purpose: `RunwayUpStageRecord`, what the resume file of `runway up` (STA-3856) keeps of one stage after a run: its
 *          last status, the summary sentence, the names it acted on, and when it finished.
 * Boundary: type only; names and times, never a value.
 * Runtime: isomorphic
 * Governing contract: STA-3856.
 */
import type { RunwayUpStageResult } from "#core/types/runway-up-stage-result.type";

/** One stage in the resume file. */
export interface RunwayUpStageRecord extends RunwayUpStageResult {
  /** When the stage finished, as an ISO time. */
  readonly at: string;
}
