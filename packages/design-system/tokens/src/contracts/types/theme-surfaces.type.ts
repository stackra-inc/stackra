/**
 * Stackra file contract:
 * Purpose: `ThemeSurfaces`, the surface ladder of a theme (STA-3748): one page ground, the surfaces that sit on it
 *          (the `surface` role), their one fine edge, the hairline between rows inside them, and the tints of a hovered,
 *          chosen and pressed row. Rendered as `--ground`, `--surface-edge`, `--surface-hairline`,
 *          `--surface-row-hover`, `--surface-row-selected` and `--surface-row-pressed`, light and dark, web and native.
 * Boundary: types only; the defaults are `SURFACE_LADDER`, which alias the roles a theme already paints, so a theme
 *           that sets nothing renders as before.
 * Runtime: isomorphic
 * Governing contract: ADR 0302 (Stackra Design System); STA-3748 (the surface ladder as a theme default).
 */
import type { ThemeColourRef } from "#contracts/types/theme-colour-ref.type";

/** What a screen's parts sit on, in order, and the edges and row tints between them. */
export interface ThemeSurfaces {
  /** The page ground: one per page, and nothing data-like sits straight on it. */
  readonly ground: ThemeColourRef;
  /** The one fine edge of a surface (a card, a table, a panel); decorative, so no contrast minimum. */
  readonly edge: ThemeColourRef;
  /** The hairline between rows and sections inside a surface; decorative. */
  readonly hairline: ThemeColourRef;
  /** A hovered row: a tint of the surface, never a third grey. */
  readonly rowHover: ThemeColourRef;
  /** A chosen (selected) row: text and muted text keep 4.5:1 on it. */
  readonly rowSelected: ThemeColourRef;
  /** A pressed row. */
  readonly rowPressed: ThemeColourRef;
}
