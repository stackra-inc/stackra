/**
 * Stackra file contract:
 * Purpose: `StoreInviteRefusedError`, thrown when a store-account invite cannot take the asked change: the invite
 *          belongs to another scope, it was revoked, the change is for the other store, it already names another key,
 *          or the platform's own publishing key was refused by the store (an operator fault, never the member's).
 * Boundary: a plain `Error` with a snake_case `reason` and the store; it never carries a key, an e-mail or an app id,
 *           so it is safe to log and to show. Input that fails a format check is a `MobileInfraInvalidError` instead.
 * Runtime: isomorphic
 * Governing contract: ADR 0439 (decision 8); ADR 0231 (snake_case codes); tenancy rule (a scope never reaches another
 *                     scope's record); STA-3666.
 */
import type { MobileStore } from "@stackra/integrations/contracts";

/**
 * A refused invite change.
 *
 * @example
 * try {
 *   await checkStoreInvite(invite, { scopeId, probe, claims, at });
 * } catch (error) {
 *   if (error instanceof StoreInviteRefusedError && error.reason === "publisher_key_refused") pageOperator();
 * }
 */
export class StoreInviteRefusedError extends Error {
  /**
   * Why: another scope's invite, a revoked invite, the wrong store, a second key on an invite that names one, or the
   * platform's publishing key refused.
   */
  readonly reason:
    | "scope_mismatch"
    | "revoked"
    | "wrong_store"
    | "key_recorded"
    | "publisher_key_refused";

  /** The store the invite is for. */
  readonly store: MobileStore;

  /**
   * @param reason - why the change was refused.
   * @param store - the store the invite is for.
   */
  constructor(reason: StoreInviteRefusedError["reason"], store: MobileStore) {
    super(`The ${store} store-account invite refused the change: ${reason}`);
    this.name = "StoreInviteRefusedError";
    this.reason = reason;
    this.store = store;
  }
}
