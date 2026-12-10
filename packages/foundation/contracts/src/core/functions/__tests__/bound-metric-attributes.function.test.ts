/**
 * Stackra file contract:
 * Purpose: unit tests of `boundMetricAttributes`: codes, numbers and flags are kept; id-, personal- and secret-named
 *          keys in any separator style, per-request OpenTelemetry keys, UUID and public-id values and over-long strings
 *          are dropped and counted; the input is never mutated.
 * Boundary: test only; imports the subject through its `#core` alias.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0147 (amendment 2026-12-09, STA-3957).
 */
import { describe, expect, it } from "@stackra/testing";

import { boundMetricAttributes } from "#core/functions/bound-metric-attributes.function";

describe("boundMetricAttributes", () => {
  it("keeps bounded codes, numbers and flags", () => {
    const attributes = {
      outcome: "ok",
      "http.route": "/orders/{id}",
      "http.response.status_code": 200,
      "server.address": "api.stripe.com",
      cached: true,
      reason: "unauthenticated",
    };
    expect(boundMetricAttributes(attributes)).toEqual({ attributes, dropped: 0 });
  });

  it("drops id, personal and secret keys in any separator style", () => {
    expect(
      boundMetricAttributes({
        scopeId: "x",
        "tenant.id": "x",
        user_id: "x",
        customerEmail: "x",
        "session.id": "x",
        apiToken: "x",
        outcome: "ok",
      }),
    ).toEqual({ attributes: { outcome: "ok" }, dropped: 6 });
  });

  it("drops per-request OpenTelemetry keys", () => {
    expect(
      boundMetricAttributes({
        "url.full": "https://x.example/a?b=c",
        "client.address": "203.0.113.9",
        "user_agent.original": "curl/8",
        "db.query.text": "select 1",
      }).dropped,
    ).toBe(4);
  });

  it("drops identifier and free-form values under any key", () => {
    expect(
      boundMetricAttributes({
        a: "0f8fad5b-d9cb-469f-a165-70867728950e",
        b: "usr_01J8ZK3V6Q9X2B7N4M5P0R1T2W",
        c: "01J8ZK3V6Q9X2B7N4M5P0R1T2W",
        d: "x".repeat(129),
        e: "a".repeat(128),
      }),
    ).toEqual({ attributes: { e: "a".repeat(128) }, dropped: 4 });
  });

  it("returns a frozen copy and never mutates its input", () => {
    const input = { scopeId: "x", outcome: "ok" };
    const { attributes } = boundMetricAttributes(input);
    expect(Object.isFrozen(attributes)).toBe(true);
    expect(input).toEqual({ scopeId: "x", outcome: "ok" });
    expect(boundMetricAttributes()).toEqual({ attributes: {}, dropped: 0 });
  });
});
