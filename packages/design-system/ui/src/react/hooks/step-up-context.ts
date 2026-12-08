/**
 * Stackra file contract:
 * Purpose: the React context the `StepUpProvider` fills with the product's own step-up and `useStepUp` reads.
 * Boundary: the context object only; no default, so an action that needs a step-up outside a provider is caught
 *           instead of running without one.
 * Runtime: isomorphic
 * Governing contract: ADR 0004 §1 (layer direction); STA-3049 (step-up, owner approval 2026-12-08).
 */
import { createContext } from "react";

import type { StepUp } from "#contracts/types/step-up.type";

/** The step-up of the nearest provider, or null outside one. */
export const StepUpContext = createContext<StepUp | null>(null);
