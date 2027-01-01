/**
 * Stackra file contract:
 * Purpose: unit tests of `CloudflareApiDnsRecordsDriver` and `CloudflareApiTunnelConfigsDriver` (STA-3856) against a
 *          fake `fetch`: the zone lookup, the exact-name and comment lists (every page), the create, update and delete
 *          requests with the automatic TTL and the comment, the tunnel configuration read and its whole-config write;
 *          reads take the read-only token when it is set and writes always the deploy token; no token or body value
 *          reaches an error.
 * Boundary: test only; `fetch` is replaced, so no request leaves the process and no DNS is applied anywhere.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); STA-3856; ADR 0173; ADR 0352 (decision 6).
 */
import { describe, expect, it } from "@stackra/testing";

import { CloudflareApiDnsRecordsDriver } from "#node/drivers/cloudflare-api-dns-records.driver";
import { CloudflareApiTunnelConfigsDriver } from "#node/drivers/cloudflare-api-tunnel-configs.driver";

/** The ids of the 9 Dec case. */
const ZONE = "c096e36a7cf9d69ff21a812025c9ad6a";
const ACCOUNT = "d861f9ac9df28b7f0b1298cc0c89bc9d";
const TUNNEL = "61de042f-686a-45b6-a33d-eff2722803ab";

/** One request the fake saw. */
type Seen = { method: string; url: string; token: string; body?: unknown };

/** A fake `fetch` answering each request with `answer(url, method)`, recording every request. */
function fake(answer: (url: string, method: string) => { status?: number; body: unknown }) {
  const seen: Seen[] = [];
  const fetcher = (async (input: string | URL | Request, init?: RequestInit) => {
    const url = String(input);
    const method = init?.method ?? "GET";
    const headers = (init?.headers ?? {}) as Record<string, string>;
    seen.push({
      method,
      url,
      token: headers["authorization"] ?? "",
      ...(init?.body === undefined ? {} : { body: JSON.parse(String(init.body)) as unknown }),
    });
    const { status = 200, body } = answer(url, method);
    return new Response(JSON.stringify(body), { status });
  }) as typeof fetch;
  return { fetcher, seen };
}

/** The job's environment: a deploy token and a read-only one. */
const ENV = { CLOUDFLARE_API_TOKEN: "deploy-token", CLOUDFLARE_API_TOKEN_READ: "read-token" };

describe("CloudflareApiDnsRecordsDriver", () => {
  it("finds the zone, lists by exact name and by mark over every page, with the read-only token", async () => {
    const row = (index: number) => ({
      id: `rec-${index}`,
      name: `h${index}.figentra.com`,
      type: "CNAME",
      content: `${TUNNEL}.cfargotunnel.com`,
      proxied: true,
      comment: "managed-by: runway figentra/staging",
    });
    const { fetcher, seen } = fake((url) => {
      if (url.includes("/zones?name="))
        return { body: { result: [{ id: ZONE, name: "figentra.com" }] } };
      if (url.endsWith("&page=1") && url.includes("comment.contains"))
        return { body: { result: Array.from({ length: 100 }, (_, index) => row(index)) } };
      if (url.includes("comment.contains")) return { body: { result: [row(100)] } };
      return { body: { result: [{ ...row(0), comment: null }] } };
    });
    const dns = Object.assign(new CloudflareApiDnsRecordsDriver(), { env: ENV, fetch: fetcher });

    expect(await dns.zoneIdOf("figentra.com")).toBe(ZONE);
    expect(await dns.list(ZONE, "id.staging.figentra.com")).toEqual([
      {
        zoneId: ZONE,
        id: "rec-0",
        name: "h0.figentra.com",
        type: "CNAME",
        content: `${TUNNEL}.cfargotunnel.com`,
        proxied: true,
      },
    ]);
    expect(await dns.listCommented(ZONE, "managed-by: runway figentra/staging")).toHaveLength(101);
    expect(seen.map((request) => `${request.method} ${request.url}`)).toEqual([
      "GET https://api.cloudflare.com/client/v4/zones?name=figentra.com",
      `GET https://api.cloudflare.com/client/v4/zones/${ZONE}/dns_records?name.exact=id.staging.figentra.com&per_page=100&page=1`,
      `GET https://api.cloudflare.com/client/v4/zones/${ZONE}/dns_records?comment.contains=managed-by%3A%20runway%20figentra%2Fstaging&per_page=100&page=1`,
      `GET https://api.cloudflare.com/client/v4/zones/${ZONE}/dns_records?comment.contains=managed-by%3A%20runway%20figentra%2Fstaging&per_page=100&page=2`,
    ]);
    expect(new Set(seen.map((request) => request.token))).toEqual(new Set(["Bearer read-token"]));
  });

  it("creates, updates and deletes with the deploy token, the automatic TTL and the comment", async () => {
    const { fetcher, seen } = fake((_url, method) =>
      method === "POST"
        ? {
            body: {
              result: {
                id: "rec-new",
                name: "id.staging.figentra.com",
                type: "CNAME",
                content: "x",
                proxied: true,
              },
            },
          }
        : method === "DELETE"
          ? { status: 404, body: { success: false } }
          : { body: { result: {} } },
    );
    const dns = Object.assign(new CloudflareApiDnsRecordsDriver(), { env: ENV, fetch: fetcher });
    const record = {
      zoneId: ZONE,
      name: "id.staging.figentra.com",
      type: "CNAME",
      content: `${TUNNEL}.cfargotunnel.com`,
      proxied: true,
      comment: "managed-by: runway figentra/staging",
    };

    expect((await dns.create(record)).id).toBe("rec-new");
    await dns.update("rec-owner", record);
    // A record already gone is not an error.
    await dns.remove(ZONE, "rec-old");

    const body = {
      type: "CNAME",
      name: "id.staging.figentra.com",
      content: `${TUNNEL}.cfargotunnel.com`,
      proxied: true,
      ttl: 1,
      comment: "managed-by: runway figentra/staging",
    };
    expect(seen).toEqual([
      {
        method: "POST",
        url: `https://api.cloudflare.com/client/v4/zones/${ZONE}/dns_records`,
        token: "Bearer deploy-token",
        body,
      },
      {
        method: "PATCH",
        url: `https://api.cloudflare.com/client/v4/zones/${ZONE}/dns_records/rec-owner`,
        token: "Bearer deploy-token",
        body,
      },
      {
        method: "DELETE",
        url: `https://api.cloudflare.com/client/v4/zones/${ZONE}/dns_records/rec-old`,
        token: "Bearer deploy-token",
      },
    ]);
  });

  it("names the step and status on a refusal, never the token", async () => {
    const { fetcher } = fake(() => ({
      status: 403,
      body: { errors: [{ message: "Authentication error" }] },
    }));
    const dns = Object.assign(new CloudflareApiDnsRecordsDriver(), { env: ENV, fetch: fetcher });
    const failure = dns.list(ZONE, "id.staging.figentra.com");
    await expect(failure).rejects.toThrow(
      "DNS: list the records of id.staging.figentra.com: HTTP 403 (Authentication error)",
    );
    await expect(failure).rejects.not.toThrow(/token/);
  });

  it("refuses a write without the deploy token, naming the variable", async () => {
    const { fetcher, seen } = fake(() => ({ body: {} }));
    const dns = Object.assign(new CloudflareApiDnsRecordsDriver(), {
      env: { CLOUDFLARE_API_TOKEN_READ: "read-token" },
      fetch: fetcher,
    });
    await expect(dns.remove(ZONE, "rec-1")).rejects.toThrow("CLOUDFLARE_API_TOKEN is not set");
    expect(seen).toEqual([]);
  });
});

describe("CloudflareApiTunnelConfigsDriver", () => {
  it("reads the remote configuration and writes it back whole", async () => {
    const config = {
      originRequest: { connectTimeout: 30 },
      ingress: [
        { hostname: "vault.figentra.com", service: "http://infisical:8080" },
        { service: "http_status:404" },
      ],
    };
    const { fetcher, seen } = fake((_url, method) =>
      method === "GET"
        ? { body: { result: { tunnel_id: TUNNEL, source: "cloudflare", version: 7, config } } }
        : { body: { result: {} } },
    );
    const tunnels = Object.assign(new CloudflareApiTunnelConfigsDriver(), {
      env: ENV,
      fetch: fetcher,
    });

    expect(await tunnels.read(ACCOUNT, TUNNEL)).toEqual({ source: "cloudflare", config });
    await tunnels.write(ACCOUNT, TUNNEL, config);

    const url = `https://api.cloudflare.com/client/v4/accounts/${ACCOUNT}/cfd_tunnel/${TUNNEL}/configurations`;
    expect(seen).toEqual([
      { method: "GET", url, token: "Bearer read-token" },
      { method: "PUT", url, token: "Bearer deploy-token", body: { config } },
    ]);
  });

  it("reads a tunnel never configured remotely as an empty remote configuration, and a local one as local", async () => {
    const answers = [{ result: {} }, { result: { source: "local", config: null } }];
    const { fetcher } = fake(() => ({ body: answers.shift() }));
    const tunnels = Object.assign(new CloudflareApiTunnelConfigsDriver(), {
      env: ENV,
      fetch: fetcher,
    });
    expect(await tunnels.read(ACCOUNT, TUNNEL)).toEqual({ source: "cloudflare", config: {} });
    expect(await tunnels.read(ACCOUNT, TUNNEL)).toEqual({ source: "local", config: {} });
  });
});
