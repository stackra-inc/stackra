/**
 * Stackra file contract:
 * Purpose: `markStoreInviteSent(invite, { scopeId, at })`, records that the member sent the invite in the store's
 *          console. For the App Store it hands the turn to the platform (accept the invite, create the key); for Play
 *          it only moves the next step to the check.
 * Boundary: pure; returns a new record. The member's word is not proof: only `checkStoreInvite` turns an invite
 *           verified.
 * Runtime: isomorphic
 * Governing contract: ADR 0439 (decision 8); STA-3666.
 */
import { StoreAccountStatus } from "#core/enums/store-account-status.enum";
import { StoreInviteRefusedError } from "#core/errors/store-invite-refused.error";
import type { StoreInvite } from "#core/types/store-invite.type";

/**
 * The invite with the member's "sent" recorded.
 *
 * @param invite - the scope's invite.
 * @param context - the running call's scope and the time.
 * @throws StoreInviteRefusedError (`scope_mismatch`) for another scope's invite, (`revoked`) for a revoked one.
 * @example
 * const sent = markStoreInviteSent(invite, { scopeId: "scp_acme", at: new Date() });
 */
export function markStoreInviteSent(
  invite: StoreInvite,
  context: { readonly scopeId: string; readonly at: Date },
): StoreInvite {
  if (invite.scopeId !== context.scopeId)
    throw new StoreInviteRefusedError("scope_mismatch", invite.store);
  if (invite.status === StoreAccountStatus.Revoked)
    throw new StoreInviteRefusedError("revoked", invite.store);
  return { ...invite, sentAt: invite.sentAt ?? context.at.toISOString() };
}
