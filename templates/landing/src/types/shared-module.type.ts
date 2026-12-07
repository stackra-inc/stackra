/**
 * Stackra file contract:
 * Purpose: `SharedModule`, one dependency a shell shares with the bundles through its import map: the bare specifier
 *          and whether its default export is shared too.
 * Boundary: type only; `SHARED_MODULES` lists them and `shellBuild` builds them.
 * Runtime: node
 * Governing contract: ADR 0436 (decision 4).
 */

/** One shared dependency. */
export type SharedModule = {
  /** The bare specifier bundle code imports, `react/jsx-runtime`. */
  readonly specifier: string;
  /** Re-export the module's default export as well (a CommonJS module such as React). */
  readonly default?: boolean;
};
