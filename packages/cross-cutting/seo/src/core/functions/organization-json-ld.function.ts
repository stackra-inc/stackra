/**
 * Stackra file contract:
 * Purpose: `organizationJsonLd`, the schema.org `Organization` block of whoever publishes a site (Figentra for the
 *          Stackra sites): its name, URL, logo, profiles (`sameAs`) and a stable `@id` that articles and the
 *          `WebSite` block name as their publisher.
 * Boundary: a pure function returning a `JsonLd` block for `resolveSeo`, which escapes it. Fields left out are not
 *           written.
 * Runtime: isomorphic
 * Governing contract: ADR 0301 (decision 4); schema.org Organization; STA-3788.
 */
import type { JsonLd } from "#core/types/json-ld.type";

/**
 * The `Organization` block.
 *
 * @example
 * organizationJsonLd({ name: "Figentra", url: "https://figentra.com", id: "https://figentra.com/#organization" });
 */
export function organizationJsonLd(organization: {
  readonly name: string;
  readonly url: string;
  readonly id?: string | undefined;
  readonly logo?: string | undefined;
  readonly sameAs?: readonly string[] | undefined;
}): JsonLd {
  return {
    "@type": "Organization",
    ...(organization.id === undefined ? {} : { "@id": organization.id }),
    name: organization.name,
    url: organization.url,
    ...(organization.logo === undefined ? {} : { logo: organization.logo }),
    ...(organization.sameAs === undefined || organization.sameAs.length === 0
      ? {}
      : { sameAs: organization.sameAs }),
  };
}
