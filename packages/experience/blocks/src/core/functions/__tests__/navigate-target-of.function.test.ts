/**
 * Stackra file contract:
 * Purpose: tests of `navigateTargetOf`: an app path opens as it is; an `https:` URL opens only on the host's
 *          allow-list, with its host name to show; `javascript:`, `data:`, `//host`, `/\host`, a route key and an
 *          `https:` URL off the list open nothing.
 * Boundary: unit tier, pure.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0538 (amendment of 2026-12-05).
 */
import { describe, expect, it } from "@stackra/testing";

import { navigateTargetOf } from "#core/functions/navigate-target-of.function";

/** The host's allowed origin. */
const ALLOWED = ["https://help.example.com"];

describe("navigateTargetOf", () => {
  it("opens an app path as it is", () => {
    expect(navigateTargetOf("/orders/1042", ALLOWED)).toEqual({ href: "/orders/1042" });
  });

  it("opens an allowed https URL and names its host", () => {
    expect(navigateTargetOf("https://help.example.com/refunds", ALLOWED)).toEqual({
      href: "https://help.example.com/refunds",
      external: "help.example.com",
    });
  });

  it.each([
    "javascript:fetch('//x/'+document.cookie)",
    "data:text/html,<script>alert(1)</script>",
    "//evil.example/login",
    "/\\evil.example/login",
    "/%2F/evil.example/login",
    "/%5Cevil.example/login",
    "https://evil.example/login",
    "https://help.example.com.evil.example/",
    "orders.index",
  ])("opens nothing for %s", (target) => {
    expect(navigateTargetOf(target, ALLOWED)).toBeUndefined();
  });

  it("matches the list after normalising both origins (case, trailing slash, punycode)", () => {
    expect(
      navigateTargetOf("https://HELP.example.com/a", ["https://Help.Example.com/"])?.external,
    ).toBe("help.example.com");
    expect(
      navigateTargetOf("https://bücher.example/a", ["https://xn--bcher-kva.example"])?.external,
    ).toBe("xn--bcher-kva.example");
    expect(navigateTargetOf("https://help.example.com/a", ["help.example.com"])).toBeUndefined();
  });

  it("allows no external link without a list", () => {
    expect(navigateTargetOf("https://help.example.com/refunds")).toBeUndefined();
  });
});
