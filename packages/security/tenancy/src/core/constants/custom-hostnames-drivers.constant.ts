/**
 * Stackra file contract:
 * Purpose: `CUSTOM_HOSTNAMES_DRIVERS`, the names of this package's `CustomHostnames` drivers: `memory` (tests and
 *          local runs, the default) and `cloudflare` (Cloudflare for SaaS) (STA-3549).
 * Boundary: data only; the source of the `tenancy.CustomHostnames` driver-name type and of the config schema's enum.
 * Runtime: isomorphic
 * Governing contract: ADR 0263 (ports and drivers); ADR 0294 (decision 19); STA-3549.
 */

/** The `CustomHostnames` drivers of this package, by name; `memory` is the default. */
export const CUSTOM_HOSTNAMES_DRIVERS = ["memory", "cloudflare"] as const;
