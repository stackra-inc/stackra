/**
 * Stackra file contract:
 * Purpose: `RunwayUpReport`, the answer of `runRunwayUp` (STA-3856): one row per stage in run order, where the run
 *          stopped and why, and the exit code the command returns: 0 when every stage it ran is done or skipped (and
 *          for a plan run), 3 when it waits for the owner (the DNS records), 1 when a stage failed or is unavailable.
 * Boundary: type only; names, never a value. It is also the command's `--json` data.
 * Runtime: isomorphic
 * Governing contract: STA-3856.
 */
import type { RunwayUpRow } from "#core/types/runway-up-row.type";
import type { RunwayUpStageName } from "#core/types/runway-up-stage-name.type";

/** What one run did. */
export interface RunwayUpReport {
  /** The product key. */
  readonly product: string;

  /** The environment. */
  readonly environment: string;

  /** `plan` for `--names` / `--plan`, `apply` for a run. */
  readonly mode: "plan" | "apply";

  /** One row per stage, in run order. */
  readonly rows: readonly RunwayUpRow[];

  /** The stage the run stopped at, when it stopped before the end. */
  readonly stoppedAt?: RunwayUpStageName;

  /** What to do next, for a run that stopped (`rerun with --dns-applied once the owner applied them`). */
  readonly next?: string;

  /** 0 done, 1 failed or unavailable, 3 waiting for the owner. */
  readonly exitCode: 0 | 1 | 3;
}
