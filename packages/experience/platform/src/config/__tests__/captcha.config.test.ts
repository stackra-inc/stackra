/**
 * Stackra file contract:
 * Purpose: unit tests of `CaptchaConfig`: keyed `platform.captcha`, built with a 5-second verification timeout (the
 *          transport's auth-path default), overridden by a host or a value, refusing a timeout that is not a Duration
 *          up to five minutes; the shipped schema's defaults equal `CaptchaOptions`' initializers.
 * Boundary: test only.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0294 (decisions 19, 20 and 26); ADR 0260 (amendment 2026-12-09,
 *                     STA-3923).
 */
import { buildConfig, ConfigInvalidError, configKey } from "@stackra/config";
import { Duration } from "@stackra/contracts";
import { describe, expect, it } from "@stackra/testing";
import { OUTBOUND_DEFAULTS } from "@stackra/transport";

import { CaptchaConfig as BaseCaptchaConfig } from "#config/captcha.config";
import { CAPTCHA_CONFIG_SCHEMA } from "#core/constants/captcha-config-schema.constant";
import { CaptchaOptions } from "#core/schemas/captcha-options.schema";

/** A host's override: a tighter wait. */
class CaptchaConfig extends BaseCaptchaConfig {
  override verifyTimeout = Duration.seconds(3);
}

describe("CaptchaConfig", () => {
  it("is keyed platform.captcha", () => {
    expect(configKey(BaseCaptchaConfig, "platform")).toBe("platform.captcha");
  });

  it("builds with the auth-path timeout", () => {
    expect(buildConfig(BaseCaptchaConfig).verifyTimeout).toBe(OUTBOUND_DEFAULTS.authTimeout);
  });

  it("takes a host's override and a value", () => {
    expect(buildConfig(CaptchaConfig).verifyTimeout).toBe(Duration.seconds(3));
    expect(
      buildConfig(BaseCaptchaConfig, { values: { verifyTimeout: Duration.seconds(8) } })
        .verifyTimeout,
    ).toBe(Duration.seconds(8));
  });

  it("refuses a timeout that is not a Duration up to five minutes", () => {
    for (const verifyTimeout of ["soon" as Duration, Duration.minutes(6)])
      expect(() => buildConfig(BaseCaptchaConfig, { values: { verifyTimeout } })).toThrow(
        ConfigInvalidError,
      );
  });

  it("ships schema defaults equal to the shape's initializers", () => {
    expect(CAPTCHA_CONFIG_SCHEMA.parse({})).toEqual({ ...new CaptchaOptions() });
  });
});
