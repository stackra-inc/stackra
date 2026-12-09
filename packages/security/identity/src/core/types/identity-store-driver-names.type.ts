/**
 * Stackra file contract:
 * Purpose: the `DriverRegistry` entries of `ApiKeyStore`, `ServicePrincipals` and `AutomationPrincipals`, so
 *          `DriverName<ApiKeyStore>` is `"memory" | "postgres" | "service"`, `DriverName<ServicePrincipals>`
 *          `"config" | "memory" | "postgres"` and `DriverName<AutomationPrincipals>` `"memory" | "postgres"`.
 * Boundary: a module augmentation only; the stand-in for the one gen writes into `#stackra/wiring` (STA-339).
 *           `IdentityStoresOptions` imports this file so the augmentation travels with the config shape.
 * Runtime: isomorphic
 * Governing contract: ADR 0541 (decision 1); ADR 0294 (decision 16); ADR 0263 (gen writes the wiring).
 */
import type { API_KEY_STORE_DRIVERS } from "#core/constants/api-key-store-drivers.constant";
import type { IDENTITY_STORE_DRIVERS } from "#core/constants/identity-store-drivers.constant";
import type { SERVICE_PRINCIPALS_DRIVERS } from "#core/constants/service-principals-drivers.constant";

declare module "@stackra/container" {
  interface DriverRegistry {
    /** The driver names of `ApiKeyStore` (`memory`, `postgres`, `service`). */
    "identity.ApiKeyStore": (typeof API_KEY_STORE_DRIVERS)[number];

    /** The driver names of `ServicePrincipals` (`config`, `memory`, `postgres`). */
    "identity.ServicePrincipals": (typeof SERVICE_PRINCIPALS_DRIVERS)[number];

    /** The driver names of `AutomationPrincipals` (`memory`, `postgres`). */
    "identity.AutomationPrincipals": (typeof IDENTITY_STORE_DRIVERS)[number];
  }
}
