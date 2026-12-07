/**
 * Stackra file contract:
 * Purpose: `AppStoreConnectConnection`, one scope's own App Store Connect API key (bring your own, ADR 0439 decision 8):
 *          the key id, the issuer id and the private key, and the two calls a release needs before Runway publishes
 *          under it: `check()` (the key signs in and may list apps) and `findApp(bundleId)` (the app record exists on
 *          this account).
 * Boundary: the private key is a `@Secret`, kept encrypted by the connection store under the scope and never
 *           enumerable, logged or returned; the key and issuer ids are not secret. Calls go through the managed client
 *           (`api`), which signs each one. The upload itself runs on the CI runner, which reads the key through the
 *           connection's credential reference; it never passes through this class (`StoreAccountConnector`).
 *           Certification pending: written from Apple's public API documentation, not yet run against an account.
 * Runtime: isomorphic
 * Governing contract: ADR 0439 (decision 8); ADR 0308 (rules 2, 3, 13 and 14); app-shells D14; STA-3666.
 */
import { Secret } from "@stackra/config";
import {
  ConnectedAccount,
  Connection,
  ConnectionCheckFailedError,
  ProviderRefusedError,
} from "@stackra/integrations";
import {
  MobileStore,
  type StoreAccountConnector,
  type StoreApp,
} from "@stackra/integrations/contracts";

import type { AppStoreConnectIntegration } from "#core/drivers/app-store-connect.integration";

/** One app as `GET /v1/apps` answers it (the fields read here). */
interface AscApp {
  readonly id: string;
  readonly attributes: { readonly bundleId: string; readonly name: string };
}

/**
 * A scope's App Store Connect account.
 *
 * @example
 * const app = await connection.findApp("com.acme.field"); // { store: "app_store", appId, storeId: "1234567890", name }
 */
export class AppStoreConnectConnection
  extends Connection<AppStoreConnectIntegration>
  implements StoreAccountConnector
{
  /** The API key's private key (the `.p8` file's PEM text). */
  @Secret("ASC_API_PRIVATE_KEY")
  privateKey!: string;

  /** The API key's id (Users and Access, Integrations), the JWT's `kid`. */
  keyId!: string;

  /** The issuer id of the account's API keys, the JWT's `iss`. */
  issuerId!: string;

  /** The store this account publishes to; a getter, so it is no field of the connect form. */
  get store(): MobileStore {
    return MobileStore.AppStore;
  }

  /**
   * Proves the key signs in and may read the account's apps.
   *
   * @throws ConnectionCheckFailedError (`store_key_refused`) when Apple refuses the key or its role.
   */
  async check(): Promise<ConnectedAccount> {
    try {
      await this.api.get("/apps", { query: { limit: 1 } });
    } catch (error) {
      if (
        ProviderRefusedError.is(error, { status: 401 }) ||
        ProviderRefusedError.is(error, { status: 403 })
      )
        throw ConnectionCheckFailedError.create({ reason: "store_key_refused" });
      throw error;
    }
    return ConnectedAccount.create({
      id: this.issuerId,
      label: `App Store Connect key ${this.keyId}`,
    });
  }

  /**
   * The app record with bundle id `appId` on this account.
   *
   * @returns null when the account has no such app or the key may not see it.
   * @throws ConnectionCheckFailedError (`store_key_refused`) when Apple refuses the key itself.
   */
  async findApp(appId: string): Promise<StoreApp | null> {
    let answer: { readonly data: readonly AscApp[] };
    try {
      answer = await this.api.get("/apps", { query: { "filter[bundleId]": appId, limit: 1 } });
    } catch (error) {
      if (ProviderRefusedError.is(error, { status: 401 }))
        throw ConnectionCheckFailedError.create({ reason: "store_key_refused" });
      if (ProviderRefusedError.is(error, { status: 403 })) return null;
      throw error;
    }
    const app = answer.data.find((item) => item.attributes.bundleId === appId);
    return app === undefined
      ? null
      : { store: MobileStore.AppStore, appId, storeId: app.id, name: app.attributes.name };
  }
}
