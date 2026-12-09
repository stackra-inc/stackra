/**
 * Stackra file contract:
 * Purpose: `SERVICE_PRINCIPALS_DRIVERS`, the names of this package's `ServicePrincipals` drivers: `config` (the
 *          callers runway renders into `identity.service_principals`, STA-3565, and the default), `memory` for dev and
 *          tests, and `postgres` for a service that keeps its principals in `identity.service_principals` (ADR 0541).
 * Boundary: the stand-in for the driver table gen writes into `#stackra/wiring`; the shipped `IdentityStoresConfig$`
 *           and the `DriverRegistry` augmentation read it, so the two never drift. Only `memory` is refused in a
 *           deployed environment. `config` is the default so a deployed service keeps the configured list gen binds
 *           by default (`systemDriverDefaults`), now that the `servicePrincipals` field selects the driver.
 * Runtime: isomorphic
 * Governing contract: ADR 0541 (decisions 1 and 4); ADR 0209 (decision 3); ADR 0294 (decision 16); STA-3565.
 */

/** The `ServicePrincipals` drivers of this package, by name; `config` is the default. */
export const SERVICE_PRINCIPALS_DRIVERS = ["config", "memory", "postgres"] as const;
