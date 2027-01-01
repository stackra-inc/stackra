/**
 * Stackra file contract:
 * Purpose: `CloudflareApiDnsRecordsDriver`, the `cloudflare-api` driver of the `DnsRecords` port (STA-3856): finds a
 *          zone's id by name (`GET /zones?name=`), lists the records at one name (`name.exact`) and the records whose
 *          comment carries Runway's mark (`comment.contains`, every page), and creates (`POST`), rewrites (`PATCH`) or
 *          deletes (`DELETE`) one record in `/zones/<id>/dns_records`. A proxied record is written with Cloudflare's
 *          automatic TTL (1).
 * Boundary: the API token is read from the job's environment by NAME: reads take `CLOUDFLARE_API_TOKEN_READ` when it
 *           is set (so `runway dns plan`, `drift` and `status` run with a read-only token), else
 *           `CLOUDFLARE_API_TOKEN`; writes always take `CLOUDFLARE_API_TOKEN`. The token goes only into the request
 *           header; it is never logged, returned or put in an error (`requestJson` errors carry the step, the status
 *           and Cloudflare's message). The driver writes what it is told: the ownership rule is `planDns`'s. Agents and
 *           tests never point it at a real account (ADR 0352 decision 6): tests replace `fetch`.
 * Runtime: node
 * Governing contract: STA-3856; ADR 0173 (secrets by name); ADR 0352 (decision 6).
 */
import { Driver } from "@stackra/container";

import { RunwayUnresolvedError } from "#core/errors/runway-unresolved.error";
import { DnsRecords } from "#core/ports/dns-records.port";
import type { DnsRecord } from "#core/types/dns-record.type";
import { requestJson } from "#node/functions/request-json.function";
import { secretOf } from "#node/functions/secret-of.function";

/** Cloudflare's API root. */
const API = "https://api.cloudflare.com/client/v4";

/** The page size of the record lists (Cloudflare allows up to 5 000; 100 keeps an answer small). */
const PAGE = 100;

/** The most pages read of one list, so a misbehaving answer can never loop forever. */
const MAX_PAGES = 1000;

/** A string field, or "" when the API answered none. */
function text(value: unknown): string {
  return typeof value === "string" ? value : "";
}

/** One record of an API answer in the port's shape. */
function recordOf(zoneId: string, row: Record<string, unknown>): DnsRecord {
  const comment = text(row["comment"]);
  return {
    zoneId,
    id: text(row["id"]),
    name: text(row["name"]),
    type: text(row["type"]),
    content: text(row["content"]),
    proxied: row["proxied"] === true,
    ...(comment === "" ? {} : { comment }),
  };
}

/** The body of a create or update: what the plan declared, with the automatic TTL. */
function bodyOf(record: DnsRecord): Record<string, unknown> {
  return {
    type: record.type,
    name: record.name,
    content: record.content,
    proxied: record.proxied,
    ttl: 1,
    comment: record.comment ?? "",
  };
}

/**
 * DNS records through Cloudflare's API.
 *
 * @example
 * const dns = new CloudflareApiDnsRecordsDriver();
 * const zoneId = await dns.zoneIdOf("figentra.com");
 * await dns.list(zoneId, "id.staging.figentra.com"); // [{ type: "CNAME", content: "61de….cfargotunnel.com", … }]
 */
export class CloudflareApiDnsRecordsDriver extends Driver(DnsRecords) {
  /** The driver's name. */
  readonly driver: string = "cloudflare-api";

  /** The job's environment; a test replaces it. */
  env: Readonly<Record<string, string | undefined>> = process.env;

  /** `fetch`; a test replaces it. */
  fetch: typeof fetch = globalThis.fetch;

  /** The zone's id, from its name. */
  override async zoneIdOf(zone: string): Promise<string> {
    const { body } = await requestJson(this.fetch, {
      what: `DNS: find the zone ${zone}`,
      method: "GET",
      url: `${API}/zones?name=${encodeURIComponent(zone)}`,
      headers: this.headers("read"),
    });
    const rows = Array.isArray(body["result"]) ? (body["result"] as Record<string, unknown>[]) : [];
    const id = text(rows.find((row) => row["name"] === zone)?.["id"]);
    if (id === "")
      throw new RunwayUnresolvedError(
        `DNS: the account the token reaches has no zone ${zone}: check providers.cloudflare.zones`,
      );
    return id;
  }

  /** Every record named exactly `name`. */
  override async list(zoneId: string, name: string): Promise<readonly DnsRecord[]> {
    return this.paged(
      zoneId,
      `name.exact=${encodeURIComponent(name)}`,
      `DNS: list the records of ${name}`,
    );
  }

  /** Every record whose comment contains `text`. */
  override async listCommented(zoneId: string, mark: string): Promise<readonly DnsRecord[]> {
    return this.paged(
      zoneId,
      `comment.contains=${encodeURIComponent(mark)}`,
      `DNS: list the records marked "${mark}"`,
    );
  }

  /** Creates the record and answers it with its id. */
  override async create(record: DnsRecord): Promise<DnsRecord> {
    const { body } = await requestJson(this.fetch, {
      what: `DNS: create ${record.type} ${record.name}`,
      method: "POST",
      url: `${API}/zones/${record.zoneId}/dns_records`,
      headers: this.headers("write"),
      body: bodyOf(record),
    });
    const result = body["result"];
    return typeof result === "object" && result !== null
      ? recordOf(record.zoneId, result as Record<string, unknown>)
      : record;
  }

  /** Rewrites the record's type, content, proxying and comment. */
  override async update(id: string, record: DnsRecord): Promise<void> {
    await requestJson(this.fetch, {
      what: `DNS: update ${record.type} ${record.name}`,
      method: "PATCH",
      url: `${API}/zones/${record.zoneId}/dns_records/${encodeURIComponent(id)}`,
      headers: this.headers("write"),
      body: bodyOf(record),
    });
  }

  /** Deletes the record; one already gone (404) is not an error. */
  override async remove(zoneId: string, id: string): Promise<void> {
    await requestJson(this.fetch, {
      what: `DNS: delete the record ${id}`,
      method: "DELETE",
      url: `${API}/zones/${zoneId}/dns_records/${encodeURIComponent(id)}`,
      headers: this.headers("write"),
      accept: [404],
    });
  }

  /** The bearer header: a read prefers the read-only token. */
  private headers(use: "read" | "write"): Record<string, string> {
    const read = this.env["CLOUDFLARE_API_TOKEN_READ"];
    const token =
      use === "read" && read !== undefined && read !== ""
        ? read
        : secretOf(this.env, "CLOUDFLARE_API_TOKEN");
    return { authorization: `Bearer ${token}` };
  }

  /** Every record of a filtered list, page by page until one comes back short. */
  private async paged(zoneId: string, filter: string, what: string): Promise<DnsRecord[]> {
    const all: DnsRecord[] = [];
    for (let page = 1; page <= MAX_PAGES; page += 1) {
      // oxlint-disable-next-line no-await-in-loop -- reason: pages are read in order until one comes back short
      const { body } = await requestJson(this.fetch, {
        what,
        method: "GET",
        url: `${API}/zones/${zoneId}/dns_records?${filter}&per_page=${PAGE}&page=${page}`,
        headers: this.headers("read"),
      });
      const rows = Array.isArray(body["result"])
        ? (body["result"] as Record<string, unknown>[])
        : [];
      all.push(...rows.map((row) => recordOf(zoneId, row)));
      const pages = (body["result_info"] as { total_pages?: unknown } | undefined)?.total_pages;
      if (rows.length < PAGE || (typeof pages === "number" && page >= pages)) break;
    }
    return all;
  }
}
