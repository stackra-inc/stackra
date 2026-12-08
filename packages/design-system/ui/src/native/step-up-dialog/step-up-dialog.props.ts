/**
 * Stackra file contract:
 * Purpose: `StepUpDialogProps`, the native StepUpDialog's props: the shared contract.
 * Boundary: types only.
 * Runtime: react-native
 * Governing contract: ADR 0302 (decision 3); ADR 0305 (rules 10 and 12); STA-3799.
 */
import type { StepUpDialogContractProps } from "#contracts/types/step-up-dialog-contract-props.type";

/** Props of the native `StepUpDialog`. */
export type StepUpDialogProps = StepUpDialogContractProps;
