/**
 * Stackra file contract:
 * Purpose: the `DriverRegistry` entries of the tenant stores (`TenantDirectory`, `TenantMembers`, `TenantProfile`,
 *          `TenantTokens`, `TenantPlacement`, `TenantShares`), so each `DriverName<Port>` is `"memory" | "postgres"`.
 * Boundary: a module augmentation only; the stand-in for the one gen writes into `#stackra/wiring` (STA-339).
 *           `TenantStoresOptions` imports this file so the augmentation travels with the config shape.
 * Runtime: isomorphic
 * Governing contract: ADR 0541 (decision 1, second slice); ADR 0294 (decision 16); ADR 0263 (gen writes the wiring).
 */
import type { TENANT_STORE_DRIVERS } from "#core/constants/tenant-store-drivers.constant";

declare module "@stackra/container" {
  interface DriverRegistry {
    /** The driver names of `TenantDirectory` (`memory`, `postgres`). */
    "tenancy.TenantDirectory": (typeof TENANT_STORE_DRIVERS)[number];

    /** The driver names of `TenantMembers` (`memory`, `postgres`). */
    "tenancy.TenantMembers": (typeof TENANT_STORE_DRIVERS)[number];

    /** The driver names of `TenantProfile` (`memory`, `postgres`). */
    "tenancy.TenantProfile": (typeof TENANT_STORE_DRIVERS)[number];

    /** The driver names of `TenantTokens` (`memory`, `postgres`). */
    "tenancy.TenantTokens": (typeof TENANT_STORE_DRIVERS)[number];

    /** The driver names of `TenantPlacement` (`memory`, `postgres`). */
    "tenancy.TenantPlacement": (typeof TENANT_STORE_DRIVERS)[number];

    /** The driver names of `TenantShares` (`memory`, `postgres`). */
    "tenancy.TenantShares": (typeof TENANT_STORE_DRIVERS)[number];
  }
}
