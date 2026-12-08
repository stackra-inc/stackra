/**
 * Stackra file contract:
 * Purpose: proves `BotsConfig` is a `Config` kind that starts with the bot off and no secrets, that its shipped
 *          schema's defaults equal the options' initializers, and that a host subclass changes a value by overriding
 *          it.
 * Boundary: constructs config objects and parses the shipped schema only.
 * Runtime: node
 * Governing contract: ADR 0294 (decisions 19 and 26); ADR 0022 (test placement); STA-3700.
 */
import { Config } from "@stackra/config";
import { describe, expect, it } from "@stackra/testing";

import { BotsConfig } from "#config/bots.config";
import { BOTS_CONFIG_SCHEMA } from "#core/constants/bots-config-schema.constant";
import { BotsOptions } from "#core/schemas/bots-options.schema";

describe("BotsConfig", () => {
  it("is a configuration that starts with the bot off and no secrets", () => {
    const config = new BotsConfig();
    expect(config).toBeInstanceOf(Config);
    expect(config.telegramEnabled).toBe(false);
    expect(config.telegramBotToken).toBe("");
    expect(config.telegramWebhookSecret).toBe("");
    expect(config.telegramLanguages).toEqual(["en", "ar"]);
  });

  it("ships a schema whose defaults equal the options' initializers", () => {
    expect(BOTS_CONFIG_SCHEMA.parse({})).toEqual({ ...new BotsOptions() });
  });

  it("refuses a webhook URL that is not https", () => {
    expect(
      BOTS_CONFIG_SCHEMA.safeParse({ telegramWebhookUrl: "http://api.acme.test/x" }).success,
    ).toBe(false);
    expect(
      BOTS_CONFIG_SCHEMA.safeParse({ telegramWebhookUrl: "https://api.acme.test/x" }).success,
    ).toBe(true);
  });

  it("takes a host override", () => {
    class HostConfig extends BotsConfig {
      override telegramEnabled = true;
    }
    expect(new HostConfig().telegramEnabled).toBe(true);
  });
});
