/**
 * Stackra file contract:
 * Purpose: `IDENTITY_STORE_DRIVERS`, the driver names this package ships for its automation principal store
 *          (`AutomationPrincipals`): `memory` for dev and tests, `postgres` for every deployed environment.
 * Boundary: the stand-in for the driver table gen writes into `#stackra/wiring`; the shipped `IdentityStoresConfig$`
 *           and the `DriverRegistry` augmentation read it, so the two never drift. A port joins this list when its
 *           `postgres` driver lands (ADR 0541, decision 4). `ApiKeyStore` and `ServicePrincipals` have a third driver and
 *           their own lists (`API_KEY_STORE_DRIVERS`, `SERVICE_PRINCIPALS_DRIVERS`).
 * Runtime: isomorphic
 * Governing contract: ADR 0541 (decisions 1 and 4); ADR 0294 (decision 16: drivers named by file); ADR 0266 (decision 2).
 */

/** The automation principal store drivers of this package, by name; `memory` is the default and is refused outside dev and test. */
export const IDENTITY_STORE_DRIVERS = ["memory", "postgres"] as const;
