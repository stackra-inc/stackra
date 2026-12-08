/**
 * Stackra file contract:
 * Purpose: `SURFACE_LADDER_VARIABLES`, the CSS custom property each rung of the surface ladder is written as (without
 *          `--`): `ground`, `surface-edge`, `surface-hairline` and `surface-row-hover`, `-selected`, `-pressed`.
 * Boundary: names only; `surfaceVariables` writes them, and Tailwind and Uniwind register each as `--color-<name>`.
 * Runtime: isomorphic
 * Governing contract: ADR 0302 (Stackra Design System); ADR 0231 (CSS property form); STA-3748.
 */
import type { ThemeSurfaces } from "#contracts/types/theme-surfaces.type";

/** Each rung's property name. */
export const SURFACE_LADDER_VARIABLES: Readonly<Record<keyof ThemeSurfaces, string>> =
  Object.freeze({
    ground: "ground",
    edge: "surface-edge",
    hairline: "surface-hairline",
    rowHover: "surface-row-hover",
    rowSelected: "surface-row-selected",
    rowPressed: "surface-row-pressed",
  });
