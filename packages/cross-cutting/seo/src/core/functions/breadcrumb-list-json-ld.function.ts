/**
 * Stackra file contract:
 * Purpose: `breadcrumbListJsonLd`, the schema.org `BreadcrumbList` block of a page's trail (home, section, page):
 *          each step a `ListItem` with its 1-based position, its name and, when it has a page, its absolute URL.
 * Boundary: a pure function returning a `JsonLd` block for `resolveSeo`, which escapes it. A trail must have a step;
 *           a step without a URL is written without `item`, which search engines accept only for the last step, so
 *           callers give every other step a URL.
 * Runtime: isomorphic
 * Governing contract: ADR 0301 (decision 4); schema.org BreadcrumbList; STA-3788.
 */
import type { JsonLd } from "#core/types/json-ld.type";

/**
 * The breadcrumb block of `trail`.
 *
 * @example
 * breadcrumbListJsonLd([{ name: "Docs", url: "https://docs.acme.test/" }, { name: "Install" }]);
 * @throws RangeError when the trail is empty.
 */
export function breadcrumbListJsonLd(
  trail: readonly { readonly name: string; readonly url?: string | undefined }[],
): JsonLd {
  if (trail.length === 0) throw new RangeError("A breadcrumb trail has at least one step");
  return {
    "@type": "BreadcrumbList",
    itemListElement: trail.map((step, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: step.name,
      ...(step.url === undefined ? {} : { item: step.url }),
    })),
  };
}
