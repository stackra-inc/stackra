/**
 * Stackra file contract:
 * Purpose: the line-look block of the web stylesheet's `@layer components`: the rules that draw components with
 *          Strata's hairlines instead of HeroUI's fills (ADR 0537 decision 5). It is empty for every theme whose
 *          `layout.look` is not `"line"`, so a filled theme's stylesheet holds no line rule (STA-3194). Step 3 of the
 *          Strata port (STA-3194) builds the switch and no rule group: the controls arrive in STA-3197 and the structure
 *          in STA-3198, each as a group written here, in the order the stylesheet draws them.
 * Boundary: a pure function from a Theme to the rules of its components layer; each rule is written at the layer's one
 *          level of indent, like the rules `renderWebCss` writes beside it. It writes no custom property, validates
 *          nothing and reads no theme field but the look.
 * Runtime: isomorphic
 * Governing contract: ADR 0537 (decision 5, the line look); ADR 0302 (Stackra Design System); ADR 0501 (tokens v2).
 */
import type { Theme } from "#contracts/types/theme.type";
import { themeLookOf } from "#core/functions/theme-look-of.function";

/**
 * The rules of the line look, in the order the layer draws them. Empty in step 3: the control groups (STA-3197) and the
 * structure groups (STA-3198) are added here, each a function of the theme.
 */
const LINE_LOOK_RULES: readonly string[] = [];

/**
 * The line-look rules for `theme`, to append to its components layer.
 * @param theme - the theme being rendered
 * @returns the rules, one string each; an empty array for a filled theme
 */
export function renderLineLookCss(theme: Theme): readonly string[] {
  return themeLookOf(theme) === "line" ? LINE_LOOK_RULES : [];
}
