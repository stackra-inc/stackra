/**
 * Stackra file contract:
 * Purpose: `StoreAccountStatusReader`, the port another module reads a scope's store-account state through (the
 *          requirements checklist of STA-3735, a release gate, a console page): one `StoreAccountStatusView` per
 *          store, from the scope's saved invite (`storeAccountStatusOf`), never a store call.
 * Boundary: a port; the adapter is bound to the running call's scope and reads that scope's own invite records only, so
 *           a reader can never ask about another scope. It answers `not_connected` for a store with no invite. To
 *           refresh the state, the owner of the invite runs `checkStoreInvite`; a reader does not.
 * Runtime: isomorphic
 * Governing contract: ADR 0439 (decision 8); tenancy rule; STA-3666; STA-3735.
 */
import type { MobileStore } from "@stackra/integrations/contracts";

import type { StoreAccountStatusView } from "#core/types/store-account-status-view.type";

/** Reads the running scope's store-account states. */
export interface StoreAccountStatusReader {
  /** The running scope's account for `store`. */
  readonly statusOf: (store: MobileStore) => Promise<StoreAccountStatusView>;
}
