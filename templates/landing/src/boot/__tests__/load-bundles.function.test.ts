/**
 * Stackra file contract:
 * Purpose: proves `loadBundles` loads the bundles in order, collects the page documents (by normalised path, a later
 *          bundle's replacing an earlier one's), home sections, header links and routes each registers, hands every
 *          bundle the record, and skips (and reports) a bundle that fails to load, lacks a register function or
 *          throws while registering, dropping what it added first.
 * Boundary: the function alone, with a fake importer.
 * Runtime: browser (vitest, jsdom)
 * Governing contract: ADR 0436 (decision 4, amendment of 2026-12-08); ADR 0022 (test placement).
 */
import { describe, expect, it } from "vitest";

import type { LandingRegistry } from "#src/types/landing-registry.type";
import type { StartupRecord } from "#src/types/startup-record.type";

import { loadBundles } from "../load-bundles.function";

const RECORD: StartupRecord = {
  product: "acme",
  surface: "landing",
  locales: { default: "ar", enabled: ["ar", "en"] },
  bundles: [],
};

const seen: string[] = [];

const MODULES: Record<string, { register?: unknown; default?: unknown }> = {
  "a.js": {
    default: (site: LandingRegistry) => {
      seen.push(`${site.record.product} ${site.record.locales.default}`);
      site.page("/", { type: "statement", props: { text: "first" } });
      site.page("About/", { type: "statement", props: { text: "about" } });
      site.section({ key: "acme:pricing", order: 2, element: "pricing" });
      site.nav({ label: "Pricing", href: "/pricing" });
    },
  },
  "b.js": {},
  "c.js": {
    default: (site: LandingRegistry) => {
      site.page("/half", { type: "statement" });
      site.section({ key: "acme:half", element: "half" });
      throw new Error("boom");
    },
  },
  "d.js": {
    register: async (site: LandingRegistry) => {
      site.page("/", { type: "statement", props: { text: "second" } });
      site.route({ path: "contact" });
    },
  },
};

describe("loadBundles", () => {
  it("collects pages, sections, links and routes in bundle order and skips a broken bundle", async () => {
    const { pages, sections, nav, routes, failed } = await loadBundles(
      ["a.js", "b.js", "c.js", "missing.js", "d.js"],
      async (url) => {
        const module = MODULES[url];
        if (module === undefined) throw new Error("404");
        return module;
      },
      RECORD,
    );
    expect(pages).toEqual({
      "/": { type: "statement", props: { text: "second" } },
      "/about": { type: "statement", props: { text: "about" } },
    });
    expect(sections.map((section) => section.key)).toEqual(["acme:pricing"]);
    expect(nav).toEqual([{ label: "Pricing", href: "/pricing" }]);
    expect(routes.map((route) => route.path)).toEqual(["contact"]);
    expect(failed.map((entry) => entry.url)).toEqual(["b.js", "c.js", "missing.js"]);
    expect(seen).toEqual(["acme ar"]);
  });
});
