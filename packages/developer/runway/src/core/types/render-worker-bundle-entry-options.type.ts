/**
 * Stackra file contract:
 * Purpose: `RenderWorkerBundleEntryOptions`, the options of `renderWorkerBundleEntry`: the host service's folder the
 *          entry is written under, the host suffix of the services' in-process origins and the platform tick route.
 * Boundary: a type only.
 * Runtime: isomorphic
 * Governing contract: ADR 0542 (amendment of 2026-12-08).
 */

/** Options of one bundle entry render. */
export interface RenderWorkerBundleEntryOptions {
  /** The host service's folder, relative to the repository root: the entry is written under it. */
  readonly host: string;

  /** The host suffix of the services' in-process origins (`stackra.internal`). */
  readonly internalDomain: string;

  /** The platform tick route, when the bundle's crons run from it; absent writes none. */
  readonly tick?: { readonly route: string; readonly secret: string } | undefined;
}
