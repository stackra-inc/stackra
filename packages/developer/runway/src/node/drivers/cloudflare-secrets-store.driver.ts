/**
 * Stackra file contract:
 * Purpose: `CloudflareSecretsStoreDriver`, the `cloudflare-api` driver of the `SecretsStore` port (STA-3858): lists a
 *          Cloudflare Secrets Store's secret names (page by page) and creates one secret, scoped to Workers, only when
 *          the name is absent. It replaces the run book's `wrangler secrets-store secret create` pipe.
 * Boundary: the account id and API token are read by NAME from the job's environment (`CLOUDFLARE_ACCOUNT_ID`,
 *           `CLOUDFLARE_API_TOKEN`). The value goes only into the create request's body; it is never logged, returned
 *           or put in an error. The store never answers a value. A create refused with 400 or 409 is checked against
 *           the names: present means `exists` (never overwritten), else the refusal is thrown with the status only.
 * Runtime: node
 * Governing contract: ADR 0542 (decision 8); ADR 0525 (amendment of 2026-12-09); ADR 0173; STA-3858.
 *                     ADR 0260 (amendment 2026-12-09, STA-3923: the call is timed by `providerFetch`).
 */
import { Driver } from "@stackra/container";

import { RunwayUnresolvedError } from "#core/errors/runway-unresolved.error";
import { SecretsStore } from "#core/ports/secrets-store.port";
import { providerFetch } from "#node/functions/provider-fetch.function";
import { requestJson } from "#node/functions/request-json.function";
import { secretOf } from "#node/functions/secret-of.function";

/** Cloudflare's API root. */
const API = "https://api.cloudflare.com/client/v4";

/** Names asked for per page. */
const PAGE = 100;

/** A store id Cloudflare issues (32 hex characters). */
const STORE_ID = /^[0-9a-f]{32}$/;

/**
 * The Secrets Store through Cloudflare's API.
 *
 * @example
 * const store = new CloudflareSecretsStoreDriver();
 * await store.create(storeId, "billing_staging_stackra_visitor_signing_key", value); // "created" or "exists"
 */
export class CloudflareSecretsStoreDriver extends Driver(SecretsStore) {
  /** The driver's name. */
  readonly driver: string = "cloudflare-api";

  /** The job's environment; a test replaces it. */
  env: Readonly<Record<string, string | undefined>> = process.env;

  /** `fetch` with the configured provider timeout (`RunwayConfig.providerTimeout`, 30 s); a test replaces it. */
  fetch: typeof fetch = providerFetch("runway.cloudflare_secrets_store");

  /** Every name in the store. */
  override async names(storeId: string): Promise<readonly string[]> {
    const names: string[] = [];
    for (let page = 1; ; page++) {
      const { body } = await requestJson(this.fetch, {
        what: `Secrets Store: list ${storeId} page ${page}`,
        method: "GET",
        url: `${this.base(storeId)}?per_page=${PAGE}&page=${page}`,
        headers: this.headers(),
      });
      const result = Array.isArray(body["result"]) ? (body["result"] as unknown[]) : [];
      for (const entry of result) {
        const name = (entry as { name?: unknown }).name;
        if (typeof name === "string") names.push(name);
      }
      if (result.length < PAGE) return names;
    }
  }

  /** Creates the secret, Workers scope, when absent. */
  override async create(
    storeId: string,
    name: string,
    value: string,
  ): Promise<"created" | "exists"> {
    const { status } = await requestJson(this.fetch, {
      what: `Secrets Store: create ${name}`,
      method: "POST",
      url: this.base(storeId),
      headers: this.headers(),
      body: [
        {
          name,
          value,
          scopes: ["workers"],
          comment: "made by runway secrets ensure from the vault",
        },
      ],
      accept: [400, 409],
    });
    if (status < 300) return "created";
    if ((await this.names(storeId)).includes(name)) return "exists";
    throw new RunwayUnresolvedError(`Secrets Store: create ${name}: HTTP ${status}`);
  }

  /** The store's secrets URL. */
  private base(storeId: string): string {
    if (!STORE_ID.test(storeId))
      throw new RunwayUnresolvedError(
        "Secrets Store: the store id variable does not hold a store id",
      );
    return `${API}/accounts/${secretOf(this.env, "CLOUDFLARE_ACCOUNT_ID")}/secrets_store/stores/${storeId}/secrets`;
  }

  /** The bearer header. */
  private headers(): Record<string, string> {
    return { authorization: `Bearer ${secretOf(this.env, "CLOUDFLARE_API_TOKEN")}` };
  }
}
