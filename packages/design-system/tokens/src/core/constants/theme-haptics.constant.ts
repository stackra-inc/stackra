/**
 * Stackra file contract:
 * Purpose: `THEME_HAPTICS`, the native touch feedback by kind, each an `expo-haptics` pattern. ADR 0537 keeps the
 *          haptics, so the stackra and Strata themes use this one value; it is not rendered on the web.
 * Boundary: data only; neither theme imports the other, so the 0.35 move of Strata's values into the default theme
 *           needs no loop (see the Strata theme's contract).
 * Runtime: isomorphic
 * Governing contract: ADR 0302 (Stackra Design System); ADR 0537 (the haptics stay).
 */
import type { Theme } from "#contracts/types/theme.type";

/** Feedback kind to its pattern. */
export const THEME_HAPTICS: Theme["haptics"] = {
  selection: "selection",
  light: "impact-light",
  impact: "impact-light",
  medium: "impact-medium",
  rigid: "impact-rigid",
  success: "notification-success",
  warning: "notification-warning",
  error: "notification-error",
};
