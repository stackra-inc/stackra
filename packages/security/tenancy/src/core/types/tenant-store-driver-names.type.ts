/**
 * Stackra file contract:
 * Purpose: the `DriverRegistry` entries of the tenant stores (`TenantDirectory`, `TenantMembers`, `TenantProfile`,
 *          `TenantTokens`, `TenantPlacement`, `TenantShares`), so each `DriverName<Port>` is `"memory" | "postgres"`.
 * Boundary: a module augmentation only; the stand-in for the one gen writes into `#stackra/wiring` (STA-339).
 *           `TenantStoresOptions` imports this file so the augmentation travels with the config shape. These six keys
 *           stay closed to this package's own names: a product that ships its own driver of one of the ports (Figentra
 *           OS's `records_scope_tokens` for `TenantTokens`) never redeclares the key here, which would be TS2717; gen
 *           sees this authored key and writes the product's names under `MemberDriverRegistry` with the same key, and
 *           `DriverName<Port>` unions both, so in that product `DriverName<TenantTokens>` is
 *           `"memory" | "postgres" | "records_scope_tokens"` and a misspelling is still an error.
 * Runtime: isomorphic
 * Governing contract: ADR 0541 (decision 1, second slice; amendment of 2026-12-09); ADR 0294 (decision 16); ADR 0263
 *                     (gen writes the wiring); STA-1605; STA-4009.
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
