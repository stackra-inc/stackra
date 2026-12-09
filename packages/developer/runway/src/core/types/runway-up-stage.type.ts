/**
 * Stackra file contract:
 * Purpose: `RunwayUpStage`, the contract of one stage of `runway up <env> --product <key>` (STA-3856). The orchestrator
 *          (`runRunwayUp`) calls `plan` for `--names` / `--plan`, and `apply` then `verify` for a run. Each stage is
 *          idempotent: applying it twice leaves what one apply left, so a resumed or repeated run is safe. A stage a
 *          G-lane has not landed yet is a placeholder (`unavailableStage`) whose `available` is false and whose apply
 *          answers "not available in this version".
 * Boundary: type only. `plan` reads only what the repository declares and changes nothing; `apply` makes the change;
 *           `verify` reads only. No method prints or returns a secret value.
 * Runtime: isomorphic
 * Governing contract: STA-3856; ADR 0352 (decision 3: plan, apply, verify behind one port).
 */
import type { RunwayUpContext } from "#core/types/runway-up-context.type";
import type { RunwayUpStageName } from "#core/types/runway-up-stage-name.type";
import type { RunwayUpStageResult } from "#core/types/runway-up-stage-result.type";

/** One stage of `runway up`. */
export interface RunwayUpStage {
  /** The stage's name, one of `RUNWAY_UP_STAGE_NAMES`. */
  readonly name: RunwayUpStageName;

  /** What it does, in a few words (`databases, roles and Hyperdrive`). */
  readonly title: string;

  /** The go-live gap (STA-3856) that builds it (`G4`), for a stage that came from one. */
  readonly gap?: string;

  /** False for a placeholder whose lane has not landed; its apply answers `unavailable`. */
  readonly available: boolean;

  /** The names the stage would create or touch, from the repository only; changes and reads nothing live. */
  readonly plan: (context: RunwayUpContext) => Promise<readonly string[]>;

  /** Makes the change, idempotently, and answers what happened. */
  readonly apply: (context: RunwayUpContext) => Promise<RunwayUpStageResult>;

  /** Reads back what `apply` made; answers `done` or `failed`. Called only after an apply answered `done`. */
  readonly verify: (context: RunwayUpContext) => Promise<RunwayUpStageResult>;
}
