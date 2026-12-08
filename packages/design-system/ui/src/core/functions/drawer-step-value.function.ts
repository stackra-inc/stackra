/**
 * Stackra file contract:
 * Purpose: `drawerStepValue`, the `step` parameter that addresses a step: the 1-based number, or null for the first
 *          step, so the address of a drawer on its first step carries no parameter.
 * Boundary: pure; the inverse of `parseDrawerStep`.
 * Runtime: isomorphic
 * Governing contract: ADR 0317 (decision 2, the route is the state); STA-3051 (`?step=N` holds the step).
 */

/**
 * The parameter value of the 0-based step `index`.
 *
 * @param index - the step index, from 0.
 * @returns the 1-based number as text, or null for the first step.
 * @example
 * drawerStepValue(1); // "2"
 * drawerStepValue(0); // null
 */
export function drawerStepValue(index: number): string | null {
  return Number.isInteger(index) && index > 0 ? String(index + 1) : null;
}
