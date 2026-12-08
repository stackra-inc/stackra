/**
 * Stackra file contract:
 * Purpose: `DataPlan`, the result of `planData`: every line in apply order, and whether any is refused.
 * Boundary: type only; no value in it is a secret.
 * Runtime: isomorphic
 * Governing contract: ADR 0544 (Contract section; proposed, STA-3616); ADR 0544 decision 8.
 */
import type { DataPlanLine } from "#core/types/data-plan-line.type";

/** One plan. */
export interface DataPlan {
  readonly lines: readonly DataPlanLine[];
  /** True when a line is `replace-refused` or the declaration breaks a cluster rule: apply writes nothing. */
  readonly refused: boolean;
  /** Each refusal's reason, for the printout. */
  readonly problems: readonly string[];
}
