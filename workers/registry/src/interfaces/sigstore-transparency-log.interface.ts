/**
 * Stackra file contract:
 * Purpose: `SigstoreTransparencyLog`: one Rekor log of a Sigstore trust root whose signed entry timestamps are trusted:
 *          its id, ECDSA P-256 key and the window the key signed in (STA-3976 F2).
 * Boundary: types only.
 * Runtime: worker
 * Governing contract: ADR 0453 (decision 9, amendment 2026-12-09).
 */

/** One Rekor transparency log whose signed entry timestamps are trusted. */
export interface SigstoreTransparencyLog {
  /** The log id as a bundle names it: the base64 SHA-256 of the log key's SPKI DER. */
  readonly logId: string;
  /** The log's ECDSA P-256 public key, base64 SPKI DER. */
  readonly publicKey: string;
  /** When the key started signing (ISO 8601). */
  readonly validFrom: string;
  /** When it stopped signing (ISO 8601), or null while it still signs. */
  readonly validTo: string | null;
}
