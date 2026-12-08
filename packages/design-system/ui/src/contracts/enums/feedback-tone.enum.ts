/**
 * Stackra file contract:
 * Purpose: `FeedbackTone`, the tones a message or a status can carry (STA-3748): the five `Tone` values of
 *          `@stackra/contracts` plus `ai` (work an agent did or proposes) and `loading` (work in progress), the feedback
 *          family's six statuses with `default` and `accent` both reading as information. Alert, Toast, Chip, Badge
 *          and StatusBadge take them.
 * Boundary: the names only. `ai` and `loading` have no colour of their own: a component paints them neutral, with the
 *           theme's `--feedback-ai` and `--feedback-loading` marks, an icon and a word (`FEEDBACK_BY_TONE`,
 *           `FEEDBACK_KEYS`). The shared `Tone` is not widened, so its other consumers and HeroUI's own `status` and
 *           `color` props keep their five values (`heroToneOf` maps the two new ones to `default`).
 * Runtime: isomorphic
 * Governing contract: ADR 0302 (decision 3); ADR 0312; STA-3748 (the feedback family).
 */

/** The feedback tones, the five shared ones first. */
// shortcut: a frozen tuple until @stackra/contracts ships Enum.of for a widened set (ADR 0128).
export const FeedbackTone = Object.freeze([
  "default",
  "accent",
  "success",
  "warning",
  "danger",
  "ai",
  "loading",
] as const);

/** One feedback tone. */
export type FeedbackTone = (typeof FeedbackTone)[number];
