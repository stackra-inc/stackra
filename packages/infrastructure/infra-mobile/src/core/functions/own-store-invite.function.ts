/**
 * Stackra file contract:
 * Purpose: `ownStoreInvite(invite, scopeId)`, the scope guard every invite change runs first: the invite, when the
 *          running scope owns it; else a `scope_mismatch` refusal.
 * Boundary: internal to the invite functions; not exported from the entry. Pure.
 * Runtime: isomorphic
 * Governing contract: ADR 0439 (decision 8); tenancy rule (a scope never acts on another scope's record); STA-3666.
 */
import { StoreInviteRefusedError } from "#core/errors/store-invite-refused.error";
import type { StoreInvite } from "#core/types/store-invite.type";

/**
 * The invite, owned by the running scope.
 *
 * @param invite - the invite a change is for.
 * @param scopeId - the running call's scope.
 * @throws StoreInviteRefusedError (`scope_mismatch`) when another scope owns the invite.
 * @example
 * const own = ownStoreInvite(invite, context.scopeId);
 */
export function ownStoreInvite(invite: StoreInvite, scopeId: string): StoreInvite {
  if (invite.scopeId !== scopeId) throw new StoreInviteRefusedError("scope_mismatch", invite.store);
  return invite;
}
