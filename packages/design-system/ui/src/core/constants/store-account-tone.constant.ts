/**
 * Stackra file contract:
 * Purpose: `STORE_ACCOUNT_TONE`, the status badge tone of each store-account state: neutral while not connected,
 *          warning while invited (the member has steps left), success once verified, danger once revoked.
 * Boundary: internal: the web and native StoreAccountConnection import it by path, so both runtimes colour a state
 *           alike; no entry exports it.
 * Runtime: isomorphic
 * Governing contract: ADR 0302 (decision 3: one API, one look on web and native); STA-3666.
 */
import type { Tone } from "@stackra/contracts";

import type { StoreAccountState } from "#contracts/enums/store-account-state.enum";

/** The badge tone of each state. */
export const STORE_ACCOUNT_TONE: Readonly<Record<StoreAccountState, Tone>> = Object.freeze({
  not_connected: "default",
  invited: "warning",
  verified: "success",
  revoked: "danger",
});
