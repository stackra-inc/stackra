/**
 * Stackra file contract:
 * Purpose: unit tests of `breadcrumbListJsonLd`: 1-based positions, `item` only on steps with a URL, and the refusal
 *          of an empty trail.
 * Boundary: test only.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0269; ADR 0301 (decision 4); STA-3788.
 */
import { describe, expect, it } from "@stackra/testing";

import { breadcrumbListJsonLd } from "#core/functions/breadcrumb-list-json-ld.function";

describe("breadcrumbListJsonLd", () => {
  it("lists each step with its position, name and URL", () => {
    expect(
      breadcrumbListJsonLd([
        { name: "Acme Docs", url: "https://docs.acme.test/" },
        { name: "Install" },
      ]),
    ).toEqual({
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Acme Docs", item: "https://docs.acme.test/" },
        { "@type": "ListItem", position: 2, name: "Install" },
      ],
    });
  });

  it("refuses an empty trail", () => {
    expect(() => breadcrumbListJsonLd([])).toThrow(RangeError);
  });
});
