/**
 * Stackra file contract:
 * Purpose: proves the `./landing` entry adds the example home page section and a header link to it, in the record's
 *          language.
 * Boundary: the register function alone, with a recording site.
 * Runtime: browser (vitest, jsdom)
 * Governing contract: ADR 0436 (decision 4); ADR 0022 (test placement).
 */
import { describe, expect, it } from "vitest";

import { {{CONSTANT}}_MESSAGES } from "#core/constants/{{NAME}}-messages.constant";

import register from "../landing";

describe("the landing entry", () => {
  it("adds the section and its link in the record's language", () => {
    const sections: { key: string; order?: number }[] = [];
    const links: { label: string; href: string }[] = [];
    register({
      record: { locales: { default: "ar" } },
      section: (...more) => void sections.push(...more),
      nav: (...more) => void links.push(...more),
    });
    expect(sections.map(({ key, order }) => ({ key, order }))).toEqual([
      { key: "{{NAME}}:intro", order: 100 },
    ]);
    expect(links).toEqual([{ label: {{CONSTANT}}_MESSAGES["ar"]?.title, href: "/#{{NAME}}" }]);
  });
});
