/**
 * Stackra file contract:
 * Purpose: `checkStoreInvite(invite, { scopeId, probe, claims, at })`, the invite flows' `check()`: asks the store
 *          whether the invited account can release every app the scope named, and moves the invite. Every app
 *          reachable and held by no other scope: `verified`. A previously verified invite that now reaches none:
 *          `revoked` (the member removed the access). An App Store key the store refuses: `revoked`. Otherwise it
 *          stays `invited`, listing the apps still missing and those another scope holds.
 * Boundary: the probe is the only store call and is the caller's (this package calls no store); the probe for an App
 *           Store invite signs with this scope's own key. Play shares one publishing service account across scopes,
 *           so an app another scope already verified (`claims`) is never verified here, which stops one scope from
 *           naming another's package. The caller saves the result and, on `verified`, records the scope's claims.
 *           A refused Play key is the platform's own key failing: the invite is left as it was and the error raised.
 * Runtime: isomorphic
 * Governing contract: ADR 0439 (decision 8); ADR 0308 (a connection's check before use); tenancy rule; STA-3666.
 */
import { MobileStore } from "@stackra/integrations/contracts";

import { StoreAccountStatus } from "#core/enums/store-account-status.enum";
import { StoreInviteRefusedError } from "#core/errors/store-invite-refused.error";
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
 * if (checked.status === "verified") await claims.record(checked); // the caller's index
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
  if (invite.scopeId !== context.scopeId)
    throw new StoreInviteRefusedError("scope_mismatch", invite.store);
  if (invite.status === StoreAccountStatus.Revoked) return invite;
  const checkedAt = context.at.toISOString();
  // An App Store invite has nothing to check until the platform has created the scope's key.
  if (invite.store === MobileStore.AppStore && invite.key === undefined)
    return { ...invite, checkedAt, missingApps: Object.freeze([...invite.apps]) };

  const verified: string[] = [];
  const missing: string[] = [];
  const claimed: string[] = [];
  for (const app of invite.apps) {
    const access = await context.probe.canRelease(app);
    if (access === "refused") {
      if (invite.store === MobileStore.GooglePlay)
        throw new StoreInviteRefusedError("publisher_key_refused", invite.store);
      return revoked(invite, checkedAt);
    }
    if (access === "missing") {
      missing.push(app);
      continue;
    }
    const holder = await context.claims.holderOf(invite.store, app);
    if (holder === null || holder === invite.scopeId) verified.push(app);
    else claimed.push(app);
  }

  if (verified.length === invite.apps.length)
    return {
      ...invite,
      status: StoreAccountStatus.Verified,
      verifiedApps: Object.freeze(verified),
      missingApps: Object.freeze([]),
      claimedApps: Object.freeze([]),
      checkedAt,
      verifiedAt: invite.verifiedAt ?? checkedAt,
    };
  if (invite.status === StoreAccountStatus.Verified && verified.length === 0)
    return revoked(invite, checkedAt);
  return {
    ...invite,
    status: StoreAccountStatus.Invited,
    verifiedApps: Object.freeze(verified),
    missingApps: Object.freeze(missing),
    claimedApps: Object.freeze(claimed),
    checkedAt,
  };
}

/** The invite turned revoked by a check: nothing verified, the key reference dropped. */
function revoked(invite: StoreInvite, at: string): StoreInvite {
  const { key: _key, ...rest } = invite;
  return {
    ...rest,
    status: StoreAccountStatus.Revoked,
    verifiedApps: Object.freeze([]),
    missingApps: Object.freeze([...invite.apps]),
    claimedApps: Object.freeze([]),
    checkedAt: at,
    revokedAt: at,
  };
}
