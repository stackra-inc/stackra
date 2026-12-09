/**
 * Stackra file contract:
 * Purpose: unit tests of `organizationJsonLd`: the publisher block with its id, logo and profiles, and the optional
 *          fields left out when they are not given.
 * Boundary: test only.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0269; ADR 0301 (decision 4); STA-3788.
 */
import { describe, expect, it } from "@stackra/testing";

import { organizationJsonLd } from "#core/functions/organization-json-ld.function";

describe("organizationJsonLd", () => {
  it("writes the publisher with its id, logo and profiles", () => {
    expect(
      organizationJsonLd({
        name: "Figentra",
        url: "https://figentra.com",
        id: "https://figentra.com/#organization",
        logo: "https://docs.acme.test/icon-512.png",
        sameAs: ["https://github.com/stackra-inc"],
      }),
    ).toEqual({
      "@type": "Organization",
      "@id": "https://figentra.com/#organization",
      name: "Figentra",
      url: "https://figentra.com",
      logo: "https://docs.acme.test/icon-512.png",
      sameAs: ["https://github.com/stackra-inc"],
    });
  });

  it("leaves out the fields it is not given", () => {
    expect(
      organizationJsonLd({ name: "Figentra", url: "https://figentra.com", sameAs: [] }),
    ).toEqual({
      "@type": "Organization",
      name: "Figentra",
      url: "https://figentra.com",
    });
  });
});
