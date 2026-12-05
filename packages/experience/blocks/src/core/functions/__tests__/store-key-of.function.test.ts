/**
 * Stackra file contract:
 * Purpose: tests of `storeKeyOf` (STA-3331): a `store:<key>` file link gives its key into the product's storage; any
 *          other link, a `store:` link with a forbidden character, or an empty key gives none.
 * Boundary: unit tier, pure.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0538 (amendment of 2026-12-05: `store:<key>` file links).
 */
import { describe, expect, it } from "@stackra/testing";

import { storeKeyOf } from "#core/functions/store-key-of.function";

describe("storeKeyOf", () => {
  it("gives the key of a store link", () => {
    expect(storeKeyOf("store:att/2c1f.pdf")).toBe("att/2c1f.pdf");
  });

  it.each([
    "https://example.com/a.pdf",
    "/files/a.pdf",
    "store:",
    "store:a b",
    "store:../x?y",
    "STORE:a",
  ])("gives no key for %s", (url) => {
    expect(storeKeyOf(url)).toBeUndefined();
  });
});
