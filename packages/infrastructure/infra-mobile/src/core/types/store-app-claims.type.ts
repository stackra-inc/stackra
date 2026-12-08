/**
 * Stackra file contract:
 * Purpose: `StoreAppClaims`, the port that says which scope already verified an app on a store. The Play flow shares
 *          one publishing service account across scopes, so the store alone cannot tell whose app it is: without
 *          this, scope B could name scope A's package, and the check would pass on A's grant.
 * Boundary: a port over a platform-wide index (store and app id to scope id), written by the caller when an invite
 *           turns verified and cleared when it is revoked. Ids only.
 * Runtime: isomorphic
 * Governing contract: ADR 0439 (decision 8); tenancy rule (one scope never acts on another's records); STA-3666.
 */
import type { MobileStore } from "@stackra/integrations/contracts";

/** Who holds a verified app on a store. */
export interface StoreAppClaims {
  /**
   * The scope that verified `appId` on `store`.
   *
   * @returns the scope id, or null when no scope holds it.
   */
  readonly holderOf: (store: MobileStore, appId: string) => Promise<string | null>;
}
