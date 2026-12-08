/**
 * Stackra file contract:
 * Purpose: `StoreAccountStatus`, where a scope's invite-first store account stands: not connected, invited (the
 *          member has the steps and the platform waits for the store to show access), verified (the last check saw
 *          every app the scope named) or revoked (the member removed the access, or disconnected it here).
 * Boundary: an `Enum.of` value plus the type of the same name. Codes only, no prose: the connection UI part in
 *           `@stackra/ui` (`StoreAccountConnection`) owns the words and uses the same four codes.
 * Runtime: isomorphic
 * Governing contract: ADR 0439 (decision 8); app-shells D14; ADR 0231 (snake_case codes); STA-3666 (owner's note of
 *                     8 Dec 2026: invite first, key upload second).
 */
import { Enum } from "@stackra/contracts";

/**
 * The states of a store-account invite, in the order a member meets them.
 *
 * @example
 * if (invite.status === StoreAccountStatus.Verified) build(); // only a verified account publishes
 */
export const StoreAccountStatus = Enum.of({
  /** No invite yet: the member has not started. */
  NotConnected: "not_connected",
  /** The member has the invite steps; the store does not yet show the access the scope asked for. */
  Invited: "invited",
  /** The last check saw every app the scope named, reachable by this scope only. */
  Verified: "verified",
  /** The access was removed in the store, or the member disconnected it here; a job may no longer use it. */
  Revoked: "revoked",
});

/** One of the codes above. */
export type StoreAccountStatus = Enum.Value<typeof StoreAccountStatus>;
