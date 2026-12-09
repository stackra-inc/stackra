/**
 * Stackra file contract:
 * Purpose: `DerError`: a malformed DER encoding met while the provenance check parses a certificate or a signature
 *          (STA-3976 F2).
 * Boundary: the error type only.
 * Runtime: worker
 * Governing contract: ADR 0453 (decision 9, amendment 2026-12-09); ITU-T X.690.
 */

/** A malformed DER encoding. */
export class DerError extends Error {
  override readonly name = "DerError";
}
