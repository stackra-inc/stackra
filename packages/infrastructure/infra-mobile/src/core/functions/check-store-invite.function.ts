/**
 * Stackra file contract:
 * Purpose: `checkStoreInvite(invite, { scopeId, probe, claims, at })`, the invite flows' `check()`: asks the store
 *          whether the invited account can release every app the scope named, claims each app it can for this scope,
 *          and moves the invite. Every app releasable and claimed by this scope: `verified`. An invite that was
 *          verified before and now reaches none: `revoked` (the member removed the access). An App Store key the store
 *          refuses on two checks in a row: `revoked` (one refusal only marks it, so a passing fault does not end the
 *          setup). Otherwise it stays `invited`, listing the apps still missing and those another scope holds.
 * Boundary: the probe is the only store call and is the caller's (this package calls no store); it signs with this
 *           scope's own publishing key. Each releasable app is claimed at once through the atomic `claims` port, so
 *           two scopes never both verify one app, concurrent checks included. A revoked record keeps its key reference
 *           so the caller can delete the sealed key. A refused Play key is the platform's own key failing: the invite
 *           is left as it was and the error raised.
 * Runtime: isomorphic
 * Governing contract: ADR 0439 (decision 8); ADR 0308 (a connection's check before use); tenancy rule; STA-3666.
 */
import { MobileStore } from "@stackra/integrations/contracts";

import { StoreAccountStatus } from "#core/enums/store-account-status.enum";
import { StoreInviteRefusedError } from "#core/errors/store-invite-refused.error";
import { ownStoreInvite } from "#core/functions/own-store-invite.function";
import type { StoreAccessProbe } from "#core/types/store-access-probe.type";
import type { StoreAppClaims } from "#core/types/store-app-claims.type";
import type { StoreInvite } from "#core/types/store-invite.type";

/**
 * The invite after a check.
 *
 * @param invite - the scope's invite.
 * @param context - the running call's scope, the store probe for this invite's account, the platform's app claims
 *                  and the time.
 * @throws StoreInviteRefusedError (`scope_mismatch`) for another scope's invite; (`publisher_key_refused`) when the
 *         store refuses the platform's Play publishing key.
 * @example
 * const checked = await checkStoreInvite(invite, { scopeId: "scp_acme", probe, claims, at: new Date() });
 * if (checked.status === "revoked") await cleanUp(checked); // delete the sealed key and release the scope's claims
 */
export async function checkStoreInvite(
  invite: StoreInvite,
  context: {
    readonly scopeId: string;
    readonly probe: StoreAccessProbe;
    readonly claims: StoreAppClaims;
    readonly at: Date;
  },
): Promise<StoreInvite> {
  ownStoreInvite(invite, context.scopeId);
  if (invite.status === StoreAccountStatus.Revoked) return invite;
  // An App Store invite has nothing to check until the platform has created the scope's key; the record is unchanged,
  // so the next step stays the platform's.
  if (invite.store === MobileStore.AppStore && invite.key === undefined) return invite;
  const checkedAt = context.at.toISOString();

  const verified: string[] = [];
  const missing: string[] = [];
  const claimed: string[] = [];
  for (const app of invite.apps) {
    const access = await context.probe.canRelease(app);
    if (access === "refused") {
      if (invite.store === MobileStore.GooglePlay)
        throw new StoreInviteRefusedError("publisher_key_refused", invite.store);
      return invite.keyRefusedAt === undefined
        ? { ...invite, status: StoreAccountStatus.Invited, checkedAt, keyRefusedAt: checkedAt }
        : revoked(invite, checkedAt);
    }
    if (access === "missing") missing.push(app);
    else if (await context.claims.claim(invite.store, app, invite.scopeId)) verified.push(app);
    else claimed.push(app);
  }

  const { keyRefusedAt: _refused, ...rest } = invite;
  if (verified.length === invite.apps.length)
    return {
      ...rest,
      status: StoreAccountStatus.Verified,
      verifiedApps: Object.freeze(verified),
      missingApps: Object.freeze([]),
      claimedApps: Object.freeze([]),
      checkedAt,
      verifiedAt: invite.verifiedAt ?? checkedAt,
    };
  if (invite.verifiedAt !== undefined && verified.length === 0) return revoked(rest, checkedAt);
  return {
    ...rest,
    status: StoreAccountStatus.Invited,
    verifiedApps: Object.freeze(verified),
    missingApps: Object.freeze(missing),
    claimedApps: Object.freeze(claimed),
    checkedAt,
  };
}

/** The invite turned revoked by a check: nothing verified; the key reference stays for the caller's clean-up. */
function revoked(invite: StoreInvite, at: string): StoreInvite {
  return {
    ...invite,
    status: StoreAccountStatus.Revoked,
    verifiedApps: Object.freeze([]),
    missingApps: Object.freeze([...invite.apps]),
    claimedApps: Object.freeze([]),
    checkedAt: at,
    revokedAt: at,
  };
}
