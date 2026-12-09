/**
 * Stackra file contract:
 * Purpose: unit tests of `retryDecision`: an unknown error and a retryable refusal are retried while attempts remain;
 *          a refusal that is not retryable ends the work at its first attempt; work that failed for good is
 *          dead-lettered, or dropped when its plan keeps no dead letter; an unlimited plan retries until the
 *          transport's own limit (STA-3965).
 * Boundary: test only.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0269 (tests import @stackra/testing); ADR 0148 (2026-12-09
 *                     amendment).
 */
import { describe, expect, it } from "@stackra/testing";

import { Refusal } from "#core/bases/refusal.base";
import { ErrorKind } from "#core/enums/error-kind.enum";
import { RetryDecision } from "#core/enums/retry-decision.enum";
import { retryDecision } from "#core/functions/retry-decision.function";

/** Retryable: the provider may come back. */
class ProviderDownError extends Refusal({
  kind: ErrorKind.Unavailable,
  retryable: true,
}) {}

/** Not retryable: the order is gone. */
class OrderGoneError extends Refusal({
  kind: ErrorKind.Conflict,
  retryable: false,
}) {}

const PLAN = { maxAttempts: 3 };

describe(retryDecision, () => {
  it("retries an unknown error and a retryable refusal while attempts remain", () => {
    for (const error of [new Error("store down"), "thrown string", ProviderDownError.create()]) {
      expect(retryDecision(error, 1, PLAN)).toBe(RetryDecision.Retry);
      expect(retryDecision(error, 2, PLAN)).toBe(RetryDecision.Retry);
      expect(retryDecision(error, 3, PLAN)).toBe(RetryDecision.DeadLetter);
    }
  });

  it("ends a refusal that is not retryable at its first attempt", () => {
    expect(retryDecision(OrderGoneError.create(), 1, PLAN)).toBe(RetryDecision.DeadLetter);
    expect(retryDecision(OrderGoneError.create(), 1, { ...PLAN, deadLetter: false })).toBe(
      RetryDecision.Drop,
    );
  });

  it("drops work that failed for good when its plan keeps no dead letter", () => {
    expect(retryDecision(new Error("x"), 3, { maxAttempts: 3, deadLetter: false })).toBe(
      RetryDecision.Drop,
    );
    expect(retryDecision(new Error("x"), 3, { maxAttempts: 3, deadLetter: true })).toBe(
      RetryDecision.DeadLetter,
    );
  });

  it("leaves the limit to the transport with an unlimited plan", () => {
    const plan = { maxAttempts: Number.POSITIVE_INFINITY };
    expect(retryDecision(new Error("x"), 1000, plan)).toBe(RetryDecision.Retry);
    expect(retryDecision(OrderGoneError.create(), 1, plan)).toBe(RetryDecision.DeadLetter);
  });
});
