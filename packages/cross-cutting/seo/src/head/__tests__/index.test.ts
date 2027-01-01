/**
 * Stackra file contract:
 * Purpose: the consumer contract of the `./head` entry (STA-3788): exactly the page-head functions, the same ones the
 *          `.` entry exports, and none of the configuration (`SeoConfig`) a Worker bundle should not carry.
 * Boundary: test only; imports the stand-in barrels through their `#head` and `#core` aliases.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0294 (decision 15); STA-3788.
 */
import { describe, expect, it } from "@stackra/testing";

import * as core from "#core/index";
import * as head from "#head/index";

describe("@stackra/seo/head", () => {
  it("exports exactly the page-head functions, the same as the . entry", () => {
    expect(Object.keys(head).sort()).toEqual([
      "breadcrumbListJsonLd",
      "headTags",
      "ogLocale",
      "organizationJsonLd",
      "renderHeadTags",
      "resolveSeo",
      "serializeJsonLd",
      "webSiteJsonLd",
    ]);
    for (const [name, value] of Object.entries(head))
      expect(value).toBe((core as Record<string, unknown>)[name]);
    expect("SeoConfig" in head).toBe(false);
  });
});
