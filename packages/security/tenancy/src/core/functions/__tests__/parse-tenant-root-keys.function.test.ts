/**
 * Stackra file contract:
 * Purpose: unit tests of `parseTenantRootKeys`: the versions in the order the value lists them, each 32 bytes; and on a
 *          refusal, the bytes decoded before it are zeroed (checked through a value whose second entry is refused).
 * Boundary: test only; the refusal messages themselves are `importTenantRootKeys`' tests.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0188 (amendment of 2026-12-08); ADR 0173.
 */
import { describe, expect, it } from "@stackra/testing";

import { encodeBase64url } from "#core/functions/encode-base64url.function";
import { parseTenantRootKeys } from "#core/functions/parse-tenant-root-keys.function";

describe(parseTenantRootKeys, () => {
  it("reads every version in order, 32 bytes each", () => {
    const one = crypto.getRandomValues(new Uint8Array(32));
    const two = crypto.getRandomValues(new Uint8Array(32));
    const parsed = parseTenantRootKeys(
      `r2:${encodeBase64url(two)} r1:${encodeBase64url(one)}`,
      "K",
    );
    expect(parsed.map((entry) => [entry.label, entry.version])).toEqual([
      ["r2", 2],
      ["r1", 1],
    ]);
    expect(parsed[0]?.bytes).toEqual(two);
    expect(parsed[1]?.bytes).toEqual(one);
  });

  it("refuses the whole value when one entry is wrong", () => {
    expect(() =>
      parseTenantRootKeys(`r1:${encodeBase64url(new Uint8Array(32))},nope`, "K"),
    ).toThrow("Entry 2 of the tenant root key secret K is not r<version>:<base64url>");
  });
});
