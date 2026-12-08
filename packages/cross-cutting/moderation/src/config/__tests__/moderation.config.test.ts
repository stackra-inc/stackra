/**
 * Stackra file contract:
 * Purpose: proves the configuration of @stackra/moderation is a `Config` kind that starts from its defaults and that a
 *          host subclass changes a value by overriding it.
 * Boundary: constructs config objects only.
 * Runtime: node
 * Governing contract: ADR 0294 (decision 19); ADR 0022 (test placement).
 */
import { Config } from "@stackra/config";

import { ModerationConfig } from "#config/moderation.config";

describe("ModerationConfig", () => {
  it("is a configuration that starts enabled", () => {
    expect(new ModerationConfig()).toBeInstanceOf(Config);
    expect(new ModerationConfig().enabled).toBe(true);
  });

  it("takes a host override", () => {
    class HostConfig extends ModerationConfig {
      override enabled = false;
    }
    expect(new HostConfig().enabled).toBe(false);
  });
});
