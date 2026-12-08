/**
 * Stackra file contract:
 * Purpose: unit tests of `CodeSendLimitsOptions`, `CodeSendLimitsConfig` and `CODE_SEND_LIMITS_CONFIG_SCHEMA`: the
 *          shape is registered with the shipped schema, its initializers equal the shipped defaults (STA-3683), a host
 *          override changes one number, and a zero or a fraction is refused, so no limit can be switched off.
 * Boundary: test only.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0294 (decision 26); STA-3683.
 */
import { buildConfig } from "@stackra/config";
import { describe, expect, it } from "@stackra/testing";
import { Schema, schemaOf } from "@stackra/validation";

import { CodeSendLimitsConfig } from "#config/code-send-limits.config";
import { CODE_SEND_LIMITS_CONFIG_SCHEMA } from "#core/constants/code-send-limits-config-schema.constant";
import { CodeSendLimitsOptions } from "#core/schemas/code-send-limits-options.schema";

describe("CodeSendLimitsOptions", () => {
  it("is a shape registered with the shipped schema, with equal defaults", () => {
    expect(new CodeSendLimitsOptions()).toBeInstanceOf(Schema);
    expect(schemaOf(CodeSendLimitsOptions)).toBe(CODE_SEND_LIMITS_CONFIG_SCHEMA);
    expect({ ...new CodeSendLimitsOptions() }).toEqual(CODE_SEND_LIMITS_CONFIG_SCHEMA.parse({}));
  });

  it("takes a host's number over the default", () => {
    expect(
      buildConfig(CodeSendLimitsConfig, { values: { globalPerMinute: 300 } }).globalPerMinute,
    ).toBe(300);
  });

  it("refuses a zero, a negative or a fraction", () => {
    expect(CODE_SEND_LIMITS_CONFIG_SCHEMA.safeParse({ webPerAddress: 0 }).success).toBe(false);
    expect(CODE_SEND_LIMITS_CONFIG_SCHEMA.safeParse({ globalPerMinute: -1 }).success).toBe(false);
    expect(CODE_SEND_LIMITS_CONFIG_SCHEMA.safeParse({ windowSeconds: 1.5 }).success).toBe(false);
  });
});
