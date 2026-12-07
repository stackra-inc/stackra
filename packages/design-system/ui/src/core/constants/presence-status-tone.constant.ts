/**
 * Stackra file contract:
 * Purpose: `PRESENCE_STATUS_TONE`, the tone of each presence state's dot: active is success (green), idle is warning
 *          (amber) and away is the muted default.
 * Boundary: data only; both runtimes draw the dot in `STATUS_DOT_ROLE[tone]` and always say the state in words too,
 *           so it never rests on colour alone (WCAG 2.2 SC 1.4.1).
 * Runtime: isomorphic
 * Governing contract: ADR 0302 (decision 3); ADR 0304 (decision 4); STA-3422.
 */
import type { Tone } from "@stackra/contracts";

import type { PresenceStatus } from "#contracts/enums/presence-status.enum";

/** The dot tone of each presence state. */
export const PRESENCE_STATUS_TONE = Object.freeze({
  active: "success",
  idle: "warning",
  away: "default",
} as const satisfies Record<PresenceStatus, Tone>);
