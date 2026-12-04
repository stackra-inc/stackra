/**
 * Stackra file contract:
 * Purpose: `LAYOUT_FRAME`, the run of `layout` settings the stackra and Strata themes share, from the icon sizes to the
 *          state layers: icon sizes, the touch target, the page frame, the breakpoints, the border and field border
 *          widths, the corner shape, vibrancy, the pointer, the skeleton, animations, the focus ring and the state
 *          opacities. Each theme spreads it between its control heights and its own opacities, where they always stood.
 * Boundary: data only; neither theme imports the other, so the 0.35 move of Strata's values into the default theme
 *           needs no loop (see the Strata theme's contract). The skeleton stays the shimmer in Strata too: it is a gradient, which ADR 0537
 *           rule 6 admits none of, and it stays until the owner says (open question of STA-3196).
 * Runtime: isomorphic
 * Governing contract: ADR 0302 (Stackra Design System); ADR 0501 (tokens v2); ADR 0537 (decisions 4 and 5).
 */
import type { ThemeLayout } from "#contracts/types/theme-layout.type";
import { FIELD_BORDER_WIDTH } from "#core/constants/field-border-width.constant";

/** The shared middle of `layout`, in the order the themes list it. */
export const LAYOUT_FRAME: Pick<
  ThemeLayout,
  | "iconSize"
  | "touchTarget"
  | "page"
  | "breakpoints"
  | "borderWidth"
  | "fieldBorderWidth"
  | "cornerShape"
  | "vibrant"
  | "cursor"
  | "skeleton"
  | "animations"
  | "focusRing"
  | "state"
> = {
  iconSize: { sm: "1rem", md: "1.25rem", lg: "1.5rem" },
  touchTarget: "24px",
  page: { padding: "1.5rem", gutter: "1rem", contentMaxWidth: "80rem" },
  breakpoints: { sm: "40rem", md: "48rem", lg: "64rem", xl: "80rem", "2xl": "96rem" },
  borderWidth: "1px",
  fieldBorderWidth: FIELD_BORDER_WIDTH,
  cornerShape: "round",
  vibrant: false,
  cursor: "pointer",
  skeleton: "shimmer",
  animations: true,
  focusRing: { width: "2px", offset: "2px", style: "solid" },
  state: { hover: "0.08", press: "0.12", focus: "0.12", selected: "0.16", drag: "0.16" },
};
