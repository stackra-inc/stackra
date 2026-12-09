/**
 * Stackra file contract:
 * Purpose: `SETTING_REVISION_STORE_DRIVERS`, the names of this package's `SettingRevisionStore` drivers, their file
 *          prefixes, the values `settings.revisions` takes.
 * Boundary: the stand-in for the driver table gen writes into `#stackra/wiring`; the shipped config schema and the
 *           `DriverRegistry` augmentation read it, so the two never drift. The first name is the schema's default.
 * Runtime: isomorphic
 * Governing contract: ADR 0294 (decision 16: drivers named by file); ADR 0213 (decision 5); STA-3883.
 */

/**
 * The `SettingRevisionStore` drivers of this package, by name; `memory` is the default, `postgres` is a service's
 * (`./node`, which a Worker loads too: ADR 0542 decision 5).
 */
export const SETTING_REVISION_STORE_DRIVERS = ["memory", "postgres"] as const;
