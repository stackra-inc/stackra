/**
 * Stackra file contract:
 * Purpose: `SHARED_THEME_BLOCKS`, every block the stackra and Strata themes hold at one value, under one name, so each
 *          theme reads them through one import: the palette head, the champagne core and the palette tail, the status
 *          colours, the fonts, the display style, the type scale, the layout frame, sizes, z-index and level regions,
 *          the spacing, the radius, the motion cues, the haptics, the materials and the icon stroke. Each block's own
 *          file carries its reasons.
 * Boundary: data only; neither theme imports the other, so the 0.35 move of Strata's values into the default theme
 *           needs no loop (see the Strata theme's contract).
 * Runtime: isomorphic
 * Governing contract: ADR 0302 (Stackra Design System); ADR 0537 (decision 10: Strata is opt-in in 0.34, the default
 *                     in 0.35).
 */
import { BASE_MATERIALS } from "#core/constants/base-materials.constant";
import { BASE_RADIUS } from "#core/constants/base-radius.constant";
import { BASE_TYPE_SCALE } from "#core/constants/base-type-scale.constant";
import { BRAND_PALETTE_COLOURS } from "#core/constants/brand-palette-colours.constant";
import { CORE_PALETTE_COLOURS } from "#core/constants/core-palette-colours.constant";
import { DISPLAY_TEXT_STYLE } from "#core/constants/display-text-style.constant";
import { ICON_STROKE } from "#core/constants/icon-stroke.constant";
import { LAYOUT_FRAME } from "#core/constants/layout-frame.constant";
import { LAYOUT_LEVEL_REGIONS } from "#core/constants/layout-level-regions.constant";
import { LAYOUT_PANEL_SIZES } from "#core/constants/layout-panel-sizes.constant";
import { LAYOUT_Z_INDEX } from "#core/constants/layout-z-index.constant";
import { MOTION_CUES } from "#core/constants/motion-cues.constant";
import { PALETTE_ROLE_COLOURS } from "#core/constants/palette-role-colours.constant";
import { THEME_STATUS_COLOURS } from "#core/constants/theme-status-colours.constant";
import { THEME_FONT_FAMILY } from "#core/constants/theme-font-family.constant";
import { THEME_HAPTICS } from "#core/constants/theme-haptics.constant";
import { THEME_SPACING } from "#core/constants/theme-spacing.constant";

/** The shared blocks by short name, in the order a theme lists them. */
export const SHARED_THEME_BLOCKS = {
  statusColours: THEME_STATUS_COLOURS,
  brandPalette: BRAND_PALETTE_COLOURS,
  corePalette: CORE_PALETTE_COLOURS,
  paletteRoles: PALETTE_ROLE_COLOURS,
  fontFamily: THEME_FONT_FAMILY,
  displayText: DISPLAY_TEXT_STYLE,
  typeScale: BASE_TYPE_SCALE,
  layoutFrame: LAYOUT_FRAME,
  panelSizes: LAYOUT_PANEL_SIZES,
  zIndex: LAYOUT_Z_INDEX,
  levelRegions: LAYOUT_LEVEL_REGIONS,
  spacing: THEME_SPACING,
  radius: BASE_RADIUS,
  motionCues: MOTION_CUES,
  haptics: THEME_HAPTICS,
  materials: BASE_MATERIALS,
  iconStroke: ICON_STROKE,
} as const;
