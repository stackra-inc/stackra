/**
 * Stackra file contract:
 * Purpose: unit tests of the `./console` entry's `register`: it adds the `/requirements` route and its link, labelled
 *          in the page's locale with an English fallback.
 * Boundary: test only; a recording shell.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; STA-3735.
 */
import { describe, expect, it } from "@stackra/testing";

import { register } from "#console/register.function";
import type { RequirementsShell } from "#console/types/requirements-shell.type";

/** A shell recording what `register` adds, in `locale`. */
function shellIn(locale: string | undefined) {
  const routes: { path: string }[] = [];
  const links: { label: string; path: string }[] = [];
  const shell: RequirementsShell = {
    record:
      locale === undefined ? {} : { api: "https://api.example/", locales: { default: locale } },
    session: { token: "tok" },
    route: (...more) => void routes.push(...more),
    nav: (...more) => void links.push(...more),
  };
  return { shell, routes, links };
}

describe("register", () => {
  it("adds the /requirements route and its link in the page's locale", () => {
    const { shell, routes, links } = shellIn("ar-EG");
    register(shell);
    expect(routes.map((route) => route.path)).toEqual(["requirements"]);
    expect(links).toEqual([{ label: "مركز المتطلبات", path: "/requirements" }]);
  });

  it("falls back to English", () => {
    const { shell, links } = shellIn(undefined);
    register(shell);
    expect(links[0]?.label).toBe("Requirements Center");
  });
});
