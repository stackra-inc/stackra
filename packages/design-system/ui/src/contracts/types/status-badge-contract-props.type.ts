/**
 * Stackra file contract:
 * Purpose: the props every runtime's `StatusBadge` takes: the state of a record as text, with a dot in the state's
 *          tone before it, or the tone's icon in its place (`indicator: "icon"`, STA-3748), so the state never rests on
 *          colour alone. The text carries the meaning; the dot or icon only repeats it. The tone is the feedback
 *          family's: `ai` and `loading` too.
 * Boundary: types only.
 * Runtime: isomorphic
 * Governing contract: ADR 0302 (decision 3); ADR 0165 (UI contract); ADR 0304; WCAG 2.2 SC 1.4.1 (use of colour);
 *          STA-3748.
 */
import type { ReactNode } from "react";

import type { FeedbackTone } from "#contracts/enums/feedback-tone.enum";
import type { Size } from "#contracts/enums/size.enum";

/** Props shared by the web and native `StatusBadge`. */
export interface StatusBadgeContractProps {
  /** The state's name in the app's language, for example "Active"; required because the dot alone means nothing. */
  readonly children: ReactNode;
  /**
   * The colour role of the dot: `success`, `warning`, `danger`, `accent`, `default` for a neutral state, or the
   * feedback family's `ai` (an agent's work) and `loading` (in progress).
   */
  readonly tone?: FeedbackTone | undefined;
  /** The padding and text size of the badge. Defaults to `md`. */
  readonly size?: Size | undefined;
  /** `dot` (the default) draws a dot in the tone's colour; `icon` draws the tone's icon in that colour instead. */
  readonly indicator?: "dot" | "icon" | undefined;
}
