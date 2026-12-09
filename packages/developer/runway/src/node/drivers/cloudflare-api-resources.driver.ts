/**
 * Stackra file contract:
 * Purpose: `CloudflareApiResourcesDriver`, the `cloudflare-api` driver of the `CloudflareResources` port (STA-3856,
 *          plan gap G5): lists and creates Cloudflare Queues (`/queues`), R2 buckets (`/r2/buckets`) and Workers KV
 *          namespaces (`/storage/kv/namespaces`) in the account through Cloudflare's REST API, reading every page of
 *          each list (page numbers for Queues and KV, a cursor for R2).
 * Boundary: the account id and API token are read from the job's environment by NAME (`CLOUDFLARE_ACCOUNT_ID`,
 *           `CLOUDFLARE_API_TOKEN`, the names `runway data`'s Hyperdrive driver reads) and go only into the request
 *           URL and header; none is logged, returned or put in an error: `requestJson` errors carry the step, the
 *           status and Cloudflare's message only. It never deletes: the port has no delete. Agents and tests never
 *           point it at a real account (ADR 0352 decision 6): tests replace `fetch`.
 * Runtime: node
 * Governing contract: ADR 0542 (decisions 3 and 4); ADR 0544 (decision 3, the Hyperdrive driver this mirrors); ADR
 *                     0173; ADR 0352 (decision 6); STA-3856.
 *                     ADR 0260 (amendment 2026-12-09, STA-3923: the call is timed by `providerFetch`).
 */
import { Driver } from "@stackra/container";

import { RunwayUnresolvedError } from "#core/errors/runway-unresolved.error";
import { CloudflareResources } from "#core/ports/cloudflare-resources.port";
import type { KvNamespaceRef } from "#core/types/kv-namespace-ref.type";
import { providerFetch } from "#node/functions/provider-fetch.function";
import { requestJson } from "#node/functions/request-json.function";
import { secretOf } from "#node/functions/secret-of.function";

/** Cloudflare's API root. */
const API = "https://api.cloudflare.com/client/v4";

/** The page size asked of the paged lists (Queues and KV allow 100). */
const PAGE = 100;

/** The most pages read of one list, so a misbehaving answer can never loop forever (100 000 resources). */
const MAX_PAGES = 1000;

/** A string field, or "" when the API answered none. */
function text(value: unknown): string {
  return typeof value === "string" ? value : "";
}

/**
 * Queues, R2 buckets and KV namespaces through Cloudflare's API.
 *
 * @example
 * const account = new CloudflareApiResourcesDriver();
 * if (!(await account.listQueues()).includes("staging-identity-events"))
 *   await account.createQueue("staging-identity-events");
 */
export class CloudflareApiResourcesDriver extends Driver(CloudflareResources) {
  /** The driver's name. */
  readonly driver: string = "cloudflare-api";

  /** The job's environment; a test replaces it. */
  env: Readonly<Record<string, string | undefined>> = process.env;

  /** `fetch` with the configured provider timeout (`RunwayConfig.providerTimeout`, 30 s); a test replaces it. */
  fetch: typeof fetch = providerFetch("runway.cloudflare_api_resources");

  /** Every queue name, over all pages. */
  override async listQueues(): Promise<readonly string[]> {
    const rows = await this.paged("queues", "Queues: list queues");
    return rows.map((row) => text(row["queue_name"])).filter((name) => name !== "");
  }

  /** Creates the queue. */
  override async createQueue(name: string): Promise<void> {
    await requestJson(this.fetch, {
      what: `Queues: create ${name}`,
      method: "POST",
      url: `${this.base()}/queues`,
      headers: this.headers(),
      body: { queue_name: name },
    });
  }

  /** Every bucket name, following R2's cursor. */
  override async listBuckets(): Promise<readonly string[]> {
    const names: string[] = [];
    let cursor: string | undefined;
    for (let page = 0; page < MAX_PAGES; page += 1) {
      const query = cursor === undefined ? "" : `&cursor=${encodeURIComponent(cursor)}`;
      // oxlint-disable-next-line no-await-in-loop -- reason: each page's cursor comes from the page before it
      const { body } = await requestJson(this.fetch, {
        what: "R2: list buckets",
        method: "GET",
        url: `${this.base()}/r2/buckets?per_page=1000${query}`,
        headers: this.headers(),
      });
      const result = body["result"] as { buckets?: unknown } | undefined;
      const buckets = Array.isArray(result?.buckets)
        ? (result.buckets as { name?: unknown }[])
        : [];
      names.push(...buckets.map((row) => text(row.name)).filter((name) => name !== ""));
      const next = text((body["result_info"] as { cursor?: unknown } | undefined)?.cursor);
      if (next === "" || buckets.length === 0) break;
      cursor = next;
    }
    return names;
  }

  /** Creates the bucket (Cloudflare's default location and storage class). */
  override async createBucket(name: string): Promise<void> {
    await requestJson(this.fetch, {
      what: `R2: create ${name}`,
      method: "POST",
      url: `${this.base()}/r2/buckets`,
      headers: this.headers(),
      body: { name },
    });
  }

  /** Every KV namespace, over all pages. */
  override async listKvNamespaces(): Promise<readonly KvNamespaceRef[]> {
    const rows = await this.paged("storage/kv/namespaces", "KV: list namespaces");
    return rows
      .map((row) => ({ id: text(row["id"]), title: text(row["title"]) }))
      .filter((row) => row.id !== "");
  }

  /** Creates the namespace and answers the id Cloudflare gave it. */
  override async createKvNamespace(title: string): Promise<KvNamespaceRef> {
    const { body } = await requestJson(this.fetch, {
      what: `KV: create ${title}`,
      method: "POST",
      url: `${this.base()}/storage/kv/namespaces`,
      headers: this.headers(),
      body: { title },
    });
    const id = text((body["result"] as { id?: unknown } | undefined)?.id);
    if (id === "") throw new RunwayUnresolvedError(`KV: ${title} answered no id`);
    return { id, title };
  }

  /** The account's API root. */
  private base(): string {
    return `${API}/accounts/${secretOf(this.env, "CLOUDFLARE_ACCOUNT_ID")}`;
  }

  /** The bearer header. */
  private headers(): Record<string, string> {
    return { authorization: `Bearer ${secretOf(this.env, "CLOUDFLARE_API_TOKEN")}` };
  }

  /**
   * Every row of a page-numbered list: pages are read until one comes back short or `result_info.total_pages` is
   * reached.
   */
  private async paged(path: string, what: string): Promise<Record<string, unknown>[]> {
    const all: Record<string, unknown>[] = [];
    for (let page = 1; page <= MAX_PAGES; page += 1) {
      // oxlint-disable-next-line no-await-in-loop -- reason: pages are read in order until one comes back short
      const { body } = await requestJson(this.fetch, {
        what,
        method: "GET",
        url: `${this.base()}/${path}?page=${page}&per_page=${PAGE}`,
        headers: this.headers(),
      });
      const result = body["result"];
      const rows = Array.isArray(result) ? (result as Record<string, unknown>[]) : [];
      all.push(...rows);
      const total = (body["result_info"] as { total_pages?: unknown } | undefined)?.total_pages;
      if (rows.length < PAGE || (typeof total === "number" && page >= total)) break;
    }
    return all;
  }
}
