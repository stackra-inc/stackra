/**
 * Stackra file contract:
 * Purpose: unit tests of `modelRefusalOf`: a provider's call error with no status, 408, 409, 429 or a 5xx status is
 *          `provider_unavailable`, another 4xx is `provider_refused`, the last error of a `RetryError` maps the same,
 *          and an error that is not a provider's call error maps to nothing.
 * Boundary: test only.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0100 (decision 9); STA-3962.
 */
import { describe, expect, it } from "@stackra/testing";
import { APICallError, RetryError } from "ai";

import { ModelRefusal } from "#contracts/enums/model-refusal.enum";
import { modelRefusalOf } from "#core/functions/model-refusal-of.function";

/** A provider's failed call, with `statusCode` when given. */
const callError = (statusCode?: number) =>
  new APICallError({
    message: "failed",
    url: "https://provider.test/v1/generate",
    requestBodyValues: {},
    ...(statusCode === undefined ? {} : { statusCode }),
  });

describe("modelRefusalOf", () => {
  it.each([undefined, 408, 409, 429, 500, 502, 503, 529])(
    "maps status %s to provider_unavailable",
    (status) => {
      expect(modelRefusalOf(callError(status))).toBe(ModelRefusal.ProviderUnavailable);
    },
  );

  it.each([400, 401, 402, 403, 404, 422])("maps status %s to provider_refused", (status) => {
    expect(modelRefusalOf(callError(status))).toBe(ModelRefusal.ProviderRefused);
  });

  it("maps the last error of a spent retry", () => {
    const retried = new RetryError({
      message: "Failed after 3 attempts",
      reason: "maxRetriesExceeded",
      errors: [callError(400), callError(503)],
    });
    expect(modelRefusalOf(retried)).toBe(ModelRefusal.ProviderUnavailable);
  });

  it("maps nothing that is not a provider's call error", () => {
    expect(modelRefusalOf(new Error("boom"))).toBeUndefined();
    expect(modelRefusalOf(new DOMException("aborted", "AbortError"))).toBeUndefined();
    expect(modelRefusalOf("error")).toBeUndefined();
  });
});
