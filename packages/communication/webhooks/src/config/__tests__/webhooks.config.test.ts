/**
 * Stackra file contract:
 * Purpose: proves `WebhooksConfig` is a `Config` kind with a 15 second delivery and a 10 second object timeout, that
 *          its shipped schema's defaults equal the options' initializers, that a timeout above five minutes or not a
 *          duration is refused, and that a host subclass changes a value by overriding it.
 * Boundary: constructs config objects and parses the shipped schema only.
 * Runtime: node
 * Governing contract: ADR 0294 (decisions 19 and 26); ADR 0022 (test placement); ADR 0260 (amendment 2026-12-09,
 *                     STA-3923).
 */
import { Config } from "@stackra/config";
import { Duration } from "@stackra/contracts";
import { describe, expect, it } from "@stackra/testing";

import { WebhooksConfig } from "#config/webhooks.config";
import { WEBHOOKS_CONFIG_SCHEMA } from "#core/constants/webhooks-config-schema.constant";
import { WebhooksOptions } from "#core/schemas/webhooks-options.schema";

describe("WebhooksConfig", () => {
  it("is a configuration with a 15 second delivery and a 10 second object timeout", () => {
    const config = new WebhooksConfig();
    expect(config).toBeInstanceOf(Config);
    expect(config.deliveryTimeout).toBe(Duration.seconds(15));
    expect(config.objectTimeout).toBe(Duration.seconds(10));
  });

  it("ships a schema whose defaults equal the options' initializers", () => {
    expect(WEBHOOKS_CONFIG_SCHEMA.parse({})).toEqual({ ...new WebhooksOptions() });
  });

  it.each([Duration.minutes(6), "PT0S", "soon", 15_000])("refuses the timeout %s", (value) => {
    expect(WEBHOOKS_CONFIG_SCHEMA.safeParse({ deliveryTimeout: value }).success).toBe(false);
    expect(WEBHOOKS_CONFIG_SCHEMA.safeParse({ objectTimeout: value }).success).toBe(false);
  });

  it("takes a host override", () => {
    class HostConfig extends WebhooksConfig {
      override deliveryTimeout = Duration.seconds(30);
    }
    expect(new HostConfig().deliveryTimeout).toBe(Duration.seconds(30));
  });
});
