/**
 * Stackra file contract:
 * Purpose: the `DriverRegistry` entry of `IdpAdmin`, so `DriverName<IdpAdmin>` is `"memory" | "zitadel"`.
 * Boundary: a module augmentation only; the stand-in for the one gen writes into `#stackra/wiring` (STA-339).
 *           `IdpAdminOptions` imports this file so the augmentation travels with the config shape.
 * Runtime: isomorphic
 * Governing contract: ADR 0294 (decision 16); ADR 0263 (gen writes the wiring).
 */
import type { IDP_ADMIN_DRIVERS } from "#core/constants/idp-admin-drivers.constant";

declare module "@stackra/container" {
  interface DriverRegistry {
    /** The driver names of `IdpAdmin` (`memory`, `zitadel`). */
    "identity.IdpAdmin": (typeof IDP_ADMIN_DRIVERS)[number];
  }
}
