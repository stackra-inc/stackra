/**
 * Stackra file contract:
 * Purpose: `StoreInviteContext`, what every change to a store-account invite is given: the running call's scope, which
 *          must own the invite, and the time the change is recorded at.
 * Boundary: type only; the scope comes from the running call, never from the request body.
 * Runtime: isomorphic
 * Governing contract: ADR 0439 (decision 8); tenancy rule; STA-3666.
 */

/** The running scope and the time of an invite change. */
export type StoreInviteContext = {
  /** The running call's scope; an invite of any other scope is refused. */
  readonly scopeId: string;
  /** When the change happens. */
  readonly at: Date;
};
