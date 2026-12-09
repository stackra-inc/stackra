/**
 * Stackra file contract:
 * Purpose: unit tests of `problemResponse`: the status is the problem's, the media type is
 *          `application/problem+json` (replacing one the caller named), extra headers pass through, and the body is
 *          the problem's JSON.
 * Boundary: test only.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0269 (tests import @stackra/testing); ADR 0232 (amendment of
 *                     2026-12-09); RFC 9457 (section 3).
 */
import { describe, expect, it } from "@stackra/testing";

import { TransportCode } from "#core/enums/transport-code.enum";
import { problemOf } from "#core/functions/problem-of.function";
import { problemResponse } from "#core/functions/problem-response.function";

describe("problemResponse", () => {
  it("answers the problem at its own status as application/problem+json", async () => {
    const problem = problemOf(TransportCode.MethodNotAllowed, { correlationId: "req_1" });
    const response = problemResponse(problem, {
      headers: { allow: "GET, HEAD", "content-type": "text/plain" },
    });
    expect(response.status).toBe(405);
    expect(response.headers.get("content-type")).toBe("application/problem+json");
    expect(response.headers.get("allow")).toBe("GET, HEAD");
    expect(await response.json()).toEqual(problem);
  });
});
