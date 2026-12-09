/**
 * Stackra file contract:
 * Purpose: unit tests of `CloudflareCustomHostnamesDriver` (STA-3549): it refuses to start without a zone and a
 *          token; create posts the TXT-validated DV certificate with the scope in its metadata and the configured TLS
 *          floor, under the bearer token, and maps the answer (state, ownership and certificate records); a 409 looks
 *          the name up and answers the same scope's hostname or refuses another's with `CustomHostnameTakenError`;
 *          get maps an active hostname with no records left and a 404 to `undefined`; delete succeeds on a 404; a 5xx,
 *          a 429 or a network failure is `CustomHostnamesUnavailableError`, another 4xx an `Error` without the token;
 *          a call Cloudflare never answers is given up at `timeoutSeconds` (`outboundFetch`, ADR 0260 amendment
 *          2026-12-09).
 * Boundary: test only; a scripted global fetch records each request (one `Request`, as `outboundFetch` sends it) and
 *           answers from a queue; the timeout runs on fake timers.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0269; ADR 0276 (decisions 3, 4 and 8); STA-3549; ADR 0260 (amendment
 *                     2026-12-09, STA-3923).
 */
import { buildConfig } from "@stackra/config";
import { SecretStore } from "@stackra/config/contracts";
import { isRefusal } from "@stackra/errors";
import { afterEach, describe, expect, it } from "@stackra/testing";
import { RequestTimedOutError } from "@stackra/transport";
import { vi } from "vitest";

import { CustomHostnamesConfig } from "#config/custom-hostnames.config";
import { CloudflareCustomHostnamesDriver } from "#core/drivers/cloudflare-custom-hostnames.driver";
import { CustomHostnameState } from "#core/enums/custom-hostname-state.enum";
import { CustomHostnameTakenError } from "#core/errors/custom-hostname-taken.error";
import { CustomHostnamesUnavailableError } from "#core/errors/custom-hostnames-unavailable.error";

/** One recorded request. */
interface Sent {
  readonly url: string;
  readonly method: string;
  readonly headers: Record<string, string>;
  readonly body: string | undefined;
}

/** A fetch that answers from `answers` in order and records every request. */
function scripted(answers: readonly (readonly [number, object | string] | Error)[]) {
  const sent: Sent[] = [];
  let next = 0;
  // `outboundFetch` sends one `Request`: its URL, method, headers (lower-case names) and body as text are recorded.
  const fetcher = (async (request: Request) => {
    sent.push({
      url: request.url,
      method: request.method,
      headers: Object.fromEntries(request.headers),
      body: request.body === null ? undefined : await request.text(),
    });
    const answer = answers[next++];
    if (answer === undefined) throw new Error("no scripted answer left");
    if (answer instanceof Error) throw answer;
    const [status, body] = answer;
    return new Response(typeof body === "string" ? body : JSON.stringify(body), { status });
  }) as unknown as typeof fetch;
  return { fetcher, sent };
}

/** Holds the API token, a `@Secret` the config reads from the store only. */
class TokenSecrets extends SecretStore {
  get(name: string): string | undefined {
    return name === "TENANCY_CLOUDFLARE_API_TOKEN" ? "cf_token_1" : undefined;
  }
}

/** The driver over `answers`, on zone `zone1` with TLS 1.3. */
function driverWith(answers: readonly (readonly [number, object | string] | Error)[]) {
  const config = buildConfig(CustomHostnamesConfig, {
    values: { driver: "cloudflare", zoneId: "zone1", minTlsVersion: "1.3" },
    secrets: new TokenSecrets(),
  });
  const { fetcher, sent } = scripted(answers);
  vi.stubGlobal("fetch", fetcher);
  return { hostnames: new CloudflareCustomHostnamesDriver(config), sent };
}

const scopeId = "scp_01ja0000000000000000000001";

/** Cloudflare's answer for a hostname waiting for ownership. */
const pending = {
  success: true,
  result: {
    id: "ch1",
    hostname: "shop.acme.example",
    status: "pending",
    ssl: {
      status: "pending_validation",
      validation_records: [{ txt_name: "_acme-challenge.shop.acme.example", txt_value: "cert-1" }],
    },
    ownership_verification: {
      type: "txt",
      name: "_cf-custom-hostname.shop.acme.example",
      value: "own-1",
    },
    custom_metadata: { scope: scopeId },
  },
};

describe(CloudflareCustomHostnamesDriver, () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("refuses to start without a zone and a token", () => {
    expect(() => new CloudflareCustomHostnamesDriver(buildConfig(CustomHostnamesConfig))).toThrow(
      TypeError,
    );
  });

  it("creates a hostname with a TXT-validated certificate under the bearer token", async () => {
    const { hostnames, sent } = driverWith([[201, pending]]);

    const created = await hostnames.create({ hostname: "shop.acme.example", scopeId });

    expect(sent[0]).toMatchObject({
      url: "https://api.cloudflare.com/client/v4/zones/zone1/custom_hostnames",
      method: "POST",
    });
    expect(sent[0]?.headers["authorization"]).toBe("Bearer cf_token_1");
    expect(JSON.parse(sent[0]?.body ?? "{}")).toEqual({
      hostname: "shop.acme.example",
      ssl: { method: "txt", type: "dv", settings: { min_tls_version: "1.3" } },
      custom_metadata: { scope: scopeId },
    });
    expect(created).toEqual({
      id: "ch1",
      hostname: "shop.acme.example",
      scopeId,
      state: CustomHostnameState.PendingOwnership,
      records: [
        { purpose: "ownership", name: "_cf-custom-hostname.shop.acme.example", value: "own-1" },
        { purpose: "certificate", name: "_acme-challenge.shop.acme.example", value: "cert-1" },
      ],
    });
  });

  it("answers the same scope's hostname on a duplicate and refuses another scope's", async () => {
    const list = { success: true, result: [pending.result] };
    const same = driverWith([
      [409, { success: false }],
      [200, list],
    ]);
    expect((await same.hostnames.create({ hostname: "shop.acme.example", scopeId })).id).toBe(
      "ch1",
    );
    expect(same.sent[1]?.url).toBe(
      "https://api.cloudflare.com/client/v4/zones/zone1/custom_hostnames?hostname=shop.acme.example",
    );

    const other = driverWith([
      [409, { success: false }],
      [200, list],
    ]);
    await expect(
      other.hostnames.create({
        hostname: "shop.acme.example",
        scopeId: "scp_01ja0000000000000000000002",
      }),
    ).rejects.toBeInstanceOf(CustomHostnameTakenError);
  });

  it("reads an active hostname with no records left, and a missing one as undefined", async () => {
    const active = {
      result: {
        ...pending.result,
        status: "active",
        ssl: { status: "active", txt_name: "_acme-challenge.shop.acme.example", txt_value: "x" },
      },
    };
    const { hostnames, sent } = driverWith([
      [200, active],
      [404, { success: false }],
    ]);

    expect(await hostnames.get("ch1")).toMatchObject({
      state: CustomHostnameState.Active,
      records: [],
    });
    expect(await hostnames.get("ch2")).toBeUndefined();
    expect(sent.map((request) => `${request.method} ${request.url}`)).toEqual([
      "GET https://api.cloudflare.com/client/v4/zones/zone1/custom_hostnames/ch1",
      "GET https://api.cloudflare.com/client/v4/zones/zone1/custom_hostnames/ch2",
    ]);
  });

  it("deletes a hostname, and deleting a missing one succeeds", async () => {
    const { hostnames, sent } = driverWith([
      [200, { result: { id: "ch1" } }],
      [404, ""],
    ]);

    await hostnames.remove("ch1");
    await hostnames.remove("ch1");

    expect(sent.map((request) => request.method)).toEqual(["DELETE", "DELETE"]);
  });

  it("turns an outage into a retryable refusal and another 4xx into an error without the token", async () => {
    const down = driverWith([[503, ""], [429, ""], new TypeError("fetch failed"), [403, "denied"]]);

    await expect(down.hostnames.get("ch1")).rejects.toBeInstanceOf(CustomHostnamesUnavailableError);
    await expect(down.hostnames.get("ch1")).rejects.toBeInstanceOf(CustomHostnamesUnavailableError);
    await expect(down.hostnames.get("ch1")).rejects.toBeInstanceOf(CustomHostnamesUnavailableError);
    const failure = await down.hostnames.get("ch1").catch((error: unknown) => error);
    expect(failure).toBeInstanceOf(Error);
    expect(String(failure)).toContain("403");
    expect(String(failure)).not.toContain("cf_token_1");
  });

  it("gives up a call Cloudflare never answers at timeoutSeconds, as CustomHostnamesUnavailableError", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    try {
      let sent = 0;
      // Never answers; rejects as the platform does once outboundFetch aborts the request's signal.
      vi.stubGlobal(
        "fetch",
        (request: Request) =>
          new Promise<Response>((_resolve, reject) => {
            sent += 1;
            request.signal.addEventListener("abort", () => reject(request.signal.reason), {
              once: true,
            });
          }),
      );
      const config = buildConfig(CustomHostnamesConfig, {
        values: { driver: "cloudflare", zoneId: "zone1", timeoutSeconds: 4 },
        secrets: new TokenSecrets(),
      });
      const refused = new CloudflareCustomHostnamesDriver(config)
        .get("ch_1")
        .catch((error: unknown) => error);
      let settled = false;
      void refused.then(() => {
        settled = true;
      });
      await vi.advanceTimersByTimeAsync(3999);
      expect(settled).toBe(false);
      await vi.advanceTimersByTimeAsync(1);
      const error = await refused;
      expect(error).toBeInstanceOf(CustomHostnamesUnavailableError);
      expect(isRefusal((error as Error).cause, RequestTimedOutError)).toBe(true);
      expect(sent).toBe(1);
    } finally {
      vi.useRealTimers();
    }
  });
});
