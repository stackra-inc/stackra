/**
 * Stackra file contract:
 * Purpose: `StepUpFlowOptions`, what `useStepUpFlow` takes: the StepUpDialog's props without its words and layout.
 * Boundary: types only; internal to the shared React layer, which the web and native StepUpDialog use.
 * Runtime: isomorphic
 * Governing contract: ADR 0305 (rules 10 and 12: one declaration per file); ADR 0004 §1; STA-3799.
 */
import type { StepUpDialogContractProps } from "#contracts/types/step-up-dialog-contract-props.type";

/** The StepUpDialog's state and handlers, as the shared flow reads them. */
export type StepUpFlowOptions = Omit<StepUpDialogContractProps, "description" | "codeLength">;
