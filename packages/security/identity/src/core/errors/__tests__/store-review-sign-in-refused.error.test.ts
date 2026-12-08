/**
 * Stackra file contract:
 * Purpose: unit test of `StoreReviewSignInRefusedError`: an `Unauthenticated` refusal (`store_review_sign_in_refused`),
 *          not retryable, with no details, so it never tells which store review check failed.
 * Boundary: test only.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0140; STA-3694.
 */
import { ErrorKind, isRefusal } from "@stackra/errors";
import { describe, expect, it } from "@stackra/testing";

import { StoreReviewSignInRefusedError } from "#core/errors/store-review-sign-in-refused.error";

describe("StoreReviewSignInRefusedError", () => {
  it("is an Unauthenticated refusal with no details", () => {
    const error = StoreReviewSignInRefusedError.create();
    expect(isRefusal(error)).toBe(true);
    expect(error.code).toBe("store_review_sign_in_refused");
    expect(error.kind).toBe(ErrorKind.Unauthenticated);
    expect(error.retryable).toBe(false);
    expect(error.details).toEqual({});
  });
});
