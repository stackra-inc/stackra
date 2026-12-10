/**
 * Stackra file contract:
 * Purpose: unit tests of `ANALYTICS_DELIVERY_SCHEMA`'s typed properties: scalars and short scalar lists pass; a nested
 *          object, a vendor-reserved name (`$set`), an over-long string, a long list and too many properties are
 *          refused, so a relayed batch cannot carry free-form data to a vendor.
 * Boundary: test only.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0483 (decision 3); ADR 0147 (amendment 2026-12-09, STA-3957).
 */
import { describe, expect, it } from "@stackra/testing";

import { ANALYTICS_DELIVERY_SCHEMA } from "#core/constants/analytics-delivery-schema.constant";

/** A delivery with `properties`. */
const delivery = (properties: Record<string, unknown>): Record<string, unknown> => ({
  eventId: "evt_1",
  name: "lead.submitted",
  properties,
  occurredAt: "2026-12-09T10:00:00.000Z",
  anonymousId: "anon_1",
  sessionId: "ses_1",
  context: { library: { name: "@stackra/analytics" } },
});

const accepts = (properties: Record<string, unknown>): boolean =>
  ANALYTICS_DELIVERY_SCHEMA.safeParse(delivery(properties)).success;

describe("ANALYTICS_DELIVERY_SCHEMA properties", () => {
  it("accepts scalars and short scalar lists", () => {
    expect(
      accepts({ plan: "pro", seats: 3, trial: false, coupon: null, tags: ["a", "b"], path: "/x" }),
    ).toBe(true);
  });

  it("refuses nested objects and vendor-reserved names", () => {
    expect(accepts({ profile: { email: "a@example.test" } })).toBe(false);
    expect(accepts({ $set: "x" })).toBe(false);
    expect(accepts({ "bad name": "x" })).toBe(false);
    expect(accepts({ rows: [{ id: 1 }] })).toBe(false);
  });

  it("refuses unbounded values and too many properties", () => {
    expect(accepts({ body: "x".repeat(1025) })).toBe(false);
    expect(accepts({ list: Array.from({ length: 51 }, () => 1) })).toBe(false);
    expect(accepts({ n: Number.POSITIVE_INFINITY })).toBe(false);
    expect(
      accepts(Object.fromEntries(Array.from({ length: 65 }, (_, index) => [`p${index}`, 1]))),
    ).toBe(false);
  });
});
