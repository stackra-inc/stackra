/**
 * Stackra file contract:
 * Purpose: `StepUp`, the product's own way for a person to prove who they are again before a sensitive action (a
 *          password, a passkey, a second factor): it resolves true when they did and false when they did not.
 * Boundary: types only. Stackra supplies the hook point (`StepUpProvider`, `isStepUpRequired`); the sign-in itself is
 *           the product's, so nothing here knows how a person proves who they are.
 * Runtime: isomorphic
 * Governing contract: ADR 0305 (rules 10 and 12: one declaration per file); STA-3049 (step-up, owner approval
 *          2026-12-08).
 */

/** Asks the person to prove who they are again; true when they did. */
export type StepUp = () => Promise<boolean> | boolean;
