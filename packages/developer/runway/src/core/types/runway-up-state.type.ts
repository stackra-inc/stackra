/**
 * Stackra file contract:
 * Purpose: `RunwayUpState`, the resume file of `runway up` (STA-3856) for one product and environment
 *          (`.stackra/runway-up/<product>-<environment>.json`): the stage each run stopped at, and each stage's last
 *          record, so the next run resumes from the stage that stopped and a stage can read what it did before.
 * Boundary: type only; names, statuses and times, never a value. The file is under the gitignored `.stackra/`.
 * Runtime: isomorphic
 * Governing contract: STA-3856.
 */
import type { RunwayUpStageName } from "#core/types/runway-up-stage-name.type";
import type { RunwayUpStageRecord } from "#core/types/runway-up-stage-record.type";

/** The resume file of one product and environment. */
export interface RunwayUpState {
  /** The file's shape; a different version is read as no state. */
  readonly version: 1;

  /** The product key (the root runway's `project`). */
  readonly product: string;

  /** The environment. */
  readonly environment: string;

  /** The stage the last run stopped at (failed, waiting or unavailable); absent when it ran to the end. */
  readonly stoppedAt?: RunwayUpStageName;

  /** Each stage's last record, by stage name. */
  readonly stages: Readonly<Partial<Record<RunwayUpStageName, RunwayUpStageRecord>>>;

  /** When the file was last written, as an ISO time. */
  readonly updatedAt: string;
}
