/**
 * Stackra file contract:
 * Purpose: unit tests of `EgressRefusedError`: a refusal of kind `Forbidden` (HTTP 403) with code `egress_refused`,
 *          not retryable, whose details are the host and the reason only.
 * Boundary: test only.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0269; ADR 0140; ADR 0546.
 */
import { Enum } from "@stackra/contracts";
import { ErrorKind, isRefusal } from "@stackra/errors";
import { describe, expect, it } from "@stackra/testing";

import { EgressRefusalReason } from "#core/enums/egress-refusal-reason.enum";
import { EgressRefusedError } from "#core/errors/egress-refused.error";

describe("EgressRefusedError", () => {
  it("is a Forbidden refusal with code egress_refused that is not retried", () => {
    const refused = EgressRefusedError.create({
      host: "169.254.169.254",
      reason: EgressRefusalReason.FloorHost,
    });
    expect(isRefusal(refused, EgressRefusedError)).toBe(true);
    expect(refused.kind).toBe(ErrorKind.Forbidden);
    expect(refused.code).toBe("egress_refused");
    expect(Enum.meta(ErrorKind, refused.kind).httpStatus).toBe(403);
    expect(refused.toEnvelope()).toEqual({
      code: "egress_refused",
      category: "forbidden",
      retryable: false,
      details: { host: "169.254.169.254", reason: "floor_host" },
    });
  });
});
