/**
 * Stackra file contract:
 * Purpose: unit tests of `designIcons`: with no input, the names, counts and platform-only names; with a name, where it
 *          draws, and the nearest names when it draws nowhere; every answer says the app registers the rest.
 * Boundary: test only; in-memory sources over the shared fixtures.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); STA-3660.
 */
import { describe, expect, it } from "@stackra/testing";

import { designIcons } from "#node/design/functions/design-icons.function";

import { DESIGN_FIXTURES } from "./design-sources.fixture";

/** The shared fixtures this file uses. */
const { fakeSources } = DESIGN_FIXTURES;

describe("designIcons", () => {
  it("lists the default names and the platform-only ones", () => {
    expect(designIcons({}, fakeSources())).toMatchObject({
      ok: true,
      source: { package: "@stackra/ui", version: "0.36.0" },
      counts: { web: 4, native: 4 },
      names: ["chart-bar", "check", "circle-check", "list", "smartphone"],
      webOnly: ["chart-bar"],
      nativeOnly: ["smartphone"],
    });
  });

  it("says where one name draws, and the nearest names when it draws nowhere", () => {
    expect(designIcons({ name: " Circle-Check " }, fakeSources())).toMatchObject({
      name: "circle-check",
      draws: { web: true, native: true },
    });
    expect(designIcons({ name: "chart-bar" }, fakeSources())["summary"]).toMatch(/web only/);
    const sigma = designIcons({ name: "chek" }, fakeSources());
    expect(sigma).toMatchObject({ ok: true, draws: { web: false, native: false } });
    expect(sigma["nearest"]).toContain("check");
    expect(sigma["note"]).toMatch(/registered by the app/);
  });
});
