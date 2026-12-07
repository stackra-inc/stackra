/**
 * Stackra file contract:
 * Purpose: `RecipientLocalesDriverName`, the driver names of the `RecipientLocales` port (`default_locale`,
 *          `identity`), registered under the port key `notifications.RecipientLocales` so
 *          `NotificationsConfig.localeDriver` type-checks in this package before any host's gen has run.
 * Boundary: a type and the `DriverRegistry` augmentation, with exactly the names of the drivers this package ships, so
 *           it agrees with what gen writes for this port in a host's `#stackra/wiring`: both in `.`.
 * Runtime: isomorphic
 * Governing contract: ADR 0294 (decision 4: a driver choice is a `DriverName<Port>` field); ADR 0263 (decision 9);
 *                     STA-3601.
 */

/** The drivers of `RecipientLocales`. */
export type RecipientLocalesDriverName = "default_locale" | "identity";

declare module "@stackra/container" {
  interface DriverRegistry {
    "notifications.RecipientLocales": RecipientLocalesDriverName;
  }
}
