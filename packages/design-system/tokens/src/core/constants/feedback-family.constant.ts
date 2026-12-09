/**
 * Stackra file contract:
 * Purpose: `FEEDBACK_FAMILY`, the default feedback family every theme gets when it sets no `feedback` (STA-3748): for
 *          success, warning and danger the mark and text are HeroUI's soft foreground (what an Alert's icon and title
 *          paint today), the fill its soft tone (a soft Chip's) and the edge the status colour (a toast bar's). Neutral
 *          is the default tone's foreground on the default soft fill. AI has no colour of its own: the AI mark's colour
 *          (`assistant-name`, as `AiMark` draws it) and the assistant's glow as its edge on the neutral fill. Loading is neutral with a
 *          muted mark, the colour a spinner reads as work in progress.
 * Boundary: data only. Every value names a colour the theme already paints, so adding the family changes no colour
 *           of an existing status; the two new statuses (`ai`, `loading`) are drawn only by the components that take
 *           them. A product theme overrides a status by setting `feedback`.
 * Runtime: isomorphic
 * Governing contract: ADR 0302 (Stackra Design System); ADR 0507 (the assistant's mark); STA-3748 (the feedback family).
 */
import type { ThemeFeedback } from "#contracts/types/theme-feedback.type";

/** A status that takes HeroUI's soft steps of its own colour. */
const soft = (status: "success" | "warning" | "danger") =>
  Object.freeze({
    mark: `${status}-soft-foreground`,
    text: `${status}-soft-foreground`,
    fill: `${status}-soft`,
    edge: status,
  });

/** The family by default: aliases of what HeroUI and the AI mark paint. */
export const FEEDBACK_FAMILY: ThemeFeedback = Object.freeze({
  neutral: Object.freeze({
    mark: "foreground",
    text: "foreground",
    fill: "default-soft",
    edge: "border",
  }),
  success: soft("success"),
  warning: soft("warning"),
  danger: soft("danger"),
  ai: Object.freeze({
    mark: "assistant-name",
    text: "foreground",
    fill: "default-soft",
    edge: "assistant-glow-mid",
  }),
  loading: Object.freeze({
    mark: "muted",
    text: "foreground",
    fill: "default-soft",
    edge: "border",
  }),
});
