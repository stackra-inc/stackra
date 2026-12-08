/**
 * Stackra file contract:
 * Purpose: `API_KEY_STORE_DRIVERS`, the names of this package's `ApiKeyStore` drivers: `memory` for dev and tests,
 *          `postgres` for the service that keeps the keys (`identity.api_keys`), and `service` for a service that only
 *          answers API-key calls and reads each key from the identity service by its hash.
 * Boundary: the stand-in for the driver table gen writes into `#stackra/wiring`; the shipped `IdentityStoresConfig$`
 *           and the `DriverRegistry` augmentation read it, so the two never drift. Only `memory` is refused in a
 *           deployed environment.
 * Runtime: isomorphic
 * Governing contract: ADR 0541 (decisions 1 and 4); ADR 0278 (amendments of 2026-11-09: the `service` driver); ADR
 *                     0294 (decision 16).
 */

/** The `ApiKeyStore` drivers of this package, by name; `memory` is the default. */
export const API_KEY_STORE_DRIVERS = ["memory", "postgres", "service"] as const;
