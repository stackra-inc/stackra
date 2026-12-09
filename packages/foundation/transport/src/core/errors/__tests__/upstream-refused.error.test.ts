/**
 * Stackra file contract:
 * Purpose: unit tests of `UpstreamRefusedError`: a refusal of kind `Internal` with code `upstream_refused`, retryable false, whose details are
 *          the host and the status only.
 * Boundary: test only.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0269; ADR 0140; ADR 0260 (amendment 2026-12-09, STA-3923).
 */
import { ErrorKind, isRefusal } from "@stackra/errors";
import { describe, expect, it } from "@stackra/testing";

import { UpstreamRefusedError } from "#core/errors/upstream-refused.error";

describe("UpstreamRefusedError", () => {
  it("is a Internal refusal with code upstream_refused", () => {
    const refused = UpstreamRefusedError.create({ host: "a.test", status: 401 });
    expect(isRefusal(refused, UpstreamRefusedError)).toBe(true);
    expect(refused.kind).toBe(ErrorKind.Internal);
    expect(refused.toEnvelope()).toEqual({
      code: "upstream_refused",
      category: "internal",
      retryable: false,
      details: { host: "a.test", status: 401 },
    });
  });
});
