/**
 * Stackra file contract:
 * Purpose: the `StepUpProvider`: hands the product's own step-up (`onStepUp`, its sign-in asking the person to prove
 *          who they are again) to every action below it that sets `isStepUpRequired`, which awaits it before its
 *          confirmation and runs only when it resolves true.
 * Boundary: in the shared React layer, exported from both entries: it holds a function and draws nothing, so web and
 *           native share it. Stackra supplies the hook point only; the sign-in is the product's.
 * Runtime: isomorphic
 * Governing contract: ADR 0004 §1 (layer direction); STA-3049 (step-up, owner approval 2026-12-08).
 */
import type { ReactElement } from "react";

import { StepUpContext } from "#react/hooks/step-up-context";
import type { StepUpProviderProps } from "#react/hooks/step-up-provider.props";

/** Makes the product's step-up available to the actions below it. */
export function StepUpProvider({ children, onStepUp }: StepUpProviderProps): ReactElement {
  return <StepUpContext value={onStepUp}>{children}</StepUpContext>;
}
