/**
 * Stackra file contract:
 * Purpose: `ExpectedSigner`: the exact identity and OIDC issuer a provenance signing certificate must name (STA-3976
 *          F2).
 * Boundary: types only.
 * Runtime: worker
 * Governing contract: ADR 0453 (decision 9, amendment 2026-12-09).
 */

/** The identity the signing certificate must name. */
export interface ExpectedSigner {
  /** The exact SAN URI: `https://github.com/<repository>/<workflow>@<ref>`. */
  readonly identity: string;
  /** The exact OIDC issuer the certificate was issued for. */
  readonly issuer: string;
}
