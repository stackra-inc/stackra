/**
 * Stackra file contract:
 * Purpose: the four palette roles of the main action (ADR 0537 decision 3): its fill, its hover and pressed steps and
 *          the label drawn on it. They are one set: a theme defines all four or none, because the label is checked
 *          against the fill of its own step, so a button never draws an action fill with a label from another pair.
 * Boundary: data only; `defineTheme` refuses a partial set and `renderWebCss` reads them for `.button--core`.
 * Runtime: isomorphic
 * Governing contract: ADR 0537 (decision 3, the action roles); ADR 0520 (the core roles); ADR 0302 (Stackra Design System).
 */

/** The action roles, in the order `.button--core` reads them: fill, hover, pressed, label. */
export const ACTION_ROLES = [
  "action",
  "action-hover",
  "action-pressed",
  "action-foreground",
] as const;
