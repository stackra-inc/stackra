/**
 * Stackra file contract:
 * Purpose: unit tests of `apiSecurityHeaders` (STA-3979 F2): the six default headers, a policy that allows nothing and
 *          cannot be framed, and a fresh `Headers` on every call so one answer's edit never reaches the next.
 * Boundary: test only.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0237; STA-3979.
 */
import { describe, expect, it } from "@stackra/testing";

import { apiSecurityHeaders } from "#server/functions/api-security-headers.function";

describe(apiSecurityHeaders, () => {
  it("carries nosniff, no framing, a policy that allows nothing, no referrer, same-site and HSTS", () => {
    expect(Object.fromEntries(apiSecurityHeaders())).toEqual({
      "x-content-type-options": "nosniff",
      "x-frame-options": "DENY",
      "content-security-policy":
        "default-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
      "referrer-policy": "no-referrer",
      "cross-origin-resource-policy": "same-site",
      "strict-transport-security": "max-age=63072000; includeSubDomains",
    });
  });

  it("allows no source in the policy and no framer", () => {
    const policy = apiSecurityHeaders().get("content-security-policy") ?? "";
    expect(policy).not.toContain("'self'");
    expect(policy).not.toContain("unsafe");
    expect(policy).toContain("frame-ancestors 'none'");
  });

  it("returns a new Headers each call", () => {
    const first = apiSecurityHeaders();
    first.set("x-frame-options", "SAMEORIGIN");
    expect(apiSecurityHeaders().get("x-frame-options")).toBe("DENY");
  });
});
