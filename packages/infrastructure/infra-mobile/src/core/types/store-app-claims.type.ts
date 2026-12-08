/**
 * Stackra file contract:
 * Purpose: `StoreAppClaims`, the port that hands each app on a store to one scope only. `checkStoreInvite` claims an
 *          app the moment the store shows the scope's account can release it, so two scopes can never both verify one
 *          app, even when their checks run at the same time.
 * Boundary: a port over a platform-wide index (store and app id to scope id). `claim` must be one atomic
 *           compare-and-set (an insert that keeps the first holder), never a read then a write. A claim lasts until the
 *           caller releases it: when the scope's invite is revoked (Disconnect or a check), or when an invite is
 *           abandoned (the caller's own expiry of invites that stay `invited`). Ids only. A claim is a second guard, not proof of ownership:
 *           only a publishing account the scope alone invited proves that (see `playServiceAccountEmail`).
 * Runtime: isomorphic
 * Governing contract: ADR 0439 (decision 8); tenancy rule (one scope never acts on another's records); STA-3666.
 */
import type { MobileStore } from "@stackra/integrations/contracts";

/** Who holds a verified app on a store. */
export interface StoreAppClaims {
  /**
   * Claims `appId` on `store` for `scopeId`, atomically.
   *
   * @returns true when `scopeId` holds it now (newly or already), false when another scope holds it.
   */
  readonly claim: (store: MobileStore, appId: string, scopeId: string) => Promise<boolean>;
}
