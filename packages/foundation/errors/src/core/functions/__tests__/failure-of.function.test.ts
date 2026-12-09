/**
 * Stackra file contract:
 * Purpose: unit tests of `failureOf`: a refusal keeps its code and message; any other error keeps `internal` for both,
 *          with the reporter's event id when one is given, and never its own text (STA-3965).
 * Boundary: test only.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0269 (tests import @stackra/testing); ADR 0140; ADR 0148
 *                     (2026-12-09 amendment).
 */
import { describe, expect, it } from "@stackra/testing";

import { Refusal } from "#core/bases/refusal.base";
import { ErrorKind } from "#core/enums/error-kind.enum";
import { failureOf } from "#core/functions/failure-of.function";

/** Not retryable: the order is gone. */
class OrderGoneError extends Refusal({
  kind: ErrorKind.Conflict,
  retryable: false,
}) {}

describe(failureOf, () => {
  it("keeps a refusal's code and message", () => {
    const refusal = OrderGoneError.create();
    expect(failureOf(refusal)).toEqual({ code: "order_gone", message: refusal.message });
  });

  it("keeps only internal of any other error, never its own text", () => {
    const leaky = new Error("connect ECONNREFUSED 10.0.0.7:5432 password=hunter2");
    expect(failureOf(leaky)).toEqual({ code: "internal", message: "internal" });
    expect(failureOf("thrown string")).toEqual({ code: "internal", message: "internal" });
    expect(JSON.stringify(failureOf(leaky))).not.toContain("hunter2");
  });

  it("names the reporter's event id of an unknown error when one is given", () => {
    expect(failureOf(new Error("x"), "evt_123")).toEqual({
      code: "internal",
      message: "internal (event evt_123)",
    });
    expect(failureOf(new Error("x"), "")).toEqual({ code: "internal", message: "internal" });
  });
});
