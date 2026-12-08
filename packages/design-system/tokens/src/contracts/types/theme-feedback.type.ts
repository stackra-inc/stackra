/**
 * Stackra file contract:
 * Purpose: `ThemeFeedback`, the feedback family of a theme (STA-3748): the colours of each feedback status, so toasts,
 *          alerts and notices share one look a product theme inherits.
 * Boundary: types only; the defaults are `FEEDBACK_FAMILY`, which alias what the components paint today.
 * Runtime: isomorphic
 * Governing contract: ADR 0302 (Stackra Design System); STA-3748 (the feedback family as a theme default).
 */
import type { FeedbackStatus } from "#contracts/enums/feedback-status.enum";
import type { ThemeFeedbackColours } from "#contracts/types/theme-feedback-colours.type";

/** Each feedback status's colours. */
export type ThemeFeedback = Readonly<Record<FeedbackStatus, ThemeFeedbackColours>>;
