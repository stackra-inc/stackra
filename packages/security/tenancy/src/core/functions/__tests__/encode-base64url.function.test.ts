/**
 * Stackra file contract:
 * Purpose: unit tests of `encodeBase64url`: unpadded, URL-safe text equal to Node's own base64url, for every length
 *          modulo three.
 * Boundary: test only; Node's `Buffer` is the reference.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; RFC 4648 section 5.
 */
import { describe, expect, it } from "@stackra/testing";

import { encodeBase64url } from "#core/functions/encode-base64url.function";

describe(encodeBase64url, () => {
  it("writes unpadded base64url, as Node does", () => {
    expect(encodeBase64url(new Uint8Array([251, 255]))).toBe("-_8");
    expect(encodeBase64url(new Uint8Array())).toBe("");
    for (const length of [1, 2, 3, 31, 32, 33, 48]) {
      const bytes = crypto.getRandomValues(new Uint8Array(length));
      expect(encodeBase64url(bytes)).toBe(Buffer.from(bytes).toString("base64url"));
    }
  });
});
