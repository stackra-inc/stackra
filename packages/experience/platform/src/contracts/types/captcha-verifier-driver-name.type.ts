/**
 * Stackra file contract:
 * Purpose: `CaptchaVerifierDriverName`, the driver names of the `CaptchaVerifier` port this package ships (`memory` in
 *          `.`, `turnstile` in `./worker` and `./node`), registered under the port key `platform.CaptchaVerifier` so
 *          `DriverName<CaptchaVerifier>` is exactly these names and a service's config field that picks the captcha
 *          driver type-checks before any host's gen has run (STA-3600).
 * Boundary: a type and the `DriverRegistry` augmentation only, with exactly the names of the drivers this package ships
 *           (named by their file prefix), so it agrees with the entry gen writes for this port and with the committed
 *           manifest's `platform.CaptchaVerifier` candidates. A new driver file adds its name here. It lives beside the
 *           port in `./contracts` (the leaf entry), and `./contracts` re-exports the type, so the augmentation reaches
 *           every consumer that imports `CaptchaVerifier` without pulling in a driver.
 * Runtime: isomorphic
 * Governing contract: ADR 0294 (decision 4: a driver choice is a `DriverName<Port>` field; decision 19); ADR 0263
 *                     (decision 9: gen writes the registry); STA-1805, STA-1810 (`~key` brands narrow `DriverName`).
 */

/**
 * The drivers of `CaptchaVerifier`: `memory` (no provider, tests and local runs) and `turnstile` (Cloudflare
 * Turnstile's siteverify, production).
 *
 * @example
 * // a service's config schema picks the driver by name; runway sets it per environment
 * export class SupportOptions extends Schema {
 *   captcha: DriverName<CaptchaVerifier> = "turnstile";
 * }
 */
export type CaptchaVerifierDriverName = "memory" | "turnstile";

declare module "@stackra/container" {
  interface DriverRegistry {
    /** The driver names of `CaptchaVerifier` (`memory`, `turnstile`). */
    "platform.CaptchaVerifier": CaptchaVerifierDriverName;
  }
}
