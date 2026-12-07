/**
 * Stackra file contract:
 * Purpose: `scopeConnections(held)`, a test stand-in for the hosted `ConnectionStore` across tenants: each tenant's
 *          store answers only that tenant's store-account connections (as the hosted store answers only the running
 *          call's scope), and `revoke` disconnects one, so a later lookup finds nothing.
 * Boundary: test fixture only; connections are built with `makeConnection` over a fake client no test calls.
 * Runtime: node (vitest)
 * Governing contract: ADR 0269 (fakes); ADR 0308 (rule 12); STA-3666.
 */
import type { Connection, ConnectionStore } from "@stackra/integrations";
import { fakeIntegrationApi, makeConnection } from "@stackra/integrations/testing";

import { AppStoreConnectConnection } from "#core/drivers/app-store-connect.connection";
import { AppStoreConnectIntegration } from "#core/drivers/app-store-connect.integration";
import { GooglePlayConnection } from "#core/drivers/google-play.connection";
import { GooglePlayIntegration } from "#core/drivers/google-play.integration";

/** A store the fixture holds connections for. */
type Store = "app_store" | "google_play";

/**
 * Per-tenant connection stores.
 *
 * @param held - each tenant's connected stores.
 * @example
 * const { storeOf, revoke } = scopeConnections({ acme: ["app_store"] });
 */
export function scopeConnections(held: Readonly<Record<string, readonly Store[]>>): {
  readonly storeOf: (tenant: string) => ConnectionStore;
  readonly revoke: (tenant: string, store: Store) => void;
} {
  const live = new Map(Object.entries(held).map(([tenant, stores]) => [tenant, new Set(stores)]));
  const build = (tenant: string, type: unknown): Connection | null => {
    const store: Store = type === AppStoreConnectConnection ? "app_store" : "google_play";
    if (live.get(tenant)?.has(store) !== true) return null;
    const id = `conn_${tenant}_${store}` as const;
    return store === "app_store"
      ? makeConnection(AppStoreConnectConnection, {
          id,
          api: fakeIntegrationApi(AppStoreConnectIntegration, () => undefined),
          fields: { keyId: "KEY", issuerId: tenant, privateKey: "key" },
        })
      : makeConnection(GooglePlayConnection, {
          id,
          api: fakeIntegrationApi(GooglePlayIntegration, () => undefined),
          fields: {
            clientEmail: `${tenant}@example.invalid`,
            privateKeyId: "kid",
            privateKey: "key",
          },
        });
  };
  return {
    storeOf: (tenant) =>
      ({ find: async (type: unknown) => build(tenant, type) }) as unknown as ConnectionStore,
    revoke: (tenant, store) => {
      live.get(tenant)?.delete(store);
    },
  };
}
