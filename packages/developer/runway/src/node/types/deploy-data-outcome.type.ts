/**
 * Stackra file contract:
 * Purpose: `DeployDataOutcome`, what the data step of `stackra deploy` did to one data target (STA-3842), for the
 *          deploy's summary: its id, cluster and resources, a status word, a short detail, and the plan and the apply's
 *          report when there were any.
 * Boundary: type only; names, counts and settings only, never a value from the vault.
 * Runtime: node
 * Governing contract: ADR 0544 (decision 8); ADR 0352 (decision 3).
 */
import type { DataApplyReport } from "#core/types/data-apply-report.type";
import type { DataPlan } from "#core/types/data-plan.type";

/** One data target's outcome. */
export interface DeployDataOutcome {
  /** `<environment>/data/<cluster>` (`staging/data/eu-main`), the shape of a deploy target's id. */
  readonly target: string;

  /** The cluster key. */
  readonly cluster: string;

  /** The root runway resources placed on the cluster for the environment. */
  readonly resources: readonly string[];

  /**
   * What happened:
   * - `unchanged`: live matches the declaration;
   * - `applied`: the changes were written, after the owner's `--confirm`;
   * - `waiting`: changes wait for `--confirm`; nothing was written;
   * - `planned`: a dry run's changes; nothing was written;
   * - `refused`: the plan is refused; nothing was written;
   * - `unread`: a dry run without the cluster's admin URL; the live cluster was not read.
   */
  readonly status: "unchanged" | "applied" | "waiting" | "planned" | "refused" | "unread";

  /** A short sentence for the summary line (`12 change(s) wait for --confirm pay-staging`). */
  readonly detail: string;

  /** The plan, when the live cluster was read. */
  readonly plan?: DataPlan;

  /** The apply's report, when the changes were written. */
  readonly report?: DataApplyReport;
}
