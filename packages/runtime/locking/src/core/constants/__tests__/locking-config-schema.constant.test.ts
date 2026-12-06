/**
 * Stackra file contract:
 * Purpose: unit tests of `LOCKING_CONFIG_SCHEMA`: the full default from `{}`, the driver names closed to the shipped
 *          drivers, and the generated host form `Base$.extend(...)`.
 * Boundary: test only.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0269 (tests import @stackra/testing); ADR 0294 (decision 26).
 */
import { describe, expect, it } from "@stackra/testing";

import { LOCKING_CONFIG_SCHEMA } from "#core/constants/locking-config-schema.constant";

describe("LOCKING_CONFIG_SCHEMA", () => {
  it("parses {} to the default", () => {
    expect(LOCKING_CONFIG_SCHEMA.parse({})).toEqual({
      driver: "postgres",
      valkeyUrl: "",
      valkey: { keyPrefix: "lock:" },
      durableObject: { binding: "LOCKS", shards: 16 },
    });
  });

  it("takes the shipped drivers and refuses others", () => {
    expect(LOCKING_CONFIG_SCHEMA.parse({ driver: "memory" }).driver).toBe("memory");
    expect(LOCKING_CONFIG_SCHEMA.parse({ driver: "valkey" }).driver).toBe("valkey");
    expect(LOCKING_CONFIG_SCHEMA.parse({ driver: "durable_object" }).driver).toBe("durable_object");
    expect(LOCKING_CONFIG_SCHEMA.safeParse({ driver: "redis" }).success).toBe(false);
  });

  it("bounds the durable_object shards and takes only a binding name", () => {
    expect(LOCKING_CONFIG_SCHEMA.safeParse({ durableObject: { shards: 0 } }).success).toBe(false);
    expect(LOCKING_CONFIG_SCHEMA.safeParse({ durableObject: { shards: 1025 } }).success).toBe(
      false,
    );
    expect(LOCKING_CONFIG_SCHEMA.safeParse({ durableObject: { shards: 2.5 } }).success).toBe(false);
    expect(LOCKING_CONFIG_SCHEMA.safeParse({ durableObject: { binding: "locks" } }).success).toBe(
      false,
    );
    expect(LOCKING_CONFIG_SCHEMA.parse({ durableObject: { shards: 1 } }).durableObject).toEqual({
      binding: "LOCKS",
      shards: 1,
    });
  });

  it("is extended by a host's generated schema", () => {
    const Host$ = LOCKING_CONFIG_SCHEMA.extend({
      driver: LOCKING_CONFIG_SCHEMA.shape.driver.unwrap().default("memory"),
    });
    expect(Host$.parse({})).toMatchObject({ driver: "memory" });
  });
});
