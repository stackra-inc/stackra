/**
 * Stackra file contract:
 * Purpose: `ProductModule`, one product package's native entry as the shell receives it: a `register(shell)` export,
 *          or a default export that is one. It is the element type of `PRODUCT_MODULES`.
 * Boundary: type only; `collectScreens` reads it and refuses an entry that has neither export.
 * Runtime: isomorphic
 * Governing contract: ADR 0439 (decision 2: an app is a runway entry and packages).
 */

/** One product package's native entry. */
export type ProductModule = {
  /** The package's `register(shell)` function, when it exports one by name. */
  readonly register?: unknown;
  /** A default export that is the `register(shell)` function. */
  readonly default?: unknown;
};
