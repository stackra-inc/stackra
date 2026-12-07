/**
 * Stackra file contract:
 * Purpose: unit tests of the two store-account Connection kinds (STA-3666): `AppStoreConnectConnection` and
 *          `GooglePlayConnection` are connections of their Integrations under `app_stores`, keep the private key a
 *          `@Secret` (never an enumerable field), answer their store, `check()` proves the key against the store API
 *          and turns a refused key into `store_key_refused`, and `findApp` answers the app (Google's probe edit is
 *          deleted again) or null when the account has none or may not see it.
 * Boundary: test only; the managed client is `fakeIntegrationApi` with recorded answers. No Apple or Google API is
 *           called and no real key exists.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0269; ADR 0308; ADR 0439 (decision 8).
 */
import { Secret } from "@stackra/config";
import { kindOf } from "@stackra/container";
import {
  ConnectionCheckFailedError,
  IntegrationCategory,
  ProviderRefusedError,
} from "@stackra/integrations";
import { MobileStore } from "@stackra/integrations/contracts";
import { fakeIntegrationApi, makeConnection } from "@stackra/integrations/testing";
import type { FakeIntegrationRoutes } from "@stackra/integrations/testing";
import { describe, expect, it } from "@stackra/testing";

import { AppStoreConnectConnection } from "#core/drivers/app-store-connect.connection";
import { AppStoreConnectIntegration } from "#core/drivers/app-store-connect.integration";
import { GooglePlayConnection } from "#core/drivers/google-play.connection";
import { GooglePlayIntegration } from "#core/drivers/google-play.integration";

/** An App Store Connect connection over the routes `configure` declares. */
const asc = (configure: (routes: FakeIntegrationRoutes) => unknown) =>
  makeConnection(AppStoreConnectConnection, {
    api: fakeIntegrationApi(AppStoreConnectIntegration, configure),
    fields: { keyId: "KEY123", issuerId: "issuer-1", privateKey: "test-only-not-a-key" },
  });

/** A Google Play connection over the routes `configure` declares. */
const play = (configure: (routes: FakeIntegrationRoutes) => unknown) =>
  makeConnection(GooglePlayConnection, {
    api: fakeIntegrationApi(GooglePlayIntegration, configure),
    fields: {
      clientEmail: "publisher@acme.iam.gserviceaccount.com",
      privateKeyId: "kid-1",
      privateKey: "test-only-not-a-key",
    },
  });

/** A refusal with `status`, as the managed client raises it. */
const refused = (status: number) => () => {
  throw ProviderRefusedError.create({ status });
};

describe("AppStoreConnectConnection", () => {
  it("is an app-stores connection whose private key is a secret", () => {
    expect(kindOf(AppStoreConnectIntegration)).toMatchObject({
      kind: "integration",
      options: { provider: "app-store-connect", category: IntegrationCategory.AppStores },
    });
    expect(kindOf(AppStoreConnectConnection)?.kind).toBe("connection");
    expect(Secret.members(AppStoreConnectConnection).get("privateKey")).toBe("ASC_API_PRIVATE_KEY");
    const connection = asc(() => undefined);
    expect(connection.store).toBe(MobileStore.AppStore);
    expect(Object.keys(connection)).not.toContain("privateKey");
  });

  it("checks the key by listing one app, and names a refused key", async () => {
    await expect(
      asc((fake) =>
        fake.get("/apps").returns((_, { query }) => {
          expect(query).toEqual({ limit: 1 });
          return { data: [] };
        }),
      ).check(),
    ).resolves.toMatchObject({ id: "issuer-1" });
    await expect(
      asc((fake) => fake.get("/apps").returns(refused(401))).check(),
    ).rejects.toMatchObject({
      reason: "store_key_refused",
    });
    await expect(
      asc((fake) => fake.get("/apps").returns(refused(403))).check(),
    ).rejects.toBeInstanceOf(ConnectionCheckFailedError);
  });

  it("finds an app by bundle id, or answers null", async () => {
    const connection = asc((fake) =>
      fake.get("/apps").returns((_, { query }) =>
        query["filter[bundleId]"] === "com.acme.field"
          ? {
              data: [
                {
                  id: "1234567890",
                  attributes: { bundleId: "com.acme.field", name: "Acme Field" },
                },
              ],
            }
          : { data: [] },
      ),
    );
    await expect(connection.findApp("com.acme.field")).resolves.toEqual({
      store: MobileStore.AppStore,
      appId: "com.acme.field",
      storeId: "1234567890",
      name: "Acme Field",
    });
    await expect(connection.findApp("com.acme.other")).resolves.toBeNull();
    await expect(
      asc((fake) => fake.get("/apps").returns(refused(403))).findApp("com.acme.field"),
    ).resolves.toBeNull();
  });
});

describe("GooglePlayConnection", () => {
  it("is an app-stores connection whose private key is a secret", () => {
    expect(kindOf(GooglePlayIntegration)).toMatchObject({
      kind: "integration",
      options: { provider: "google-play", category: IntegrationCategory.AppStores },
    });
    expect(kindOf(GooglePlayConnection)?.kind).toBe("connection");
    expect(Secret.members(GooglePlayConnection).get("privateKey")).toBe(
      "GOOGLE_PLAY_SERVICE_ACCOUNT_KEY",
    );
    const connection = play(() => undefined);
    expect(connection.store).toBe(MobileStore.GooglePlay);
    expect(Object.keys(connection)).not.toContain("privateKey");
  });

  it("checks the key with a probe Google answers not found, and names a refused key", async () => {
    await expect(
      play((fake) => fake.post("/applications/:pkg/edits").returns(refused(404))).check(),
    ).resolves.toMatchObject({ id: "publisher@acme.iam.gserviceaccount.com" });
    await expect(
      play((fake) => fake.post("/applications/:pkg/edits").returns(refused(401))).check(),
    ).rejects.toMatchObject({ reason: "store_key_refused" });
  });

  it("finds an app it may edit, deleting the probe edit, or answers null", async () => {
    const deleted: string[] = [];
    const connection = play((fake) =>
      fake
        .post("/applications/:pkg/edits")
        .returns(({ pkg }) => {
          if (pkg !== "com.acme.field") throw ProviderRefusedError.create({ status: 404 });
          return { id: "edit-1" };
        })
        .delete("/applications/:pkg/edits/:edit")
        .returns(({ edit }) => {
          deleted.push(String(edit));
          return "";
        }),
    );
    await expect(connection.findApp("com.acme.field")).resolves.toEqual({
      store: MobileStore.GooglePlay,
      appId: "com.acme.field",
      storeId: "com.acme.field",
      name: "com.acme.field",
    });
    expect(deleted).toEqual(["edit-1"]);
    await expect(connection.findApp("com.acme.other")).resolves.toBeNull();
  });
});
