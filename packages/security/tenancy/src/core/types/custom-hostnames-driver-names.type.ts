/**
 * Stackra file contract:
 * Purpose: the `tenancy.CustomHostnames` entry of the container's `DriverRegistry`: the driver names
 *          `CustomHostnamesConfig.driver` may hold (`memory`, `cloudflare`) (STA-3549).
 * Boundary: a module augmentation only; loaded for its effect by `CustomHostnamesOptions`.
 * Runtime: isomorphic
 * Governing contract: ADR 0263 (driver names); STA-3549.
 */
import type { CUSTOM_HOSTNAMES_DRIVERS } from "#core/constants/custom-hostnames-drivers.constant";

declare module "@stackra/container" {
  interface DriverRegistry {
    /** The driver names of `CustomHostnames` (`memory`, `cloudflare`). */
    "tenancy.CustomHostnames": (typeof CUSTOM_HOSTNAMES_DRIVERS)[number];
  }
}
