/**
 * Stackra file contract:
 * Purpose: unit tests of `UpstreamFailedError`: a refusal of kind `Unavailable` with code `upstream_failed`, retryable true, whose details are
 *          the host and the status only.
 * Boundary: test only.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0269; ADR 0140; ADR 0260 (amendment 2026-12-09, STA-3923).
 */
import { ErrorKind, isRefusal } from "@stackra/errors";
import { describe, expect, it } from "@stackra/testing";

import { UpstreamFailedError } from "#core/errors/upstream-failed.error";

describe("UpstreamFailedError", () => {
  it("is a Unavailable refusal with code upstream_failed", () => {
    const refused = UpstreamFailedError.create({ host: "a.test", status: 502 });
    expect(isRefusal(refused, UpstreamFailedError)).toBe(true);
    expect(refused.kind).toBe(ErrorKind.Unavailable);
    expect(refused.toEnvelope()).toEqual({
      code: "upstream_failed",
      category: "unavailable",
      retryable: true,
      details: { host: "a.test", status: 502 },
    });
  });
});
