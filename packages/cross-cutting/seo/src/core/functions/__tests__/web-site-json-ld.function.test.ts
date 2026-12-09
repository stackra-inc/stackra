/**
 * Stackra file contract:
 * Purpose: unit tests of `webSiteJsonLd`: the site block with its id, language and publisher, the `SearchAction`
 *          with its URL template, no action without a search URL, and the refusal of a template with no query.
 * Boundary: test only.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0269; ADR 0301 (decision 4); STA-3788.
 */
import { describe, expect, it } from "@stackra/testing";

import { webSiteJsonLd } from "#core/functions/web-site-json-ld.function";

describe("webSiteJsonLd", () => {
  it("writes the site with its search action", () => {
    expect(
      webSiteJsonLd({
        name: "Acme Docs",
        url: "https://docs.acme.test/",
        id: "https://docs.acme.test/#website",
        description: "How Acme works.",
        inLanguage: ["en", "ar"],
        publisher: { "@id": "https://acme.test/#organization" },
        searchUrl: "https://docs.acme.test/?q={search_term_string}",
      }),
    ).toEqual({
      "@type": "WebSite",
      "@id": "https://docs.acme.test/#website",
      name: "Acme Docs",
      url: "https://docs.acme.test/",
      description: "How Acme works.",
      inLanguage: ["en", "ar"],
      publisher: { "@id": "https://acme.test/#organization" },
      potentialAction: {
        "@type": "SearchAction",
        target: {
          "@type": "EntryPoint",
          urlTemplate: "https://docs.acme.test/?q={search_term_string}",
        },
        "query-input": "required name=search_term_string",
      },
    });
  });

  it("writes no action without a search URL", () => {
    expect(webSiteJsonLd({ name: "Acme", url: "https://acme.test/" })).toEqual({
      "@type": "WebSite",
      name: "Acme",
      url: "https://acme.test/",
    });
  });

  it("refuses a search URL with no query placeholder", () => {
    expect(() =>
      webSiteJsonLd({
        name: "Acme",
        url: "https://acme.test/",
        searchUrl: "https://acme.test/search",
      }),
    ).toThrow(TypeError);
  });
});
