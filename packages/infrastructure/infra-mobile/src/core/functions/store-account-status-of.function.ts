/**
 * Stackra file contract:
 * Purpose: `storeAccountStatusOf(store, invite?)`, the query behind `StoreAccountStatusReader`: a scope's saved invite
 *          for one store as a `StoreAccountStatusView` (state, usable or not, next step and who takes it, the apps,
 *          the times); `not_connected` with `start` next when there is no invite.
 * Boundary: pure; no store call, and nothing secret or personal reaches the view (no e-mail, no key reference). The
 *           caller passes only the running scope's own record.
 * Runtime: isomorphic
 * Governing contract: ADR 0439 (decision 8); STA-3666; STA-3735.
 */
import type { MobileStore } from "@stackra/integrations/contracts";

import { StoreAccountStatus } from "#core/enums/store-account-status.enum";
import { storeInviteSteps } from "#core/functions/store-invite-steps.function";
import type { StoreAccountStatusView } from "#core/types/store-account-status-view.type";
import type { StoreInvite } from "#core/types/store-invite.type";

/**
 * The read model of a scope's store account.
 *
 * @param store - the store.
 * @param invite - the scope's invite for that store, if it has one.
 * @example
 * const view = storeAccountStatusOf(MobileStore.GooglePlay, invite);
 * if (!view.isUsable) requirements.open("google_play_account", view.nextStep);
 */
export function storeAccountStatusOf(
  store: MobileStore,
  invite?: StoreInvite,
): StoreAccountStatusView {
  const { steps, next } = storeInviteSteps(store, invite);
  const status = invite?.status ?? StoreAccountStatus.NotConnected;
  return {
    store,
    status,
    isUsable: status === StoreAccountStatus.Verified,
    nextStep: next,
    nextActor: next === null ? null : (steps.find((item) => item.step === next)?.actor ?? "member"),
    verifiedApps: invite?.verifiedApps ?? [],
    missingApps: invite?.missingApps ?? [],
    claimedApps: invite?.claimedApps ?? [],
    checkedAt: invite?.checkedAt ?? null,
    verifiedAt: invite?.verifiedAt ?? null,
    revokedAt: invite?.revokedAt ?? null,
  };
}
