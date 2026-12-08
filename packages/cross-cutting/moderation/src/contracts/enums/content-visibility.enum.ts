/**
 * Stackra file contract:
 * Purpose: `ContentVisibility`, the visibility the moderation package asks the host to give an item: visible, hidden
 *          (pending or decided) or removed.
 * Boundary: an `Enum.of` value plus the type of the same name; `ModerationTargets#setVisibility` takes it. How a host
 *           hides or removes (a flag, a soft delete) is the host's.
 * Runtime: isomorphic
 * Governing contract: STA-3547.
 */
import { Enum } from "@stackra/contracts";

/**
 * The visibilities an item can have.
 *
 * @example
 * await targets.setVisibility(target, ContentVisibility.Hidden);
 */
export const ContentVisibility = Enum.of({
  /** Shown as usual. */
  Visible: "visible",
  /** Shown to its author and staff only. */
  Hidden: "hidden",
  /** Gone for everyone but staff. */
  Removed: "removed",
});

/** One of the codes above. */
export type ContentVisibility = Enum.Value<typeof ContentVisibility>;
