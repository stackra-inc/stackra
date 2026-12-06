/**
 * Stackra file contract:
 * Purpose: `RealtimeTokenSealName`, the driver names of the `RealtimeTokenSeal` port (`process` and `hmac`),
 *          registered under the port key `realtime.RealtimeTokenSeal` so `RealtimeConfig.tokenSeal` type-checks in
 *          this package before any host's gen has run.
 * Boundary: a type and its registry augmentation only; gen writes the same names from the manifest into a service's
 *           `#stackra/wiring`, so the two declarations agree.
 * Runtime: isomorphic
 * Governing contract: ADR 0263 (ports resolve by type); ADR 0542 (decision 4).
 */

/** The drivers of `RealtimeTokenSeal`. */
export type RealtimeTokenSealName = "process" | "hmac";

declare module "@stackra/container" {
  interface DriverRegistry {
    "realtime.RealtimeTokenSeal": RealtimeTokenSealName;
  }
}
