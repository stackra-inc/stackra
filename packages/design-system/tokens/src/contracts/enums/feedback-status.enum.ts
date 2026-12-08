/**
 * Stackra file contract:
 * Purpose: the statuses of the feedback family, the one look of toasts, alerts and notices (STA-3748): neutral
 *          (information), success, warning, danger, ai (work an agent did or proposes) and loading (work in progress).
 * Boundary: the status names only; each status's colours live in a theme's `feedback` (or the `FEEDBACK_FAMILY`
 *           defaults), its icon and word in @stackra/ui.
 * Runtime: isomorphic
 * Governing contract: ADR 0302 (Stackra Design System); STA-3748 (the feedback family as a theme default).
 */

/** The six feedback statuses, in the order a page shows them. */
// shortcut: a frozen tuple until @stackra/contracts ships Enum.of (ADR 0128), as ColorRole.
export const FeedbackStatus = Object.freeze([
  "neutral",
  "success",
  "warning",
  "danger",
  "ai",
  "loading",
] as const);

/** One feedback status. */
export type FeedbackStatus = (typeof FeedbackStatus)[number];
