/**
 * Stackra file contract:
 * Purpose: `PlanViewProps`, the props of the web `PlanView` in `plan-view.tsx`.
 * Boundary: types only; the component and the `./react` entry import it from here.
 * Runtime: browser
 * Governing contract: ADR 0305 (rules 10 and 12: one declaration per file); ADR 0538 (decision 44).
 */
import type { PlanViewContractProps } from "#contracts/types/plan-view-contract-props.type";

/** Props of the web PlanView: the shared contract plus a class for its root. */
export type PlanViewProps = PlanViewContractProps & {
  /** Classes added to the root. */
  readonly className?: string | undefined;
};
