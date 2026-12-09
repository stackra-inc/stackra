/**
 * Stackra file contract:
 * Purpose: `DeployDataReport`, what the data step of `stackra deploy` answers (`deployData`, STA-3842): one outcome
 *          per data target, in order, and, when the deploy must stop, why.
 * Boundary: type only; names and counts only.
 * Runtime: node
 * Governing contract: ADR 0544 (decision 8); ADR 0352 (decision 3).
 */
import type { DeployDataOutcome } from "#node/types/deploy-data-outcome.type";

/** The data step's answer. */
export interface DeployDataReport {
  /** One outcome per data target of the environment, in order; empty when it has none. */
  readonly outcomes: readonly DeployDataOutcome[];

  /**
   * Why the deploy stops before shipping anything: a refused plan, or changes without the owner's `--confirm`. Absent
   * when the rest may ship. A dry run stops only on a refused plan.
   */
  readonly stop?: string;
}
