/**
 * Stackra file contract:
 * Purpose: `CaptchaOptions`, the shape of `CaptchaConfig`: how long a captcha verifier waits for its provider's verdict.
 * Boundary: a shape class; it registers this package's own schema (`CAPTCHA_CONFIG_SCHEMA`) when the module loads, so
 *           `buildConfig(CaptchaConfig)` validates with no generated file. The default is the auth-path timeout of the
 *           transport (`OUTBOUND_DEFAULTS.authTimeout`, 5 seconds), never a literal copied here.
 * Runtime: isomorphic
 * Governing contract: ADR 0294 (decisions 19 and 26); ADR 0260 (amendment 2026-12-09, decision O2, STA-3923).
 */
import { Duration } from "@stackra/contracts";
import { registerSchemas, Schema } from "@stackra/validation";

import { CAPTCHA_CONFIG_SCHEMA } from "#core/constants/captcha-config-schema.constant";

/**
 * The captcha settings.
 *
 * @example
 * export class CaptchaConfig extends BaseCaptchaConfig {
 *   override verifyTimeout = Duration.seconds(3);
 * }
 */
export class CaptchaOptions extends Schema {
  /**
   * How long one verification may wait for the provider's answer (above zero, at most five minutes). It is on the
   * sign-in and sign-up path, so it gets the auth-path default, 5 seconds; a verification past it throws, never a
   * failed captcha.
   */
  verifyTimeout: Duration = Duration.seconds(5);
}

registerSchemas([[CaptchaOptions, CAPTCHA_CONFIG_SCHEMA]]);
