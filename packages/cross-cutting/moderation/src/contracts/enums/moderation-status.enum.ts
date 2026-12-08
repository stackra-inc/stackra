/**
 * Stackra file contract:
 * Purpose: `ModerationStatus`, where a reported item is in the staff queue: open (waiting), in review (a staff member
 *          claimed it), actioned (hidden or removed) or dismissed (nothing wrong).
 * Boundary: an `Enum.of` value plus the type of the same name. A new report on an actioned or dismissed item opens it
 *           again. Labels are `moderation::enums.moderation_status.<code>`.
 * Runtime: isomorphic
 * Governing contract: STA-3547 (the staff moderation queue).
 */
import { Enum } from "@stackra/contracts";

/**
 * The queue states.
 *
 * @example
 * const page = await moderation.queue({ status: ModerationStatus.Open });
 */
export const ModerationStatus = Enum.of({
  /** Reported and waiting for staff. */
  Open: "open",
  /** Claimed by a staff member who is working on it. */
  InReview: "in_review",
  /** Hidden or removed by a decision. */
  Actioned: "actioned",
  /** Looked at and left as it was. */
  Dismissed: "dismissed",
});

/** One of the codes above. */
export type ModerationStatus = Enum.Value<typeof ModerationStatus>;
