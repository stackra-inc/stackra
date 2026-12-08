/**
 * Stackra file contract:
 * Purpose: `FEEDBACK_VARIABLE_SUFFIXES`, how each colour of a feedback status is named after `--feedback-<status>`: the
 *          mark is the bare name, then `-text`, `-fill` and `-edge`.
 * Boundary: names only; `surfaceVariables` writes them.
 * Runtime: isomorphic
 * Governing contract: ADR 0302 (Stackra Design System); ADR 0231 (CSS property form); STA-3748.
 */
import type { ThemeFeedbackColours } from "#contracts/types/theme-feedback-colours.type";

/** Each part's suffix after `feedback-<status>`. */
export const FEEDBACK_VARIABLE_SUFFIXES: Readonly<Record<keyof ThemeFeedbackColours, string>> =
  Object.freeze({ mark: "", text: "-text", fill: "-fill", edge: "-edge" });
