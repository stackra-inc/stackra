/**
 * Stackra file contract:
 * Purpose: `GooglePlayConnection`, one scope's own Google Play service account (bring your own, ADR 0439 decision 8):
 *          its e-mail, key id and private key (the parts of the service account's JSON key), and the two calls a
 *          release needs before Runway publishes under it: `check()` (the account trades its key for a token and
 *          Google answers it) and `findApp(packageName)` (the account may edit that app: an edit is opened and
 *          deleted again, so nothing changes on the listing).
 * Boundary: the private key is a `@Secret`, kept encrypted by the connection store under the scope and never
 *           enumerable, logged or returned; the e-mail and key id are not secret. Calls go through the managed client
 *           (`api`). Google has no call that lists a developer account's apps, so `check()` asks about a package no
 *           account holds and counts Google's "not found" as a working key. The upload runs on the CI runner, which
 *           reads the key through the connection's credential reference (`StoreAccountConnector`).
 *           Certification pending: written from Google's public API documentation, not yet run against an account.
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

import type { GooglePlayIntegration } from "#core/drivers/google-play.integration";

/** A package name no Play account holds (`.invalid` is reserved, RFC 2606), for `check()`. */
const PROBE = "invalid.stackra.connection_check";

/**
 * A scope's Google Play account.
 *
 * @example
 * const app = await connection.findApp("com.acme.field"); // { store: "google_play", appId, storeId: appId, name }
 */
export class GooglePlayConnection
  extends Connection<GooglePlayIntegration>
  implements StoreAccountConnector
{
  /** The service account key's PEM private key (`private_key`). */
  @Secret("GOOGLE_PLAY_SERVICE_ACCOUNT_KEY")
  privateKey!: string;

  /** The service account's e-mail (`client_email`), the assertion's `iss`. */
  clientEmail!: string;

  /** The service account key's id (`private_key_id`), the assertion's `kid`. */
  privateKeyId!: string;

  /** The store this account publishes to; a getter, so it is no field of the connect form. */
  get store(): MobileStore {
    return MobileStore.GooglePlay;
  }

  /**
   * Proves the service account trades its key for a token that Google Play answers.
   *
   * @throws ConnectionCheckFailedError (`store_key_refused`) when Google refuses the key.
   */
  async check(): Promise<ConnectedAccount> {
    // A working key is told the probe package is not found (404) or not its own (403); a bad one is refused (401).
    await this.findApp(PROBE);
    return ConnectedAccount.create({ id: this.clientEmail, label: "Google Play service account" });
  }

  /**
   * The app with package name `appId`, when this account may edit it.
   *
   * @returns null when the account has no such app or may not edit it.
   * @throws ConnectionCheckFailedError (`store_key_refused`) when Google refuses the key itself.
   */
  async findApp(appId: string): Promise<StoreApp | null> {
    const path = `/applications/${encodeURIComponent(appId)}/edits`;
    let edit: { readonly id: string };
    try {
      edit = await this.api.post(path, {});
    } catch (error) {
      if (ProviderRefusedError.is(error, { status: 401 }))
        throw ConnectionCheckFailedError.create({ reason: "store_key_refused" });
      if (
        ProviderRefusedError.is(error, { status: 403 }) ||
        ProviderRefusedError.is(error, { status: 404 })
      )
        return null;
      throw error;
    }
    // The edit only proved access; it is deleted so nothing reaches the listing.
    await this.api.delete(`${path}/${encodeURIComponent(edit.id)}`);
    return { store: MobileStore.GooglePlay, appId, storeId: appId, name: appId };
  }
}
