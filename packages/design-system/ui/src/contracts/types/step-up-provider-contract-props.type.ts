/**
 * Stackra file contract:
 * Purpose: the props of the `StepUpProvider` both entries export: the app below it and the product's own step-up,
 *          which every action that sets `isStepUpRequired` awaits before its confirmation.
 * Boundary: types only. One provider serves web and native: it holds a function and draws nothing.
 * Runtime: isomorphic
 * Governing contract: ADR 0302 (decision 3); STA-3049 (step-up, owner approval 2026-12-08).
 */
import type { ReactNode } from "react";

import type { StepUp } from "#contracts/types/step-up.type";

/** Props of the `StepUpProvider`. */
export interface StepUpProviderContractProps {
  /** The app the provider wraps. */
  readonly children?: ReactNode;
  /** The product's own step-up: it opens the product's sign-in and resolves true once the person proved who they are. */
  readonly onStepUp: StepUp;
}
