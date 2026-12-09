/**
 * Stackra file contract:
 * Purpose: unit tests of `tusOffsetOf`: a whole-number `Upload-Offset` is read exactly, and a missing or malformed one
 *          (a sign, a fraction, a space inside, more than 15 digits) is `null`, never 0. Whitespace around a value is
 *          not part of it in HTTP: `Headers` drops it, so " 7" reads as 7.
 * Boundary: test only; builds `Response` objects in memory, no request is sent.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0269; ADR 0222 (decision 2: tus uploads).
 */
import { describe, expect, it } from "@stackra/testing";

import { tusOffsetOf } from "#core/functions/tus-offset-of.function";

/** A tus answer carrying `offset` as its `Upload-Offset`, or no such header for `null`. */
const answer = (offset: string | null): Response =>
  new Response(null, {
    status: 204,
    headers: offset === null ? {} : { "upload-offset": offset },
  });

describe("tusOffsetOf", () => {
  it("reads a whole-number offset exactly, 0 and the largest 15-digit value included", () => {
    expect(tusOffsetOf(answer("0"))).toBe(0);
    expect(tusOffsetOf(answer("8388608"))).toBe(8_388_608);
    expect(tusOffsetOf(answer("999999999999999"))).toBe(999_999_999_999_999);
  });

  it("answers null for a missing or malformed offset, never 0", () => {
    for (const bad of [null, "", "-1", "+5", "1.5", "7 7", "1e3", "1234567890123456"])
      expect(tusOffsetOf(answer(bad))).toBeNull();
  });

  it("reads an offset with whitespace around it, which HTTP does not count as part of the value", () => {
    expect(tusOffsetOf(answer(" 7"))).toBe(7);
    expect(tusOffsetOf(answer("7\t"))).toBe(7);
  });
});
