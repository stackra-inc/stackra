/**
 * Stackra file contract:
 * Purpose: `PresenceMember`, one person in a PresenceBar: an id, the name its initials and accessible name come from,
 *          an optional image, the presence state and the colour slot their live cursor is drawn in.
 * Boundary: types only. It carries display data the caller has already looked up (a `PresencePeer` of
 *           `@stackra/collaboration` carries public ids only; the app resolves the name and image through its own
 *           authorised queries before it hands them here).
 * Runtime: isomorphic
 * Governing contract: ADR 0305 (rules 10 and 12: one declaration per file); ADR 0346 (decision 4); STA-3422.
 */
import type { PresenceStatus } from "#contracts/enums/presence-status.enum";

/** One collaborator in a PresenceBar. */
export interface PresenceMember {
  /** A stable id (the peer or principal id), used as the React key and handed back by `onMemberPress`. */
  readonly id: string;
  /** The person's name: the initials, the accessible name and the cursor's name tag. */
  readonly name: string;
  /** The image URL; the initials show when it is missing or fails. */
  readonly src?: string | undefined;
  /** The presence state. Defaults to `active`. */
  readonly status?: PresenceStatus | undefined;
  /**
   * The colour slot (1 to 5, the theme's categorical `chart-<n>` colours) of this person's ring and cursor. Without it
   * the slot is derived from `id`, so the same person keeps the same colour in the bar and on the cursor layer.
   */
  readonly colorSlot?: number | undefined;
}
