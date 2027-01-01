/**
 * Stackra file contract:
 * Purpose: `RegistryLimits`: the three rate limiters the registry uses, per client address (STA-3976 F5).
 * Boundary: types only; the limits themselves are wrangler.jsonc configuration.
 * Runtime: worker
 * Governing contract: ADR 0453 (decision 19, as amended 2026-12-09).
 */
import type { RateLimiter } from "#src/interfaces/rate-limiter.interface";

/** The registry's rate limiters, keyed by the client's address (`clientKey`). */
export interface RegistryLimits {
  /** Every GET and HEAD: packuments, tarballs, the catalogue and the browser. */
  readonly read: RateLimiter;
  /** Every other method: the OIDC exchange, publish, dist-tag writes and the licence API. */
  readonly write: RateLimiter;
  /**
   * A tarball unpacked for an anonymous browser read (a README or a declared cover on a cache miss), counted just
   * before the gunzip, so no client can make the Worker decompress archive after archive.
   */
  readonly unpack: RateLimiter;
}
