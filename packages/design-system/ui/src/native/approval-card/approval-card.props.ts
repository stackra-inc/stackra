/**
 * Stackra file contract:
 * Purpose: `ApprovalCardProps`, the props of the native (phone) `ApprovalCard` in `approval-card.tsx`.
 * Boundary: types only; the component and the `./native` entry import it from here.
 * Runtime: react-native
 * Governing contract: ADR 0305 (rules 10 and 12: one declaration per file); ADR 0507; ADR 0302 (decision 3: one API
 *                     on web and native); ADR 0538 (decision 44: the card's contract); STA-3326 (reuses STA-2929 and
 *                     the phone card of STA-3297).
 */
import type { ApprovalCardContractProps } from "#contracts/types/approval-card-contract-props.type";

/** Props of the native ApprovalCard: the shared contract plus a class (Uniwind) for its root. */
export type ApprovalCardProps = ApprovalCardContractProps & {
  /** Classes added to the root `View`. */
  readonly className?: string | undefined;
};
