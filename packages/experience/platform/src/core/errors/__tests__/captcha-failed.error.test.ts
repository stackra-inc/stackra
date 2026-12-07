/**
 * Stackra file contract:
 * Purpose: unit test of `CaptchaFailedError` (STA-3605): a forbidden refusal coded `captcha_failed`, not retryable, that
 *          serialises like the other typed refusals (code, category, retry flag, no details) and is what an action
 *          throws when the memory driver says no.
 * Boundary: test only; the verifier is the package's memory driver.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0140 (error envelope and kinds); ADR 0269 (fakes are real drivers).
 */
import { ErrorKind, isRefusal } from "@stackra/errors";
import { describe, expect, it } from "@stackra/testing";

import { MemoryCaptchaVerifierDriver } from "#core/drivers/memory-captcha-verifier.driver";
import { CaptchaFailedError } from "#core/errors/captcha-failed.error";

describe("CaptchaFailedError", () => {
  it("is a forbidden refusal coded captcha_failed, not retryable", () => {
    const error = CaptchaFailedError.create();
    expect(isRefusal(error, CaptchaFailedError)).toBe(true);
    expect(error).toBeInstanceOf(Error);
    expect(error.kind).toBe(ErrorKind.Forbidden);
    expect(error.code).toBe("captcha_failed");
    expect(error.category).toBe("forbidden");
    expect(error.retryable).toBe(false);
    expect(error.message).toBe("captcha_failed");
  });

  it("serialises to the envelope with no details", () => {
    expect(CaptchaFailedError.create().toEnvelope({ correlationId: "trc_1" })).toEqual({
      code: "captcha_failed",
      category: "forbidden",
      retryable: false,
      correlationId: "trc_1",
    });
  });

  it("is what an action throws when the verifier says no", async () => {
    const captcha = new MemoryCaptchaVerifierDriver();
    captcha.accepts = false;
    const submit = async (token: string) => {
      if (!(await captcha.verify(token))) throw CaptchaFailedError.create();
      return "accepted";
    };
    await expect(submit("token")).rejects.toSatisfy((error: unknown) =>
      isRefusal(error, CaptchaFailedError),
    );
    captcha.accepts = true;
    await expect(submit("token")).resolves.toBe("accepted");
  });
});
