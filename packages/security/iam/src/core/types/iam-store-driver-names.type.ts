/**
 * Stackra file contract:
 * Purpose: the `DriverRegistry` entry of `RoleGrants`, so `DriverName<RoleGrants>` is `"memory" | "postgres"`.
 * Boundary: a module augmentation only; the stand-in for the one gen writes into `#stackra/wiring` (STA-339).
 *           `IamStoresOptions` imports this file so the augmentation travels with the config shape.
 * Runtime: isomorphic
 * Governing contract: ADR 0541 (decision 1); ADR 0294 (decision 16); ADR 0263 (gen writes the wiring).
 */
import type { IAM_STORE_DRIVERS } from "#core/constants/iam-store-drivers.constant";

declare module "@stackra/container" {
  interface DriverRegistry {
    /** The driver names of `RoleGrants` (`memory`, `postgres`). */
    "iam.RoleGrants": (typeof IAM_STORE_DRIVERS)[number];
  }
}
