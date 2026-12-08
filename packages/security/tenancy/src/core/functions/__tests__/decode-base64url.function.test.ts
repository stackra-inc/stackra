/**
 * Stackra file contract:
 * Purpose: unit tests of `decodeBase64url`: the reverse of `encodeBase64url` for every length modulo three, and nothing
 *          for padding, a character outside the alphabet or an impossible length.
 * Boundary: test only.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; RFC 4648 section 5.
 */
import { describe, expect, it } from "@stackra/testing";

import { decodeBase64url } from "#core/functions/decode-base64url.function";
import { encodeBase64url } from "#core/functions/encode-base64url.function";

describe(decodeBase64url, () => {
  it("reads unpadded base64url back into the same bytes", () => {
    expect(decodeBase64url("-_8")).toEqual(new Uint8Array([251, 255]));
    expect(decodeBase64url("")).toEqual(new Uint8Array());
    for (const length of [1, 2, 3, 32, 48]) {
      const bytes = crypto.getRandomValues(new Uint8Array(length));
      expect(decodeBase64url(encodeBase64url(bytes))).toEqual(bytes);
    }
  });

  it("answers nothing for padding, another alphabet or an impossible length", () => {
    expect(decodeBase64url("-_8=")).toBeUndefined();
    expect(decodeBase64url("+/8")).toBeUndefined();
    expect(decodeBase64url("A")).toBeUndefined();
    expect(decodeBase64url("AB CD")).toBeUndefined();
  });
});
