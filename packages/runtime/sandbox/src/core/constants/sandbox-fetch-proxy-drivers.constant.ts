/**
 * Stackra file contract:
 * Purpose: `SANDBOX_FETCH_PROXY_DRIVERS`, the names of this package's selectable `SandboxFetchProxy` drivers.
 * Boundary: the stand-in for the driver table gen writes into `#stackra/wiring`; the config schema and the
 *           `DriverRegistry` augmentation read it. The pool child's `ipc` driver is internal and never listed.
 * Runtime: isomorphic
 * Governing contract: ADR 0294 (decision 16); ADR 0154 (decision 5); ADR 0543 (decision 4).
 */

/** The `SandboxFetchProxy` drivers: `egress_gateway` (the code step's fetch through the egress gateway). */
export const SANDBOX_FETCH_PROXY_DRIVERS = ["egress_gateway"] as const;
