/**
 * Stackra file contract:
 * Purpose: `ModerationDecision`, what staff decide on a reported item: dismiss the reports, hide the item (reversible,
 *          the author still sees it), remove it, or restore an item that was hidden or removed.
 * Boundary: an `Enum.of` value plus the type of the same name. The decision is applied to the item through the
 *           host's `ModerationTargets` port; this package never deletes content itself. Labels are
 *           `moderation::enums.moderation_decision.<code>`.
 * Runtime: isomorphic
 * Governing contract: STA-3547.
 */
import { Enum } from "@stackra/contracts";

/**
 * The decisions staff can make.
 *
 * @example
 * await moderation.decide(target, { decision: ModerationDecision.Hide, staffId, note }, now);
 */
export const ModerationDecision = Enum.of({
  /** The reports are unfounded; the item stays visible. */
  Dismiss: "dismiss",
  /** The item is hidden from everyone but its author and staff. */
  Hide: "hide",
  /** The item is removed. */
  Remove: "remove",
  /** A hidden or removed item is shown again. */
  Restore: "restore",
});

/** One of the codes above. */
export type ModerationDecision = Enum.Value<typeof ModerationDecision>;
