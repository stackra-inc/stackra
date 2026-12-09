/**
 * Stackra file contract:
 * Purpose: unit tests of `UpstreamUnreachableError`: a refusal of kind `Unavailable` with code `upstream_unreachable`, retryable true, whose details are
 *          the host only.
 * Boundary: test only.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0269; ADR 0140; ADR 0260 (amendment 2026-12-09, STA-3923).
 */
import { ErrorKind, isRefusal } from "@stackra/errors";
import { describe, expect, it } from "@stackra/testing";

import { UpstreamUnreachableError } from "#core/errors/upstream-unreachable.error";

describe("UpstreamUnreachableError", () => {
  it("is a Unavailable refusal with code upstream_unreachable", () => {
    const refused = UpstreamUnreachableError.create({ host: "a.test" });
    expect(isRefusal(refused, UpstreamUnreachableError)).toBe(true);
    expect(refused.kind).toBe(ErrorKind.Unavailable);
    expect(refused.toEnvelope()).toEqual({
      code: "upstream_unreachable",
      category: "unavailable",
      retryable: true,
      details: { host: "a.test" },
    });
  });
});
