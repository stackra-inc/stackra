/**
 * Stackra file contract:
 * Purpose: unit tests of `WebhookPayloadInvalidError`: a validation refusal (HTTP 400) that is never retried, carries
 *          no details, and keeps the parse error as its cause.
 * Boundary: test only.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0140; ADR 0328; STA-3960.
 */
import { Enum } from "@stackra/contracts";
import { ErrorKind, isRefusal } from "@stackra/errors";
import { describe, expect, it } from "@stackra/testing";

import { WebhookPayloadInvalidError } from "#core/errors/webhook-payload-invalid.error";

describe("WebhookPayloadInvalidError", () => {
  it("is a validation refusal answered 400 and never retried, with no details", () => {
    const error = WebhookPayloadInvalidError.create();
    expect(isRefusal(error, WebhookPayloadInvalidError)).toBe(true);
    expect(error.retryable).toBe(false);
    expect(Enum.meta(ErrorKind, error.kind).httpStatus).toBe(400);
    expect(error.toEnvelope()).toEqual({
      code: "webhook_payload_invalid",
      category: "validation",
      retryable: false,
    });
  });

  it("keeps the parse error as its cause", () => {
    const cause = new SyntaxError("Unexpected token");
    expect(WebhookPayloadInvalidError.create({}, { cause }).cause).toBe(cause);
  });
});
