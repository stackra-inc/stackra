/**
 * Stackra file contract:
 * Purpose: `SANDBOX_HOST_DRIVERS`, the names of this package's `SandboxHost` drivers, their file prefixes.
 * Boundary: the stand-in for the driver table gen writes into `#stackra/wiring`; the shipped config schema and the
 *           `DriverRegistry` augmentation read it, so the two never drift.
 * Runtime: isomorphic
 * Governing contract: ADR 0294 (decision 16: drivers named by file); ADR 0543 (decision 3: the driver order).
 */

/**
 * The `SandboxHost` drivers: `none` (the default, refuses), `memory` (unit tests), `docker` (`./node`: local runs, the
 * conformance suite and CI), `daytona` (`./node`, also on Workers: the managed fallback) and `cloudflare_containers`
 * (`./worker`: production on the Workers target).
 */
export const SANDBOX_HOST_DRIVERS = [
  "none",
  "memory",
  "docker",
  "daytona",
  "cloudflare_containers",
] as const;
