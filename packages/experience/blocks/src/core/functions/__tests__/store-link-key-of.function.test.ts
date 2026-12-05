/**
 * Stackra file contract:
 * Purpose: tests of `storeLinkKeyOf` (STA-3331): a `store:<key>` file link gives its key into the product's storage; any
 *          other link, a `store:` link with a forbidden character, or an empty key gives none.
 * Boundary: unit tier, pure.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0538 (amendment of 2026-12-05: `store:<key>` file links).
 */
import { describe, expect, it } from "@stackra/testing";

import { storeLinkKeyOf } from "#core/functions/store-link-key-of.function";

describe("storeLinkKeyOf", () => {
  it("gives the key of a store link", () => {
    expect(storeLinkKeyOf("store:att/2c1f.pdf")).toBe("att/2c1f.pdf");
  });

  it.each([
    "https://example.com/a.pdf",
    "/files/a.pdf",
    "store:",
    "store:a b",
    "store:../x?y",
    "store:att/../secret",
    "store:/etc/passwd",
    "store:att//a",
    "STORE:a",
  ])("gives no key for %s", (url) => {
    expect(storeLinkKeyOf(url)).toBeUndefined();
  });
});
