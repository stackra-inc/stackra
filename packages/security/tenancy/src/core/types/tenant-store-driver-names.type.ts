/**
 * Stackra file contract:
 * Purpose: the `DriverRegistry` entries of `TenantDirectory` and `TenantMembers`, so `DriverName<TenantDirectory>` and
 *          `DriverName<TenantMembers>` are `"memory" | "postgres"`.
 * Boundary: a module augmentation only; the stand-in for the one gen writes into `#stackra/wiring` (STA-339).
 *           `TenantStoresOptions` imports this file so the augmentation travels with the config shape.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decision 1); ADR 0294 (decision 16); ADR 0263 (gen writes the wiring).
 */
import type { TENANT_STORE_DRIVERS } from "#core/constants/tenant-store-drivers.constant";

declare module "@stackra/container" {
  interface DriverRegistry {
    /** The driver names of `TenantDirectory` (`memory`, `postgres`). */
    "tenancy.TenantDirectory": (typeof TENANT_STORE_DRIVERS)[number];

    /** The driver names of `TenantMembers` (`memory`, `postgres`). */
    "tenancy.TenantMembers": (typeof TENANT_STORE_DRIVERS)[number];
  }
}
