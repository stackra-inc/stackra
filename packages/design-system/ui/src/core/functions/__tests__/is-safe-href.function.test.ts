/**
 * Stackra file contract:
 * Purpose: tests of `isSafeHref` and `uniqueKeys`: an `https:` URL and an app path are safe, while `javascript:`,
 *          `data:`, `//host`, `/\host` and whitespace are not; and repeated texts get distinct keys.
 * Boundary: unit tier, pure.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); the assistant kit review (L11, L12).
 */
import { isSafeHref } from "#core/functions/is-safe-href.function";
import { uniqueKeys } from "#core/functions/unique-keys.function";

describe("isSafeHref", () => {
  it.each(["https://example.com/a", "/orders/1042"])("accepts %s", (href) => {
    expect(isSafeHref(href)).toBe(true);
  });

  it.each([
    "javascript:alert(1)",
    "data:text/html,x",
    "//evil.example",
    "/\\evil.example",
    "/%2F/evil.example",
    "/%5Cevil.example",
    "https://a b.com",
    "http://x.com",
  ])("refuses %s", (href) => {
    expect(isSafeHref(href)).toBe(false);
  });
});

describe("uniqueKeys", () => {
  it("gives repeated texts distinct keys", () => {
    expect(uniqueKeys(["a", "b", "a"])).toEqual(["a#0", "b#0", "a#1"]);
  });
});
