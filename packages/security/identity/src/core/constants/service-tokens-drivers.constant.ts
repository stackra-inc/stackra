/**
 * Stackra file contract:
 * Purpose: `SERVICE_TOKENS_DRIVERS`, the names of this package's `ServiceTokens` drivers, their file prefixes.
 * Boundary: the stand-in for the driver table gen writes into `#stackra/wiring`; the shipped config schema and the
 *           `DriverRegistry` augmentation read it, so the two never drift.
 * Runtime: isomorphic
 * Governing contract: ADR 0294 (decision 16: drivers named by file); ADR 0209 (decision 3); STA-3567.
 */

/**
 * The `ServiceTokens` drivers of this package, by name: `zitadel` (the JWT profile, the default), `client_credentials`
 * (the fallback where a key file cannot be held) and `memory` (tests).
 */
export const SERVICE_TOKENS_DRIVERS = ["client_credentials", "memory", "zitadel"] as const;
