/**
 * Stackra file contract:
 * Purpose: proves `WebhooksConfig` is a `Config` kind that starts with no bucket grant and no trusted host (fail
 *          closed), that its shipped schema's defaults equal the options' initializers, that the schema refuses a
 *          malformed bucket grant, and that a host subclass grants a bucket by overriding the field.
 * Boundary: constructs config objects and parses the shipped schema only.
 * Runtime: node
 * Governing contract: ADR 0294 (decisions 19 and 26); ADR 0022 (test placement); ADR 0546 (decision 6).
 */
import { Config } from "@stackra/config";
import { describe, expect, it } from "@stackra/testing";

import { WebhooksConfig } from "#config/webhooks.config";
import { WEBHOOKS_CONFIG_SCHEMA } from "#core/constants/webhooks-config-schema.constant";
import { WebhooksOptions } from "#core/schemas/webhooks-options.schema";

describe("WebhooksConfig", () => {
  it("is a configuration that grants no bucket and trusts no private host", () => {
    const config = new WebhooksConfig();
    expect(config).toBeInstanceOf(Config);
    expect(config.s3Buckets).toEqual([]);
    expect(config.trustedHosts).toEqual([]);
  });

  it("ships a schema whose defaults equal the options' initializers", () => {
    expect(WEBHOOKS_CONFIG_SCHEMA.parse({})).toEqual({ ...new WebhooksOptions() });
  });

  it("refuses a malformed bucket grant", () => {
    for (const grant of [
      "acme-siem",
      "platform.acme=acme-siem",
      "platform.acme=Acme@123456789012",
      "x=y@1",
    ])
      expect(WEBHOOKS_CONFIG_SCHEMA.safeParse({ s3Buckets: [grant] }).success, grant).toBe(false);
    expect(
      WEBHOOKS_CONFIG_SCHEMA.safeParse({ s3Buckets: ["platform.acme=acme-siem@123456789012"] })
        .success,
    ).toBe(true);
  });

  it("takes a host override", () => {
    class HostConfig extends WebhooksConfig {
      override s3Buckets = ["platform.acme=acme-siem@123456789012"];
    }
    expect(new HostConfig().s3Buckets).toEqual(["platform.acme=acme-siem@123456789012"]);
  });
});
