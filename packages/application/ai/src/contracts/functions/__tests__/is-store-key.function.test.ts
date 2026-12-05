/**
 * Stackra file contract:
 * Purpose: tests of `isStoreKey` (review M5 of STA-3331): a key is slash-separated segments of letters, digits, `_`,
 *          `-` and inner dots; a leading or trailing slash, an empty, `.` or `..` segment, a backslash or any other
 *          character is refused, so a path-joining driver can never be walked out of its folder.
 * Boundary: unit tier, pure.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0538 (amendment of 2026-12-05: `store:<key>` links); STA-3331.
 */
import { describe, expect, it } from "@stackra/testing";

import { isStoreKey } from "#contracts/functions/is-store-key.function";

describe("isStoreKey", () => {
  it.each(["att/2c1f0e7a-1b2c", "att/plan.v2.pdf", "a"])("accepts %s", (key) => {
    expect(isStoreKey(key)).toBe(true);
  });

  it.each([
    "",
    "/att/a",
    "att/",
    "att//a",
    "att/../x",
    "..",
    "att/./a",
    "att\\a",
    "att/a b",
    "att/.hidden",
  ])("refuses %s", (key) => {
    expect(isStoreKey(key)).toBe(false);
  });
});
