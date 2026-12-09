/**
 * Stackra file contract:
 * Purpose: `StepUpRoute`, how the pipeline meets an action's declared `stepUp` for one caller (`stepUpRoute`'s answer).
 * Boundary: a type only. `measure`: `StepUpCheck` measures the call's assurance; `approval`: only a person's approval
 *           lets the call run; `skip`: nothing is asked; `refuse`: the call is refused before anything runs.
 * Runtime: isomorphic
 * Governing contract: ADR 0406 (amendment of 2026-12-09, STA-3978).
 */

/**
 * One step-up route.
 *
 * @example
 * const route: StepUpRoute = stepUpRoute(actor, options.stepUpExemptActors ?? []);
 */
export type StepUpRoute = "measure" | "approval" | "skip" | "refuse";
