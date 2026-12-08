/**
 * Stackra file contract:
 * Purpose: `StepUpProviderProps`, the props of the `StepUpProvider` in `step-up-provider.tsx`.
 * Boundary: types only; the provider and both entries import it from here.
 * Runtime: isomorphic
 * Governing contract: ADR 0305 (rules 10 and 12: one declaration per file); STA-3049 (step-up).
 */
import type { StepUpProviderContractProps } from "#contracts/types/step-up-provider-contract-props.type";

/** Props of the StepUpProvider: the app below it and the product's own step-up. */
export type StepUpProviderProps = StepUpProviderContractProps;
