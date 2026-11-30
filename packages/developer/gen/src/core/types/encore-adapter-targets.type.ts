/**
 * Stackra file contract:
 * Purpose: `EncoreAdapterTargets`, what `encoreAdapterTargets` answers: the action and query entries a service's Encore
 *          endpoints file adapts, with their endpoint and importable class, and its controllers with their paths.
 * Boundary: a type only.
 * Runtime: isomorphic
 * Governing contract: ADR 0237 (STA-2577 and STA-2934 notes); ADR 0295 (decision 8).
 */

/** The adapters of one service's Encore endpoints file. */
export interface EncoreAdapterTargets {
  /** The actions and queries with an endpoint, in manifest order. */
  readonly actions: readonly {
    /** The manifest entry, read loosely. */
    readonly entry: Readonly<Record<string, unknown>>;
    /** Its key with version (`shop.order.cancel@1`). */
    readonly key: string;
    /** Its endpoint's HTTP method. */
    readonly method: string;
    /** Its endpoint's path template. */
    readonly path: string;
    /** The class name it is exported as. */
    readonly className: string;
    /** The specifier the class is imported from. */
    readonly importPath: string;
    /** The hosted package it comes from; undefined for the member's own. */
    readonly hosted: string | undefined;
  }[];

  /** The controllers with a `path`, own first. */
  readonly controllers: readonly {
    readonly name: string;
    readonly from: string;
    readonly path: string;
  }[];
}
