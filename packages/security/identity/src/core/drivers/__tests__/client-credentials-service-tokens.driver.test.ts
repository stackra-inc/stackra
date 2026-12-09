/**
 * Stackra file contract:
 * Purpose: unit tests of `ClientCredentialsServiceTokensDriver` against a fake token endpoint: it is the `ServiceTokens`
 *          port; it asks for the audience's project scope with the client-credentials grant and HTTP Basic client
 *          authentication from the secret store's credentials (form-encoded, so a `:` in the secret survives); it
 *          reuses a token until the skew before expiry; an issuer refusal is `ServiceTokenRefusedError` and an outage
 *          `ServiceTokenUnavailableError`, neither carrying the secret or a token; a missing or unreadable secret and a
 *          missing issuer fail before any request, naming only the setting; an audience that is not a project id is
 *          refused; an issuer that never answers is given up at `timeoutSeconds` as `ServiceTokenUnavailableError`
 *          (`outboundFetch`, ADR 0260 amendment 2026-12-09).
 * Boundary: test only; the credentials are made up here, `fetch` is stubbed (one `Request` per call, as `outboundFetch`
 *           sends it), the clock is fixed and moved by hand, and the timeout runs on fake timers.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0209 (decision 3); RFC 6749 (sections 2.3.1 and 4.4); STA-3567; ADR 0260
 *                     (amendment 2026-12-09, STA-3923).
 */
import { inspect } from "node:util";

import { buildConfig, MemorySecretStoreDriver } from "@stackra/config";
import { Driver } from "@stackra/container";
import { Clock } from "@stackra/contracts";
import { isRefusal } from "@stackra/errors";
import { afterEach, describe, expect, it } from "@stackra/testing";
import { vi } from "vitest";

import { ServiceTokensConfig } from "#config/service-tokens.config";
import { ServiceTokens } from "#contracts/index";
import { ClientCredentialsServiceTokensDriver } from "#core/drivers/client-credentials-service-tokens.driver";
import { ServiceTokenRefusedError } from "#core/errors/service-token-refused.error";
import { ServiceTokenUnavailableError } from "#core/errors/service-token-unavailable.error";

const ISSUER = "https://id.example.test";
const PAY_PROJECT = "312909075212460003";
const CLIENT_ID = "svc-pay-payments";
const CLIENT_SECRET = "throwaway-secret:with+symbols";
const CREDENTIALS = JSON.stringify({ clientId: CLIENT_ID, clientSecret: CLIENT_SECRET });

/** A clock the tests move by hand. */
class HandClock extends Driver(Clock) {
  at = new Date("2026-12-07T10:00:00Z");

  now(): Date {
    return new Date(this.at);
  }

  /** Moves the clock on by `seconds`. */
  pass(seconds: number): void {
    this.at = new Date(this.at.getTime() + seconds * 1000);
  }
}

/** What the fake token endpoint saw. */
interface Endpoint {
  readonly requests: URLSearchParams[];
  readonly authorizations: (string | null)[];
}

/** Hands `outboundFetch`'s one `Request` to `stub` as a URL and an init (method, headers, the body as text). */
function asRequestFetch(
  stub: (url: string, init: RequestInit) => Promise<Response>,
): (request: Request) => Promise<Response> {
  return async (request) => {
    const body = request.body === null ? undefined : await request.text();
    return stub(request.url, {
      method: request.method,
      headers: request.headers,
      ...(body === undefined ? {} : { body }),
    });
  };
}

/** Stubs a global `fetch` that never answers and rejects, as the platform does, once its signal aborts; counts sends. */
function stubHangingFetch(): { readonly sent: () => number } {
  let sent = 0;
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
  return { sent: () => sent };
}

/** Stubs `fetch` as the issuer's token endpoint, answering `answer` (a token per request by default). */
function tokenEndpoint(
  answer: (count: number) => Promise<Response> | Response = (count) =>
    Response.json({ access_token: `throwaway-token-${count}`, expires_in: 3600 }),
): Endpoint {
  const endpoint: Endpoint = { requests: [], authorizations: [] };
  vi.stubGlobal(
    "fetch",
    asRequestFetch(async (_url: string, init: RequestInit) => {
      endpoint.requests.push(new URLSearchParams(String(init.body)));
      endpoint.authorizations.push(new Headers(init.headers).get("authorization"));
      return answer(endpoint.requests.length);
    }),
  );
  return endpoint;
}

/** A driver over the made-up credentials, or over `secret` when given (null: no secret set). */
function driverOf(options: { secret?: string | null; issuer?: string } = {}) {
  const config = buildConfig(ServiceTokensConfig, {
    values: { driver: "client_credentials", issuer: options.issuer ?? ISSUER, skewSeconds: 60 },
  });
  const secrets = new MemorySecretStoreDriver();
  if (options.secret !== null)
    secrets.set("IDENTITY_SERVICE_CLIENT_CREDENTIALS", options.secret ?? CREDENTIALS);
  const clock = new HandClock();
  return { clock, driver: new ClientCredentialsServiceTokensDriver(config, secrets, clock) };
}

/** Expects `error` to name no secret or token, also through its cause. */
function expectNoSecret(error: unknown): void {
  const text = inspect(error, { depth: 6, showHidden: true }) + JSON.stringify(error);
  for (const secret of [CLIENT_SECRET, CREDENTIALS, "throwaway-token", "throwaway-secret"])
    expect(text).not.toContain(secret);
}

describe(ClientCredentialsServiceTokensDriver, () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("is the ServiceTokens port", () => {
    expect(driverOf().driver).toBeInstanceOf(ServiceTokens);
  });

  it("asks for the audience's project scope with the client-credentials grant and Basic authentication", async () => {
    const endpoint = tokenEndpoint();
    const { driver } = driverOf();
    expect(await driver.for(PAY_PROJECT)).toBe("throwaway-token-1");
    const [request] = endpoint.requests;
    expect(request?.get("grant_type")).toBe("client_credentials");
    expect(request?.get("scope")).toBe(`openid urn:zitadel:iam:org:project:id:${PAY_PROJECT}:aud`);
    expect(request?.has("client_secret")).toBe(false);
    const basic = endpoint.authorizations[0] ?? "";
    expect(basic.startsWith("Basic ")).toBe(true);
    const [id, secret] = atob(basic.slice(6)).split(":");
    expect(decodeURIComponent(id ?? "")).toBe(CLIENT_ID);
    expect(decodeURIComponent(secret ?? "")).toBe(CLIENT_SECRET);
  });

  it("reuses a token until the skew before expiry, then renews it", async () => {
    const endpoint = tokenEndpoint();
    const { driver, clock } = driverOf();
    expect(await driver.for(PAY_PROJECT)).toBe("throwaway-token-1");
    clock.pass(3600 - 61);
    expect(await driver.for(PAY_PROJECT)).toBe("throwaway-token-1");
    clock.pass(1);
    expect(await driver.for(PAY_PROJECT)).toBe("throwaway-token-2");
    expect(endpoint.requests).toHaveLength(2);
  });

  it("answers a refusal with ServiceTokenRefusedError and an outage with ServiceTokenUnavailableError", async () => {
    tokenEndpoint(() => Response.json({ error: "invalid_client" }, { status: 401 }));
    const refusal = await driverOf()
      .driver.for(PAY_PROJECT)
      .catch((error: unknown) => error);
    expect(isRefusal(refusal, ServiceTokenRefusedError)).toBe(true);
    expectNoSecret(refusal);
    tokenEndpoint(() => new Response("down", { status: 503 }));
    const outage = await driverOf()
      .driver.for(PAY_PROJECT)
      .catch((error: unknown) => error);
    expect(isRefusal(outage, ServiceTokenUnavailableError)).toBe(true);
    expectNoSecret(outage);
  });

  it("fails before any request on a missing or unreadable secret or no issuer, naming only the setting", async () => {
    const endpoint = tokenEndpoint();
    for (const [options, message] of [
      [{ secret: null }, /IDENTITY_SERVICE_CLIENT_CREDENTIALS is not set/],
      [{ secret: "{throwaway-secret" }, /is not client credentials/],
      [{ secret: JSON.stringify({ clientId: CLIENT_ID }) }, /is not client credentials/],
      [{ issuer: "" }, /ServiceTokensConfig.issuer is not set/],
    ] as const) {
      const failure = await driverOf(options)
        .driver.for(PAY_PROJECT)
        .catch((error: unknown) => error);
      expect(String((failure as Error).message)).toMatch(message);
      expectNoSecret(failure);
    }
    expect(endpoint.requests).toHaveLength(0);
  });

  it("refuses an audience that is not a project id, so nothing reaches the scope", async () => {
    const endpoint = tokenEndpoint();
    await expect(
      driverOf().driver.for("1 urn:zitadel:iam:org:project:id:zitadel:aud"),
    ).rejects.toThrow(TypeError);
    expect(endpoint.requests).toHaveLength(0);
  });

  it("gives up an issuer that never answers at timeoutSeconds, as ServiceTokenUnavailableError", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    try {
      const hanging = stubHangingFetch();
      const refused = driverOf()
        .driver.for(PAY_PROJECT)
        .catch((error: unknown) => error);
      let settled = false;
      void refused.then(() => {
        settled = true;
      });
      // ServiceTokensConfig.timeoutSeconds is 10 by default.
      await vi.advanceTimersByTimeAsync(9999);
      expect(settled).toBe(false);
      await vi.advanceTimersByTimeAsync(1);
      expect(isRefusal(await refused, ServiceTokenUnavailableError)).toBe(true);
      // A POST is sent once.
      expect(hanging.sent()).toBe(1);
    } finally {
      vi.useRealTimers();
    }
  });
});
