/**
 * Stackra file contract:
 * Purpose: `REQUIREMENT_STATUS_LOOK`, the tone and icon of each requirement state: not started is the neutral dashed
 *          circle, in progress the accent dotted circle, waiting on the store the warning hourglass and done the
 *          success check.
 * Boundary: data only; both runtimes' RequirementStatusChip draw the icon and the state's word with the tone, so the
 *           state is never told by colour alone (WCAG 2.2 SC 1.4.1). The icons are registered by `UI_ICONS` on both
 *           runtimes.
 * Runtime: isomorphic
 * Governing contract: ADR 0302 (decision 3); ADR 0303 (decision 10: registered icons); STA-3735.
 */
import type { Tone } from "@stackra/contracts";
import type { IconName } from "@stackra/icons/contracts";

import type { RequirementStatus } from "#contracts/enums/requirement-status.enum";

/** The tone and icon of each requirement state. */
export const REQUIREMENT_STATUS_LOOK = Object.freeze({
  not_started: { tone: "default", icon: "circle-dashed" },
  in_progress: { tone: "accent", icon: "circle-dot" },
  waiting_on_store: { tone: "warning", icon: "hourglass" },
  done: { tone: "success", icon: "circle-check" },
} as const satisfies Record<RequirementStatus, { readonly tone: Tone; readonly icon: IconName }>);
