/**
 * Stackra file contract:
 * Purpose: `storeConnectionsOf(connections)`, the store accounts the running call's scope has connected: its App Store
 *          Connect key and its Google Play service account (`AppStoreConnectConnection`, `GooglePlayConnection`), as
 *          the `StoreConnection` ids `storeAccountsOf` prefers over the platform's accounts.
 * Boundary: reads through the `ConnectionStore` it is given, which answers only the running call's scope node and its
 *           ancestors; another tenant's connection is never reachable from it, and a disconnected (revoked) one is
 *           gone. Ids only: no key is read, returned or logged.
 * Runtime: isomorphic
 * Governing contract: ADR 0439 (decision 8); ADR 0308 (rules 9, 10 and 12); app-shells D14; STA-3666.
 */
import type { ConnectionStore } from "@stackra/integrations";

import { AppStoreConnectConnection } from "#core/drivers/app-store-connect.connection";
import { GooglePlayConnection } from "#core/drivers/google-play.connection";
import type { StoreConnection } from "#core/types/store-connection.type";

/**
 * The scope's connected store accounts.
 *
 * @param connections - the running call's connection store, bound to the scope the build is for.
 * @example
 * const connected = await storeConnectionsOf(connections);
 * // [{ store: "app_store", connection: "conn_…" }, { store: "google_play", connection: "conn_…" }]
 */
export async function storeConnectionsOf(
  connections: ConnectionStore,
): Promise<readonly StoreConnection[]> {
  const found = await Promise.all([
    connections.find(AppStoreConnectConnection),
    connections.find(GooglePlayConnection),
  ]);
  return found.flatMap((connection) =>
    connection === null ? [] : [{ store: connection.store, connection: connection.id }],
  );
}
