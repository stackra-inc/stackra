/**
 * Stackra file contract:
 * Purpose: `StepUpFlowOptions`, what `useStepUpFlow` takes: the IdentityCheckDialog's props without its words and layout.
 * Boundary: types only; internal to the shared React layer, which the web and native IdentityCheckDialog use.
 * Runtime: isomorphic
 * Governing contract: ADR 0305 (rules 10 and 12: one declaration per file); ADR 0004 §1; STA-3799.
 */
import type { IdentityCheckDialogContractProps } from "#contracts/types/identity-check-dialog-contract-props.type";

/** The IdentityCheckDialog's state and handlers, as the shared flow reads them. */
export type StepUpFlowOptions = Omit<
  IdentityCheckDialogContractProps,
  "description" | "codeLength"
>;
