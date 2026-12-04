/**
 * Stackra file contract:
 * Purpose: `isRecord(value)`, whether a value is a plain JSON object (not an array, not null): the only kind a walk over
 *          an untrusted theme diff follows. `mergeTheme` and `aliasThemeDiff` both use it.
 * Boundary: pure.
 * Runtime: isomorphic
 * Governing contract: ADR 0320 (the Theme Studio imports pasted files); ADR 0340 (decision 6: stored diffs).
 */

/**
 * Whether `value` is an object that is neither null nor an array.
 *
 * @param value - any value read from a diff.
 * @example
 * isRecord({ colors: {} }); // true
 * isRecord(["a"]); // false
 */
export function isRecord(value: unknown): value is Readonly<Record<string, unknown>> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
