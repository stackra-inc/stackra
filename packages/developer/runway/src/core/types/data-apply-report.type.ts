/**
 * Stackra file contract:
 * Purpose: `DataApplyReport`, what `applyData` answers for `runway data apply`: the plan it acted on, whether it wrote,
 *          each idempotent step's outcome, every credential rotation, the Hyperdrive configurations it ensured and the
 *          settings that wait for a restart in the maintenance window.
 * Boundary: type only; names, statuses and times only, never a value from the vault.
 * Runtime: isomorphic
 * Governing contract: ADR 0544 (decisions 8 and 9; proposed, STA-3616).
 */
import type { DataPlan } from "#core/types/data-plan.type";
import type { EnsureOutcome } from "#core/types/ensure-outcome.type";
import type { HyperdriveRef } from "#core/types/hyperdrive-ref.type";
import type { RotationRecord } from "#core/types/rotation-record.type";

/** The result of one `runway data apply`: the plan it checked, whether it wrote, and what it did. */
export interface DataApplyReport {
  /** The plan the apply checked first. */
  readonly plan: DataPlan;
  /** False when the plan was refused: nothing was written. */
  readonly applied: boolean;
  /** Each step in apply order, with what it acted on. */
  readonly outcomes: readonly (EnsureOutcome & { readonly target: string })[];
  /** Each credential rotation the apply performed, as names and times only. */
  readonly rotations: readonly RotationRecord[];
  /** Each Hyperdrive configuration the apply created or updated. */
  readonly hyperdrive: readonly HyperdriveRef[];
  /** Server settings that take effect at the next scheduled restart. */
  readonly pendingRestart: readonly string[];
}
