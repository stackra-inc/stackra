/**
 * Stackra file contract:
 * Purpose: `WhiteLabelAccountCheck`, what `whiteLabelAccountProblems` checks for one white-label build (ADR 0545
 *          decision 6): the app's root runway entry and its path, the variant, the store accounts, whether the run
 *          only builds, and the store-connection port.
 * Boundary: type only; `runMobileJob` builds it from its request and the parsed root runway.
 * Runtime: node
 * Governing contract: ADR 0545 (decision 6); STA-3734.
 */
import type { MobileApp } from "#node/types/mobile-app.type";
import type { MobileConnectionLookup } from "#node/types/mobile-connection-lookup.type";
import type { MobileStoreAccount } from "#node/types/mobile-store-account.type";
import type { MobileVariant } from "#node/types/mobile-variant.type";

/** One white-label build's account check. */
export type WhiteLabelAccountCheck = {
  /** The app's root runway entry (`mobile.<app>`). */
  readonly entry: MobileApp;
  /** The runway path of the entry, `mobile.shopper`, for the messages. */
  readonly at: string;
  /** The white-label variant being built. */
  readonly variant: MobileVariant;
  /** The account each store publishes under. */
  readonly stores: readonly MobileStoreAccount[];
  /** Whether the run only builds (the store accounts are checked by the submit step): the own-account checks wait. */
  readonly buildOnly: boolean;
  /** The store-connection port; absent, an own-account build is refused (fail closed). */
  readonly connections: MobileConnectionLookup | undefined;
};
