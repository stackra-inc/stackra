/**
 * Stackra file contract:
 * Purpose: `isThenable`, whether a handler's result is a promise (or any thenable) rather than a plain value, so a
 *          confirmation knows to stay busy until the work settles.
 * Boundary: pure; it reads `then` and nothing else, so a promise from another realm or library counts.
 * Runtime: isomorphic
 * Governing contract: ADR 0302 (decision 3); STA-3049 (busy state on every confirmation).
 */

/**
 * Whether `value` can be awaited.
 *
 * @param value - what a handler returned
 * @returns true for a promise or any object with a `then` function
 * @example
 * isThenable(Promise.resolve()); // true
 * isThenable(undefined); // false
 */
export function isThenable(value: unknown): value is PromiseLike<unknown> {
  return typeof (value as { readonly then?: unknown } | null | undefined)?.then === "function";
}
