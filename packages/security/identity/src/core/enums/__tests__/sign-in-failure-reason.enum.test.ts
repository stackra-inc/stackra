/**
 * Stackra file contract:
 * Purpose: unit tests of `SignInFailureReason` (STA-3966): every reason in order, as snake_case codes, and only the
 *          provider outage and the failed handover are retryable.
 * Boundary: test only.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0294 (decision 16); STA-3966.
 */
import { Enum } from "@stackra/contracts";
import { describe, expect, it } from "@stackra/testing";

import { RETRYABLE_SIGN_IN_FAILURES } from "#core/constants/retryable-sign-in-failures.constant";
import { SignInFailureReason } from "#core/enums/sign-in-failure-reason.enum";

describe("SignInFailureReason", () => {
  it("lists the reasons in order", () => {
    expect(Enum.values(SignInFailureReason)).toEqual([
      "flow_missing",
      "state_mismatch",
      "provider_denied",
      "code_missing",
      "code_refused",
      "provider_unavailable",
      "token_unreadable",
      "issuer_mismatch",
      "audience_mismatch",
      "expired",
      "nonce_mismatch",
      "session_id_missing",
      "surface_refused",
      "completion_failed",
    ]);
  });

  it("marks only the provider outage and the failed handover retryable", () => {
    expect([...RETRYABLE_SIGN_IN_FAILURES]).toEqual(["provider_unavailable", "completion_failed"]);
  });
});
