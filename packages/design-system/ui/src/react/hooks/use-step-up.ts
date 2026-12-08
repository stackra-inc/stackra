/**
 * Stackra file contract:
 * Purpose: `useStepUp()`, the product's own step-up from the nearest `StepUpProvider`, or `undefined` outside one, so
 *          a component that may need it can ask whether it is there.
 * Boundary: reads the context only. A component that requires a step-up refuses to render without one (the
 *           CostButton throws), so a sensitive action never runs because a provider is missing.
 * Runtime: isomorphic
 * Governing contract: ADR 0004 §1 (layer direction); STA-3049 (step-up, owner approval 2026-12-08).
 */
import { use } from "react";

import type { StepUp } from "#contracts/types/step-up.type";
import { StepUpContext } from "#react/hooks/step-up-context";

/**
 * The nearest step-up.
 *
 * @example
 * const stepUp = useStepUp();
 * if (stepUp && (await stepUp())) run();
 */
export function useStepUp(): StepUp | undefined {
  return use(StepUpContext) ?? undefined;
}
