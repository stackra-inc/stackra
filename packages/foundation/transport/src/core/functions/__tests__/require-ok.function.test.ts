/**
 * Stackra file contract:
 * Purpose: unit tests of `requireOk`: a 2xx or 3xx answer passes through; a 5xx or 429 becomes `UpstreamFailedError`
 *          (`upstream_failed`, retryable) and any other 4xx `UpstreamRefusedError` (`upstream_refused`, not
 *          retryable), each with the host and status only.
 * Boundary: test only; plain `Response` objects, no network.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0269; ADR 0260 (amendment 2026-12-09, STA-3923); ADR 0140.
 */
import { ErrorKind, isRefusal } from "@stackra/errors";
import { describe, expect, it } from "@stackra/testing";

import { UpstreamFailedError } from "#core/errors/upstream-failed.error";
import { UpstreamRefusedError } from "#core/errors/upstream-refused.error";
import { requireOk } from "#core/functions/require-ok.function";

/** A response that claims to come from `https://upstream.test/v1/x?key=secret`. */
function answer(status: number): Response {
  const response = new Response(status === 204 || status === 304 ? null : "body", { status });
  Object.defineProperty(response, "url", { value: "https://upstream.test/v1/x?key=secret" });
  return response;
}

describe("requireOk", () => {
  it.each([200, 204, 302])("passes %i through", async (status) => {
    const response = answer(status);
    await expect(requireOk(response)).resolves.toBe(response);
  });

  it.each([500, 502, 503, 504, 429])("maps %i to UpstreamFailedError", async (status) => {
    const error: unknown = await requireOk(answer(status)).catch(
      (caughtError: unknown) => caughtError,
    );
    expect(isRefusal(error, UpstreamFailedError)).toBe(true);
    const refused = error as UpstreamFailedError;
    expect(refused.code).toBe("upstream_failed");
    expect(refused.kind).toBe(ErrorKind.Unavailable);
    expect(refused.retryable).toBe(true);
    expect(refused.toEnvelope().details).toEqual({ host: "upstream.test", status });
  });

  it.each([400, 401, 403, 404, 409, 422])("maps %i to UpstreamRefusedError", async (status) => {
    const error: unknown = await requireOk(answer(status)).catch(
      (caughtError: unknown) => caughtError,
    );
    expect(isRefusal(error, UpstreamRefusedError)).toBe(true);
    const refused = error as UpstreamRefusedError;
    expect(refused.code).toBe("upstream_refused");
    expect(refused.kind).toBe(ErrorKind.Internal);
    expect(refused.retryable).toBe(false);
    expect(JSON.stringify(refused.toEnvelope())).not.toContain("secret");
  });

  it("names no host when the response has no URL (a constructed response)", async () => {
    const error: unknown = await requireOk(new Response(null, { status: 500 })).catch(
      (caughtError: unknown) => caughtError,
    );
    expect((error as UpstreamFailedError).host).toBe("");
  });
});
