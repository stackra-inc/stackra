/**
 * Stackra file contract:
 * Purpose: the states a `StoreAccountConnection` shows for a member's own store account: `not_connected` before any
 *          invite, `invited` while the store does not yet show the access, `verified` once a check saw every app,
 *          `revoked` once the access was removed or disconnected.
 * Boundary: the values only; the same codes as `StoreAccountStatus` in `@stackra/infra-mobile`, which this package
 *           does not import (the UI stays free of infrastructure). Each runtime renders them.
 * Runtime: isomorphic
 * Governing contract: ADR 0302 (decision 3); ADR 0128 (enums as frozen tuples); ADR 0439 (decision 8); STA-3666.
 */

/** The store-account states. */
// shortcut: a frozen tuple until @stackra/contracts ships Enum.of (ADR 0128); the states carry no labels.
export const StoreAccountState = Object.freeze([
  "not_connected",
  "invited",
  "verified",
  "revoked",
] as const);

/** One store-account state. */
export type StoreAccountState = (typeof StoreAccountState)[number];
