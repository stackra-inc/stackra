/**
 * Stackra file contract:
 * Purpose: proves themeLookOf reads a theme's look: `filled` when `layout.look` is left out, `line` only for the
 *          exact value `"line"`, and `filled` for anything else a theme that skipped `defineTheme` might carry, so an
 *          unknown value can never switch the line rules on (STA-3194).
 * Boundary: in-memory themes only.
 * Runtime: node
 * Governing contract: ADR 0537 (decision 5, the line look); ADR 0022 (test placement).
 */
import type { Theme } from "#contracts/types/theme.type";
import { STACKRA_THEME } from "#core/constants/stackra-theme.constant";
import { themeLookOf } from "#core/functions/theme-look-of.function";

const withLook = (look: unknown): Theme =>
  ({ ...STACKRA_THEME, layout: { ...STACKRA_THEME.layout, look } }) as Theme;

// Traces to STA-3194 (ADR 0537, the look switch).
describe("themeLookOf", () => {
  it("is filled for a theme that leaves look out", () => {
    expect("look" in STACKRA_THEME.layout).toBe(false);
    expect(themeLookOf(STACKRA_THEME)).toBe("filled");
  });

  it.each([
    ["filled", "filled"],
    ["line", "line"],
  ] as const)("reads %s as %s", (look, expected) => {
    expect(themeLookOf(withLook(look))).toBe(expected);
  });

  it.each([["Line"], ["strata"], [""], [" line"], [1], [null], [true], [undefined]])(
    "falls back to filled for %j",
    (look) => {
      expect(themeLookOf(withLook(look))).toBe("filled");
    },
  );
});
