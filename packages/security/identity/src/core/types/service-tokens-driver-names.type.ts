/**
 * Stackra file contract:
 * Purpose: the `DriverRegistry` entry of `ServiceTokens`, so `DriverName<ServiceTokens>` is
 *          `"client_credentials" | "memory" | "zitadel"`.
 * Boundary: a module augmentation only; the stand-in for the one gen writes into `#stackra/wiring` (STA-339).
 *           `ServiceTokensOptions` imports this file so the augmentation travels with the config shape.
 * Runtime: isomorphic
 * Governing contract: ADR 0294 (decision 16); ADR 0263 (gen writes the wiring); STA-3567.
 */
import type { SERVICE_TOKENS_DRIVERS } from "#core/constants/service-tokens-drivers.constant";

declare module "@stackra/container" {
  interface DriverRegistry {
    /** The driver names of `ServiceTokens` (`client_credentials`, `memory`, `zitadel`). */
    "identity.ServiceTokens": (typeof SERVICE_TOKENS_DRIVERS)[number];
  }
}
