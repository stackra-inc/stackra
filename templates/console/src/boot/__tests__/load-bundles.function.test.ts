/**
 * Stackra file contract:
 * Purpose: proves `loadBundles` loads the bundles in order, collects the routes, navigation links and sign-in page
 *          each registers, hands every bundle the record and session, and skips (and reports) a bundle that fails to
 *          load, lacks a register function or throws while registering, dropping what it added first.
 * Boundary: the function alone, with a fake importer.
 * Runtime: browser (vitest, jsdom)
 * Governing contract: ADR 0436 (decision 4, amendment of 2026-12-04); ADR 0022 (test placement).
 */
import { describe, expect, it } from "vitest";

import type { ShellRegistry } from "#src/types/shell-registry.type";
import type { StartupRecord } from "#src/types/startup-record.type";

import { loadBundles } from "../load-bundles.function";

const RECORD: StartupRecord = {
  product: "acme",
  surface: "console",
  locales: { default: "en", enabled: ["en"] },
  api: "http://localhost:4000/",
  bundles: [],
};

const seen: string[] = [];

const MODULES: Record<string, { register?: unknown; default?: unknown }> = {
  "a.js": {
    default: (shell: ShellRegistry) => {
      seen.push(`${shell.record.api ?? ""} ${shell.session.token ?? ""}`);
      shell.route({ path: "orders" }, { path: "items" });
      shell.nav({ label: "Orders", path: "/orders" });
    },
  },
  "b.js": {},
  "c.js": {
    default: (shell: ShellRegistry) => {
      shell.route({ path: "half" });
      shell.nav({ label: "Half", path: "/half" });
      throw new Error("boom");
    },
  },
  "d.js": {
    register: async (shell: ShellRegistry) => {
      shell.route({ path: "reports" });
      shell.signIn("sign in here");
    },
  },
};

describe("loadBundles", () => {
  it("collects routes, links and the sign-in page in bundle order and skips a broken bundle", async () => {
    const { routes, nav, signIn, failed } = await loadBundles(
      ["a.js", "b.js", "c.js", "missing.js", "d.js"],
      async (url) => {
        const module = MODULES[url];
        if (module === undefined) throw new Error("404");
        return module;
      },
      { record: RECORD, session: { token: "t1" } },
    );
    expect(routes.map((route) => route.path)).toEqual(["orders", "items", "reports"]);
    expect(nav).toEqual([{ label: "Orders", path: "/orders" }]);
    expect(signIn).toBe("sign in here");
    expect(failed.map((entry) => entry.url)).toEqual(["b.js", "c.js", "missing.js"]);
    expect(seen).toEqual(["http://localhost:4000/ t1"]);
  });
});
