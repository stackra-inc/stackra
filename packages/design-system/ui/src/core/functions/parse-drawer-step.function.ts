/**
 * Stackra file contract:
 * Purpose: `parseDrawerStep`, the step a stepped drawer shows from its address: `?step=2` is the second step (index
 *          1); no parameter, a value that is not a whole number or one outside the steps is the first step.
 * Boundary: pure; the address counts from 1 and the code from 0.
 * Runtime: isomorphic
 * Governing contract: ADR 0317 (decision 2, the route is the state); STA-3051 (`?step=N` holds the step).
 */

/**
 * The 0-based step index the address names.
 *
 * @param value - the `step` parameter, or null when the address has none.
 * @param total - how many steps the drawer has.
 * @returns the step index, 0 when the value names no step.
 * @example
 * parseDrawerStep("2", 3); // 1
 * parseDrawerStep("9", 3); // 0
 */
export function parseDrawerStep(value: string | null, total: number): number {
  if (value === null || !/^\d+$/.test(value) || total <= 0) return 0;
  const step = Number(value);
  return step >= 1 && step <= total ? step - 1 : 0;
}
