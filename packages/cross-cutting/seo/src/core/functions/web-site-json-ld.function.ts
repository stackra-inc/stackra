/**
 * Stackra file contract:
 * Purpose: `webSiteJsonLd`, the schema.org `WebSite` block of a site's home page: its name, URL, description and
 *          language, a stable `@id` other blocks point at (`isPartOf`), and, when the site can search, the
 *          `SearchAction` whose URL template takes `{search_term_string}`.
 * Boundary: a pure function returning a `JsonLd` block for `resolveSeo`, which escapes it. A search URL template
 *           without `{search_term_string}` is refused: the action would point at one fixed page.
 * Runtime: isomorphic
 * Governing contract: ADR 0301 (decision 4); schema.org WebSite and SearchAction; STA-3788.
 */
import type { JsonLd } from "#core/types/json-ld.type";

/** The placeholder a search URL template names the query by. */
const QUERY = "{search_term_string}";

/**
 * The `WebSite` block.
 *
 * @example
 * webSiteJsonLd({ name: "Acme Docs", url: "https://docs.acme.test/", searchUrl: "https://docs.acme.test/?q={search_term_string}" });
 * @throws TypeError when `searchUrl` does not hold `{search_term_string}`.
 */
export function webSiteJsonLd(site: {
  readonly name: string;
  readonly url: string;
  readonly description?: string | undefined;
  readonly inLanguage?: string | readonly string[] | undefined;
  readonly id?: string | undefined;
  readonly publisher?: JsonLd | undefined;
  readonly searchUrl?: string | undefined;
}): JsonLd {
  if (site.searchUrl !== undefined && !site.searchUrl.includes(QUERY))
    throw new TypeError(`A search URL template holds ${QUERY}`);
  return {
    "@type": "WebSite",
    ...(site.id === undefined ? {} : { "@id": site.id }),
    name: site.name,
    url: site.url,
    ...(site.description === undefined ? {} : { description: site.description }),
    ...(site.inLanguage === undefined ? {} : { inLanguage: site.inLanguage }),
    ...(site.publisher === undefined ? {} : { publisher: site.publisher }),
    ...(site.searchUrl === undefined
      ? {}
      : {
          potentialAction: {
            "@type": "SearchAction",
            target: { "@type": "EntryPoint", urlTemplate: site.searchUrl },
            "query-input": "required name=search_term_string",
          },
        }),
  };
}
