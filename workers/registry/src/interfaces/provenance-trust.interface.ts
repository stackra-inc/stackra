/**
 * Stackra file contract:
 * Purpose: `ProvenanceTrust`: what a publish's provenance is verified against: the pinned Sigstore trust root and the OIDC
 *          issuer the signing certificate must name (STA-3976 F2).
 * Boundary: types only.
 * Runtime: worker
 * Governing contract: ADR 0453 (decision 9, amendment 2026-12-09).
 */
import type { SigstoreTrust } from "#src/interfaces/sigstore-trust.interface";

/** What the provenance must be verified against. */
export interface ProvenanceTrust {
  /** The pinned Sigstore trust root (`SIGSTORE_PUBLIC_GOOD` in the Worker). */
  readonly trust: SigstoreTrust;
  /** The OIDC issuer the signing certificate must name: REGISTRY_OIDC_ISSUER, GitHub Actions. */
  readonly issuer: string;
}
