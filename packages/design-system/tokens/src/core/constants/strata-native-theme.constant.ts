/**
 * Stackra file contract:
 * Purpose: the theme `themes/strata/native.css` is rendered from (ADR 0537 decision 9, STA-3192 FR-011): Strata's
 *          colours, corners and motion on native, with the stackra theme's native type sizes, control heights and 44px
 *          touch target, because 13px text and 32px controls are too small on a phone. It is the stackra theme with
 *          Strata's colour roles, palette, shadows, radii, motion, springs and materials, and Strata's region tokens (the
 *          derived selection, sidebar and levels), so the native stylesheet and `nativeTokens` read one set of values.
 * Boundary: data only. It is a native form of `STRATA_THEME`, not a second look: an app on native renders
 *          `renderNativeCss(STRATA_NATIVE_THEME)` and an app on the web renders `renderWebCss(STRATA_THEME)`. The type
 *          scale, the spacing, the sizes, the control heights, the icon sizes, the opacities and the touch target stay the
 *          stackra theme's. When the 0.35 release gives `STACKRA_THEME` Strata's values (ADR 0537 decision 10), this
 *          theme is rebuilt on `STACKRA_CLASSIC_THEME`, which keeps today's native sizes.
 * Runtime: isomorphic
 * Governing contract: ADR 0537 (decisions 8 and 9); ADR 0165 (HeroUI Native and Uniwind on native); ADR 0501 (tokens v2).
 */
import { STACKRA_THEME } from "#core/constants/stackra-theme.constant";
import { STRATA_THEME } from "#core/constants/strata-theme.constant";
import { defineTheme } from "#core/functions/define-theme.function";

/** Strata's colours, corners and motion over the stackra theme's native type sizes, control heights and touch target. */
export const STRATA_NATIVE_THEME = defineTheme({
  ...STACKRA_THEME,
  name: STRATA_THEME.name,
  colors: STRATA_THEME.colors,
  palette: STRATA_THEME.palette,
  radius: STRATA_THEME.radius,
  shadows: STRATA_THEME.shadows,
  motion: STRATA_THEME.motion,
  animation: STRATA_THEME.animation,
  materials: STRATA_THEME.materials,
  layout: { ...STACKRA_THEME.layout, regions: STRATA_THEME.layout.regions },
});
