/**
 * Stackra file contract:
 * Purpose: `BundleVerdict`: what `verifyBundle` decides: the verified DSSE payload, or why the bundle is refused
 *          (STA-3976 F2).
 * Boundary: types only.
 * Runtime: worker
 * Governing contract: ADR 0453 (decision 9, amendment 2026-12-09).
 */

/** What `verifyBundle` decides: the verified payload, or why the bundle is refused. */
export type BundleVerdict =
  | { readonly ok: true; readonly payload: Uint8Array }
  | { readonly ok: false; readonly reason: string };
