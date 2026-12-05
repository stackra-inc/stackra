/**
 * Stackra file contract:
 * Purpose: tests of `isAppPath` and `isHttpsLink`: an app path keeps to the app's origin (never `//host`, `/\host`,
 *          a scheme, whitespace or a control character), and an `https:` link must parse with a host and no backslash.
 * Boundary: unit tier, pure.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0538 (amendment of 2026-12-05).
 */
import { describe, expect, it } from "@stackra/testing";

import { isAppPath } from "#contracts/functions/is-app-path.function";
import { isHttpsLink } from "#contracts/functions/is-https-link.function";

describe("isAppPath", () => {
  it.each(["/", "/orders/1042", "/orders?status=late#top"])("accepts %s", (value) => {
    expect(isAppPath(value)).toBe(true);
  });

  it.each([
    "//evil.example",
    "/\\evil.example",
    "/%2F/evil.example",
    "/%2f%2fevil.example",
    "/%5Cevil.example",
    "/%5c%5cevil.example",
    "/%0A/evil.example",
    "/%E0%A4%A",
    "\\\\evil.example",
    "/\t/evil.example",
    "javascript:alert(1)",
    "data:text/html,x",
    "https://example.com",
    "orders.index",
    "",
  ])("refuses %s", (value) => {
    expect(isAppPath(value)).toBe(false);
  });
});

describe("isHttpsLink", () => {
  it("accepts an https URL with a host", () => {
    expect(isHttpsLink("https://help.example.com/a?b=1")).toBe(true);
  });

  it.each([
    "http://example.com",
    "https:/example.com",
    "https://exa mple.com",
    "https://example.com\\@evil.example",
    "javascript:alert(1)",
    "//example.com",
  ])("refuses %s", (value) => {
    expect(isHttpsLink(value)).toBe(false);
  });
});
