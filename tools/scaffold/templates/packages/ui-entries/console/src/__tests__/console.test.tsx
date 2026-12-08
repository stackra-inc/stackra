/**
 * Stackra file contract:
 * Purpose: proves the `./console` entry registers the example page under `/{{NAME}}` and its navigation link, in the
 *          record's language.
 * Boundary: the register function alone, with a recording shell.
 * Runtime: browser (vitest, jsdom)
 * Governing contract: ADR 0436 (decision 4); ADR 0022 (test placement).
 */
import type { RouteObject } from "react-router";
import { describe, expect, it } from "vitest";

import { {{CONSTANT}}_MESSAGES } from "#core/constants/{{NAME}}-messages.constant";

import register from "../console";

describe("the console entry", () => {
  it("adds the page and its link in the record's language", () => {
    const routes: RouteObject[] = [];
    const links: { label: string; path: string }[] = [];
    register({
      record: { locales: { default: "ar" } },
      route: (...more) => void routes.push(...more),
      nav: (...more) => void links.push(...more),
    });
    expect(routes.map((route) => route.path)).toEqual(["{{NAME}}"]);
    expect(links).toEqual([{ label: {{CONSTANT}}_MESSAGES["ar"]?.title, path: "/{{NAME}}" }]);
  });
});
