/**
 * Stackra file contract:
 * Purpose: `CaptchaConfig`, the captcha configuration (key `platform.captcha`): how long the `turnstile`
 *          `CaptchaVerifier` driver waits for Cloudflare's verdict.
 * Boundary: a configuration class over `CaptchaOptions` with no env map; a host or runway's `config.captcha` layer sets
 *           it, and a host overrides it as `class CaptchaConfig extends BaseCaptchaConfig` with `override` members
 *           only, inheriting the key. The Turnstile secret is no field here: the driver reads it by name from the
 *           `SecretStore`.
 * Runtime: isomorphic
 * Governing contract: ADR 0294 (decisions 19 and 20); ADR 0260 (amendment 2026-12-09, STA-3923).
 */
import { Config } from "@stackra/config";

import { CaptchaOptions } from "#core/schemas/captcha-options.schema";

/**
 * The captcha configuration.
 *
 * @example
 * import { CaptchaConfig as BaseCaptchaConfig } from "@stackra/platform";
 *
 * export class CaptchaConfig extends BaseCaptchaConfig {
 *   override verifyTimeout = Duration.seconds(3);
 * }
 */
export class CaptchaConfig extends Config({ schema: CaptchaOptions }) {}
