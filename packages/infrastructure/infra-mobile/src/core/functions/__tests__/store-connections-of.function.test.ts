/**
 * Stackra file contract:
 * Purpose: unit tests of `storeConnectionsOf`: it answers the ids of the store accounts the running call's store holds
 *          and nothing for a store with none, so one tenant's store never yields another tenant's accounts.
 * Boundary: test only; a fake `ConnectionStore` keyed by scope stands in for the hosted store.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0439 (decision 8); STA-3666.
 */
import { describe, expect, it } from "@stackra/testing";

import { storeConnectionsOf } from "#core/functions/store-connections-of.function";

import { scopeConnections } from "./fixtures/scope-connections.fixture";

describe("storeConnectionsOf", () => {
  it("answers the scope's own connections, by store", async () => {
    const { storeOf } = scopeConnections({ acme: ["app_store", "google_play"] });
    expect(await storeConnectionsOf(storeOf("acme"))).toEqual([
      { store: "app_store", connection: "conn_acme_app_store" },
      { store: "google_play", connection: "conn_acme_google_play" },
    ]);
  });

  it("never answers another tenant's, and nothing once revoked", async () => {
    const { storeOf, revoke } = scopeConnections({
      acme: ["app_store", "google_play"],
      bistro: [],
    });
    expect(await storeConnectionsOf(storeOf("bistro"))).toEqual([]);
    revoke("acme", "google_play");
    expect(await storeConnectionsOf(storeOf("acme"))).toEqual([
      { store: "app_store", connection: "conn_acme_app_store" },
    ]);
  });
});
