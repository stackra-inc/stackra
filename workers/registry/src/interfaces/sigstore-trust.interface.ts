/**
 * Stackra file contract:
 * Purpose: `SigstoreTrust`: the trust material a provenance bundle is verified against: the Fulcio certificate
 *          authorities and the Rekor transparency logs, each with its validity window (STA-3976 F2). The Worker uses
 *          `SIGSTORE_PUBLIC_GOOD`; tests pass a trust root of their own test CA and log key.
 * Boundary: types only.
 * Runtime: worker
 * Governing contract: ADR 0453 (decision 9, amendment 2026-12-09).
 */
import type { SigstoreCertificateAuthority } from "#src/interfaces/sigstore-certificate-authority.interface";
import type { SigstoreTransparencyLog } from "#src/interfaces/sigstore-transparency-log.interface";

/** The trust material a provenance bundle is verified against. */
export interface SigstoreTrust {
  /** The Fulcio authorities a signing certificate may chain to. */
  readonly certificateAuthorities: readonly SigstoreCertificateAuthority[];
  /** The Rekor logs whose entry timestamps are accepted. */
  readonly transparencyLogs: readonly SigstoreTransparencyLog[];
}
