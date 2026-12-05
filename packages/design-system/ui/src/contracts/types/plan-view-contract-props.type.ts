/**
 * Stackra file contract:
 * Purpose: the props every runtime's `PlanView` takes: the plan's steps in order, each with its state, and an optional
 *          title.
 * Boundary: types only, plain data (JSON-first, STA-3297). The view shows a plan; approving or changing a plan is the
 *           decision card's job, around it.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 23 and 44); ADR 0490 (decision 13).
 */
import type { PlanStep } from "#contracts/types/plan-step.type";

/** Props shared by the web and native `PlanView`. */
export interface PlanViewContractProps {
  /** The steps, in order. */
  readonly steps: readonly PlanStep[];
  /** The plan's title. Defaults to the catalogue's "Plan". */
  readonly title?: string | undefined;
}
