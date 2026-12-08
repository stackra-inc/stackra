/**
 * Stackra file contract:
 * Purpose: `revokeStoreInvite(invite, { scopeId, at })`, the member's Disconnect: the invite turns `revoked` and
 *          forgets its verified apps, so no later job can publish under it (a job publishes only under a `verified`
 *          invite). Starting again is a new invite (`storeInviteOf`).
 * Boundary: pure; returns the new record, which still names its key reference for the clean-up. The caller deletes
 *           the sealed key (`key.vaultName`) from the scope's secret store, revokes the individual key in App Store
 *           Connect (Users and Access, Integrations) and clears the scope's app claims; the member removes the user
 *           or service account in the store's console, which only they can do.
 * Runtime: isomorphic
 * Governing contract: ADR 0439 (decision 8); STA-3666 (acceptance: revoking stops later jobs from using it).
 */
import { StoreAccountStatus } from "#core/enums/store-account-status.enum";
import { StoreInviteRefusedError } from "#core/errors/store-invite-refused.error";
import type { StoreInvite } from "#core/types/store-invite.type";

/**
 * The revoked invite.
 *
 * @param invite - the scope's invite.
 * @param context - the running call's scope and the time.
 * @throws StoreInviteRefusedError (`scope_mismatch`) for another scope's invite.
 * @example
 * const revoked = revokeStoreInvite(invite, { scopeId: "scp_acme", at: new Date() });
 * // revoked.status === "revoked"; delete revoked.key?.vaultName from the scope's secret store
 */
export function revokeStoreInvite(
  invite: StoreInvite,
  context: { readonly scopeId: string; readonly at: Date },
): StoreInvite {
  if (invite.scopeId !== context.scopeId)
    throw new StoreInviteRefusedError("scope_mismatch", invite.store);
  if (invite.status === StoreAccountStatus.Revoked) return invite;
  return {
    ...invite,
    status: StoreAccountStatus.Revoked,
    verifiedApps: Object.freeze([]),
    missingApps: Object.freeze([...invite.apps]),
    claimedApps: Object.freeze([]),
    revokedAt: context.at.toISOString(),
  };
}
