/**
 * Stackra file contract:
 * Purpose: what Toast, Alert and AlertDialog draw and announce for each tone: the default icon, and the live-region
 *          role that decides how assertively assistive technology reads the message (`alert` interrupts, `status`
 *          waits). The feedback family's two new tones (STA-3748) take `sparkles`, the AI icon, and `hourglass`, work in
 *          progress; both are announced politely, never as an alert.
 * Boundary: data only; each runtime applies the role (web: the `role` attribute, native: `accessibilityLiveRegion`).
 *          Internal: not in the `.` barrel, `react/` and `native/` import it by path.
 * Runtime: isomorphic
 * Governing contract: ADR 0302 (decision 3); ADR 0312; WCAG 2.2 SC 4.1.3 (status messages); STA-3748.
 */
import type { FeedbackTone } from "#contracts/enums/feedback-tone.enum";
import type { Feedback } from "#core/types/feedback.type";

/** The icon and role of each tone; `default` and `accent` read as information, so they share one icon. */
export const FEEDBACK_BY_TONE = Object.freeze({
  default: { icon: "info", role: "status" },
  accent: { icon: "info", role: "status" },
  success: { icon: "circle-check", role: "status" },
  warning: { icon: "triangle-alert", role: "alert" },
  danger: { icon: "circle-alert", role: "alert" },
  ai: { icon: "sparkles", role: "status" },
  loading: { icon: "hourglass", role: "status" },
} as const satisfies Record<FeedbackTone, Feedback>);
