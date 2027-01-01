/**
 * Stackra file contract:
 * Purpose: `SigstoreTlogEntry`: one transparency-log entry of a Sigstore bundle, as protobuf JSON writes it (64-bit
 *          integers are strings) (STA-3976 F2).
 * Boundary: types only.
 * Runtime: worker
 * Governing contract: ADR 0453 (decision 9, amendment 2026-12-09).
 */

/** One transparency-log entry of a bundle (protobuf JSON: 64-bit integers are strings). */
export interface SigstoreTlogEntry {
  readonly logIndex?: unknown;
  readonly logId?: { readonly keyId?: unknown };
  readonly kindVersion?: { readonly kind?: unknown; readonly version?: unknown };
  readonly integratedTime?: unknown;
  readonly inclusionPromise?: { readonly signedEntryTimestamp?: unknown };
  readonly canonicalizedBody?: unknown;
}
