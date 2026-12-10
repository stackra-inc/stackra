/**
 * Stackra file contract:
 * Purpose: unit tests of `auditFieldsOf` (STA-3977 F6): the `ctx.audit` fields an entry keeps are redacted with the
 *          logger's one redaction plus the configured extra names, secret shapes inside strings are masked, the input
 *          is never mutated, and a set over the size cap becomes a stub with its size and keys.
 * Boundary: test only; a pure function.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0212 (decision 4, amendment of 2026-12-09); ADR 0147 (decision 1); STA-3977.
 */
import { describe, expect, it } from "@stackra/testing";

import { auditFieldsOf } from "#core/functions/audit-fields-of.function";

describe("auditFieldsOf", () => {
  it("masks the built-in names and the configured extra names, and keeps the rest", () => {
    const fields = { orderId: "ord_1", apiKey: "k", customerRef: "c_1", nested: [{ token: "t" }] };
    expect(auditFieldsOf(fields, { redactFields: ["customerRef"] })).toEqual({
      orderId: "ord_1",
      apiKey: "[redacted]",
      customerRef: "[redacted]",
      nested: [{ token: "[redacted]" }],
    });
    expect(fields.apiKey).toBe("k");
  });

  it("caps the fields at maxFieldsBytes", () => {
    expect(auditFieldsOf({ a: "x".repeat(300) }, { maxFieldsBytes: 256 })).toEqual({
      truncated: true,
      bytes: 308,
      keys: ["a"],
    });
    expect(auditFieldsOf({ a: "x".repeat(10) })).toEqual({ a: "x".repeat(10) });
  });
});
