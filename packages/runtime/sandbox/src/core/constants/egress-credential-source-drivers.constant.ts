/**
 * Stackra file contract:
 * Purpose: `EGRESS_CREDENTIAL_SOURCE_DRIVERS`, the names of this package's `EgressCredentialSource` drivers.
 * Boundary: the stand-in for the driver table gen writes into `#stackra/wiring`; the config schema and the
 *           `DriverRegistry` augmentation read it.
 * Runtime: isomorphic
 * Governing contract: ADR 0294 (decision 16); ADR 0543 (decision 4).
 */

/** The `EgressCredentialSource` drivers: `none` (the default, adds nothing) and `memory` (tests). */
export const EGRESS_CREDENTIAL_SOURCE_DRIVERS = ["none", "memory"] as const;
