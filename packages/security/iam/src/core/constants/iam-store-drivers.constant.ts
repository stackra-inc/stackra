/**
 * Stackra file contract:
 * Purpose: `IAM_STORE_DRIVERS`, the driver names this package ships for its stores (`RoleGrants`): `memory` for dev and
 *          tests, `postgres` for every deployed environment.
 * Boundary: the stand-in for the driver table gen writes into `#stackra/wiring`; the shipped `IamStoresConfig$` and the
 *           `DriverRegistry` augmentation read it, so the two never drift. A port joins this list when its `postgres`
 *           driver and migration land (ADR 0541, decision 4).
 * Runtime: isomorphic
 * Governing contract: ADR 0541 (decisions 1, 4 and 7.3); ADR 0294 (decision 16: drivers named by file); ADR 0266
 *                     (decision 2).
 */

/** The IAM store drivers, by name; `memory` is the default and is refused outside dev and test. */
export const IAM_STORE_DRIVERS = ["memory", "postgres"] as const;
