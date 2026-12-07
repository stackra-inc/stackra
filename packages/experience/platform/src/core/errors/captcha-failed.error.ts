/**
 * Stackra file contract:
 * Purpose: `CaptchaFailedError` (`captcha_failed`), the one refusal every product throws when a public form's captcha
 *          token does not pass `CaptchaVerifier.verify`, so every client sees the same code for the same failure
 *          instead of each product declaring its own (STA-3605).
 * Boundary: kind `Forbidden` (403), the kind of the other checks that refuse a request before it runs
 *           (`csrf_token_invalid`, `origin_not_allowed`, `guardrail_blocked`): the caller is known to be making the call
 *           (it is not `Unauthenticated`, which asks the caller to sign in) and the input is well formed (it is not
 *           `Validation`), but the check says no. Not retryable as sent: the same token never passes again, so the
 *           form asks for a fresh captcha before it resubmits. No details: nothing of the token, the address or the
 *           provider's answer travels with it, and its message is its code, so it is safe to show and to log. The
 *           action that asked throws it; the drivers only answer yes or no, and a provider outage stays a thrown
 *           `Error` (a 5xx), never this refusal. The client turns the code into the visitor's words in its own
 *           locale.
 * Runtime: isomorphic
 * Governing contract: ADR 0140 (error envelope and kinds); ADR 0294 (decisions 16 and 20); ADR 0437 (server-check
 *                     order); ADR 0231 (snake_case codes).
 */
import { ErrorKind, Refusal } from "@stackra/errors";

/**
 * The captcha token did not pass; the form must ask for a new one.
 *
 * @example
 * if (!(await this.captcha.verify(input.captchaToken, ctx.remoteIp))) throw CaptchaFailedError.create();
 */
export class CaptchaFailedError extends Refusal({
  kind: ErrorKind.Forbidden,
  retryable: false,
}) {}
