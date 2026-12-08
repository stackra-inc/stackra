/**
 * Stackra file contract:
 * Purpose: `SUCCESS_OUTCOME_LOOK`, the icon and colour role of each outcome of a finished step: a check in success
 *          when nothing failed, a warning triangle when some records failed, a danger circle when nothing went through.
 * Boundary: data only; the icon always comes with a word (its spoken name) and the heading, so colour is never the
 *           only signal. Internal: `react/` and `native/` import it by path.
 * Runtime: isomorphic
 * Governing contract: STA-3747 (plan S4, owner approval 2026-12-08); WCAG 2.2 SC 1.4.1 (use of colour).
 */
import type { IconName } from "@stackra/icons/contracts";

import type { TextTone } from "#contracts/enums/text-tone.enum";
import type { SuccessOutcome } from "#core/types/success-outcome.type";

/** The icon and tone of each outcome. */
export const SUCCESS_OUTCOME_LOOK = Object.freeze({
  done: { icon: "circle-check", tone: "success" },
  partial: { icon: "triangle-alert", tone: "warning" },
  failed: { icon: "circle-alert", tone: "danger" },
} as const satisfies Record<SuccessOutcome, { icon: IconName; tone: TextTone }>);
