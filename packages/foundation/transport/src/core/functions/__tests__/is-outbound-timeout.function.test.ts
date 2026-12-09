/**
 * Stackra file contract:
 * Purpose: unit tests of `isOutboundTimeout`: a `Duration` above zero and up to five minutes is accepted; zero, more
 *          than five minutes, a malformed string and a non-string are not.
 * Boundary: test only; pure values.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0269; ADR 0260 (amendment 2026-12-09, STA-3923).
 */
import { Duration } from "@stackra/contracts";
import { describe, expect, it } from "@stackra/testing";

import { OUTBOUND_DEFAULTS } from "#core/constants/outbound-defaults.constant";
import { isOutboundTimeout } from "#core/functions/is-outbound-timeout.function";

describe("isOutboundTimeout", () => {
  it("accepts the defaults and any duration up to five minutes", () => {
    expect(isOutboundTimeout(OUTBOUND_DEFAULTS.timeout)).toBe(true);
    expect(isOutboundTimeout(OUTBOUND_DEFAULTS.authTimeout)).toBe(true);
    expect(isOutboundTimeout(Duration.parse("200ms"))).toBe(true);
    expect(isOutboundTimeout(Duration.minutes(5))).toBe(true);
  });

  it("refuses zero, more than five minutes, a malformed string and a non-string", () => {
    expect(isOutboundTimeout(Duration.seconds(0))).toBe(false);
    expect(isOutboundTimeout(Duration.minutes(6))).toBe(false);
    expect(isOutboundTimeout("ten seconds")).toBe(false);
    expect(isOutboundTimeout(10_000)).toBe(false);
    expect(isOutboundTimeout(null)).toBe(false);
  });
});
