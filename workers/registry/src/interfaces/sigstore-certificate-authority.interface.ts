/**
 * Stackra file contract:
 * Purpose: `SigstoreCertificateAuthority`: one Fulcio certificate authority of a Sigstore trust root: its chain, issuer
 *          first and root last, and the window it issued in (STA-3976 F2).
 * Boundary: types only.
 * Runtime: worker
 * Governing contract: ADR 0453 (decision 9, amendment 2026-12-09).
 */

/** One Fulcio certificate authority: the chain that issues signing certificates, issuer first and root last. */
export interface SigstoreCertificateAuthority {
  /** The base64 DER certificates of the chain; the first one issues the leaf signing certificates. */
  readonly certificates: readonly string[];
  /** When this authority started issuing (ISO 8601). */
  readonly validFrom: string;
  /** When it stopped issuing (ISO 8601), or null while it still issues. */
  readonly validTo: string | null;
}
