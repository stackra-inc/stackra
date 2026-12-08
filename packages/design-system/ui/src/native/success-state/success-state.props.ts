/**
 * Stackra file contract:
 * Purpose: `SuccessStateProps`, the props of the native `SuccessState`: the shared contract and a class name.
 * Boundary: types only.
 * Runtime: react-native
 * Governing contract: ADR 0302 (decision 3); ADR 0305 (one declaration per file); STA-3747.
 */
import type { SuccessStateContractProps } from "#contracts/types/success-state-contract-props.type";

/** Props of the native SuccessState. */
export type SuccessStateProps = SuccessStateContractProps & {
  /** Styles the root (Uniwind classes). */
  readonly className?: string | undefined;
};
