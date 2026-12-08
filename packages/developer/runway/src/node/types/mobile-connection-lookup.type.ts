/**
 * Stackra file contract:
 * Purpose: `MobileConnectionLookup`, the store-connection port of the mobile job: answers whether a scope's own store
 *          account Connection (an App Store Connect key or a Google Play service account, STA-3666) exists in the
 *          vault, and, for App Store Connect, which Apple team it belongs to, so a white-label build under the
 *          member's own account (`owner: "scope"`) is refused while the Connection is missing or is the platform's
 *          own team (ADR 0545 decision 6).
 * Boundary: type only (a port): runway declares the shape and the caller (the scope-started mobile job in
 *           `@stackra/infra-mobile`, over its connection store) passes the implementation. Runway does not depend on
 *           `@stackra/integrations` or `@stackra/infra-mobile`. Ids and the team id only: never a key, and the lookup
 *           answers the given scope only, so another tenant's connection is never found.
 * Runtime: node
 * Governing contract: ADR 0545 (decision 6); ADR 0439 (decision 8); ADR 0482 (keys by vault name only); STA-3666;
 *                     STA-3734.
 */
import type { MobileConnectionFacts } from "#node/types/mobile-connection-facts.type";

/**
 * Answers the Connection `connection` of `scope` for `store`; `null` when the vault holds no such Connection (never
 * added, revoked, or another scope's).
 *
 * @example
 * const connections: MobileConnectionLookup = async ({ scope, store, connection }) =>
 *   vault.storeConnection(scope, store, connection); // { team: "ACME000001" } or null
 */
export type MobileConnectionLookup = (query: {
  /** The scope id the white-label build is for (`MobileVariant.scope`). */
  readonly scope: string;
  /** The store the Connection publishes to. */
  readonly store: "app_store" | "google_play";
  /** The Connection id from `MobileStoreAccount.connection`. */
  readonly connection: string;
}) => Promise<MobileConnectionFacts | null>;
