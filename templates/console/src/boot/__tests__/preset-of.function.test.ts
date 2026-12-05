/**
 * Stackra file contract:
 * Purpose: proves `presetOf` answers the console preset by default, the portal's own realm and minimal chrome, and
 *          refuses a preset the line does not offer, a prototype key included.
 * Boundary: the function alone.
 * Runtime: browser (vitest, jsdom)
 * Governing contract: ADR 0436 (decision 10); ADR 0022 (test placement).
 */
import { describe, expect, it } from "vitest";

import { presetOf } from "../preset-of.function";

describe("presetOf", () => {
  it("answers the console by default and the portal's realm and chrome", () => {
    expect(presetOf({})).toEqual({ realm: "tenant", chrome: "full" });
    expect(presetOf({ preset: "portal" })).toEqual({ realm: "portal", chrome: "minimal" });
  });

  it("refuses a preset the line does not offer", () => {
    expect(() => presetOf({ preset: "kiosk" })).toThrow(/no kiosk preset/);
    expect(() => presetOf({ preset: "constructor" })).toThrow(/no constructor preset/);
  });
});
