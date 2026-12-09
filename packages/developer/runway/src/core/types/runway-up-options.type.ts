/**
 * Stackra file contract:
 * Purpose: `RunwayUpOptions`, what `runRunwayUp` (STA-3856) is asked: the stages in run order, the run's context (less
 *          the record reader, which the run adds from the resume file), the resume file store, and the flags of
 *          `runway up`: plan only, `--from`, `--only`, `--skip-unavailable`.
 * Boundary: type only.
 * Runtime: isomorphic
 * Governing contract: STA-3856.
 */
import type { RunwayUpStateStore } from "#core/ports/runway-up-state-store.port";
import type { RunwayUpContext } from "#core/types/runway-up-context.type";
import type { RunwayUpStage } from "#core/types/runway-up-stage.type";
import type { RunwayUpStageName } from "#core/types/runway-up-stage-name.type";

/** What one run of `runway up` is asked. */
export interface RunwayUpOptions {
  /** Every stage, in `RUNWAY_UP_STAGE_NAMES` order, one per name. */
  readonly stages: readonly RunwayUpStage[];

  /** The context every stage is given; the run adds `previous` from the resume file. */
  readonly context: Omit<RunwayUpContext, "previous">;

  /** Where the resume file lives. */
  readonly store: RunwayUpStateStore;

  /** True for `--names` / `--plan`: list what each stage would create, change nothing, write no state. */
  readonly plan: boolean;

  /** Start at this stage, whatever the resume file says. */
  readonly from?: RunwayUpStageName;

  /** Run this stage only. */
  readonly only?: RunwayUpStageName;

  /**
   * Record a placeholder stage as unavailable and go on, instead of stopping at it. A later run resumes from the first
   * one, so the stage runs once its lane lands.
   */
  readonly skipUnavailable?: boolean;

  /** The clock; a test fixes it. */
  readonly now?: () => Date;
}
