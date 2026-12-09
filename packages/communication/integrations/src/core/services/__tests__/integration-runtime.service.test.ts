/**
 * Stackra file contract:
 * Purpose: unit tests of `IntegrationRuntime`: a client credentials token is fetched once for concurrent calls and
 *          reused until it nears expiry; an authorization code connection's expired token is refreshed once and an
 *          unrotated refresh token kept; revocation posts the refresh token and forgets the tokens; a JWT bearer
 *          integration trades a signed assertion (scope, audience, no client credentials) for a cached token; one
 *          integration instance is built per class with this runtime; each Integration and origin gets one circuit
 *          breaker (5 failures, 30 s by default, its own when stated, none when turned off) shared by every connection,
 *          one per connection when it keys the circuit `by` credential, and a bulkhead when it states `concurrency`
 *          (STA-1467); a token endpoint that never answers is given up at the Integration's `auth.tokenTimeout`
 *          (ADR 0260 amendment 2026-12-09) as `ProviderUnavailableError`, for a grant and for a revoke.
 * Boundary: test only; `fetch` is stubbed per URL, the clock is a mutable stand-in and the buckets are the memory driver
 *           of `@stackra/actions`.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0308 (rules 6, 7, 12, 13 and 20); STA-1467; ADR 0260
 *                     (amendment 2026-12-09, STA-3923).
 */
import { MemoryRateLimitStoreDriver } from "@stackra/actions";
import { SecretStore } from "@stackra/config/contracts";
import { Clock, Duration } from "@stackra/contracts";
import { isRefusal } from "@stackra/errors";
import { afterEach, describe, expect, it } from "@stackra/testing";
import { RequestTimedOutError } from "@stackra/transport";
import { vi } from "vitest";

import { Connection } from "#core/bases/connection.base";
import { Integration } from "#core/bases/integration.base";
import { AuthType } from "#core/enums/auth-type.enum";
import { ConnectionLevel } from "#core/enums/connection-level.enum";
import { IntegrationCategory } from "#core/enums/integration-category.enum";
import { RateLimitScope } from "#core/enums/rate-limit-scope.enum";
import { ProviderRefusedError } from "#core/errors/provider-refused.error";
import { ProviderUnavailableError } from "#core/errors/provider-unavailable.error";
import { encodeBase64 } from "#core/functions/encode-base64.function";
import { hydrateConnection } from "#core/functions/hydrate-connection.function";
import { IntegrationRuntime } from "#core/services/integration-runtime.service";
import type { OAuthTokens } from "#core/types/oauth-tokens.type";
import { ConnectedAccount } from "#core/values/connected-account.value";

/** No secrets: the fixtures carry plain values. */
class EmptySecretStore extends SecretStore {
  get(): string | undefined {
    return undefined;
  }
}

/** A clock the test moves. */
class MovableClock extends Clock {
  at = new Date("2026-10-24T09:00:00Z").getTime();

  now(): Date {
    return new Date(this.at);
  }
}

class ServiceIntegration extends Integration({
  provider: "service",
  category: IntegrationCategory.Other,
  levels: [],
  auth: {
    type: AuthType.OAuth2ClientCredentials,
    tokenUrl: "https://auth.service.example/token",
    clientId: "{clientId}",
    clientSecret: "{clientSecret}",
    scopes: ["read"],
  },
  baseUrl: "https://api.service.example",
}) {
  clientId = "client";

  clientSecret = "secret";
}

class CalendarIntegration extends Integration({
  provider: "calendar",
  category: IntegrationCategory.Calendar,
  levels: [ConnectionLevel.User],
  auth: {
    type: AuthType.OAuth2Code,
    authorizeUrl: "https://auth.calendar.example/authorize",
    tokenUrl: "https://auth.calendar.example/token",
    revokeUrl: "https://auth.calendar.example/revoke",
    clientId: "{clientId}",
    scopes: ["calendar.read"],
  },
  baseUrl: "https://api.calendar.example",
}) {
  clientId = "public-client";
}

/** The service account's PEM key, made before the integration is built. */
let serviceAccountKey = "";

class GoogleIntegration extends Integration({
  provider: "google",
  category: IntegrationCategory.Other,
  levels: [],
  auth: {
    type: AuthType.OAuth2JwtBearer,
    tokenUrl: "https://oauth2.google.example/token",
    key: "{privateKey}",
    keyId: "{privateKeyId}",
    issuer: "{clientEmail}",
    scopes: ["wallet.issuer"],
  },
  baseUrl: "https://api.google.example",
}) {
  privateKey = serviceAccountKey;

  privateKeyId = "kid-1";

  clientEmail = "svc@project.example";
}

class CalendarConnection extends Connection<CalendarIntegration> {
  async check(): Promise<ConnectedAccount> {
    return ConnectedAccount.create({ id: "me" });
  }
}

/** A runtime over a movable clock. */
function setup() {
  const clock = new MovableClock();
  return {
    clock,
    runtime: new IntegrationRuntime(
      new EmptySecretStore(),
      new MemoryRateLimitStoreDriver(),
      clock,
    ),
  };
}

/**
 * Stubs `fetch`: token and revoke endpoints answer `tokens`, the API answers `{}`. `outboundFetch` sends one `Request`;
 * the stub hands the mock its URL and an init (headers, the body as text), so each call reads as `[url, init]`.
 */
function stubProvider(tokens: () => Record<string, unknown>) {
  const fetchMock = vi.fn(async (url: string | URL, _init: RequestInit) =>
    String(url).includes("/token") || String(url).includes("/revoke")
      ? Response.json(tokens())
      : Response.json({}),
  );
  vi.stubGlobal("fetch", async (request: Request) => {
    const body = request.body === null ? undefined : await request.text();
    return fetchMock(request.url, {
      method: request.method,
      headers: request.headers,
      ...(body === undefined ? {} : { body }),
    });
  });
  const callsTo = (path: string) =>
    fetchMock.mock.calls.filter(([url]) => String(url).includes(path));
  return { fetchMock, callsTo };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

/** The JSON of one base64url JWT segment. */
const decode = (part: string) =>
  JSON.parse(atob(part.replaceAll("-", "+").replaceAll("_", "/"))) as Record<string, unknown>;

describe("IntegrationRuntime", () => {
  it("fetches a client credentials token once for concurrent calls and reuses it", async () => {
    const { runtime, clock } = setup();
    let issued = 0;
    const { callsTo, fetchMock } = stubProvider(() => ({
      access_token: `at-${++issued}`,
      expires_in: 3600,
    }));
    const api = runtime.client(runtime.integration(ServiceIntegration));
    await Promise.all([api.get("/a"), api.get("/b"), api.get("/c")]);
    expect(callsTo("/token")).toHaveLength(1);
    expect(new Headers(callsTo("api.service")[2]?.[1].headers).get("authorization")).toBe(
      "Bearer at-1",
    );
    expect(String(callsTo("/token")[0]?.[1].body)).toBe("grant_type=client_credentials&scope=read");

    clock.at += 3_600_000 - 30_000; // inside the 60 s refresh buffer
    await api.get("/d");
    expect(callsTo("/token")).toHaveLength(2);
    expect(new Headers(fetchMock.mock.calls.at(-1)?.[1].headers).get("authorization")).toBe(
      "Bearer at-2",
    );
  });

  it("refreshes an expired authorization code token once and keeps an unrotated refresh token", async () => {
    const { runtime, clock } = setup();
    const { callsTo } = stubProvider(() => ({ access_token: "at-new", expires_in: 3600 }));
    const integration = runtime.integration(CalendarIntegration);
    const stored: OAuthTokens = {
      accessToken: "at-old",
      refreshToken: "rt-1",
      expiresAt: new Date(clock.at - 1000),
    };
    const connection = hydrateConnection(
      CalendarConnection,
      { id: "conn_00000000000000000000000001", fields: {}, secrets: {} },
      (built) => runtime.client(integration, built, stored),
    );
    await Promise.all([connection.api.get("/events"), connection.api.get("/calendars")]);
    expect(callsTo("/token")).toHaveLength(1);
    expect(String(callsTo("/token")[0]?.[1].body)).toBe(
      "grant_type=refresh_token&refresh_token=rt-1&client_id=public-client",
    );

    await runtime.revoke(integration, connection);
    expect(String(callsTo("/revoke")[0]?.[1].body)).toBe(
      "token=rt-1&token_type_hint=refresh_token&client_id=public-client",
    );
  });

  it("gives up a token endpoint that never answers at the Integration's tokenTimeout, for a grant and a revoke", async () => {
    class SlowTokenIntegration extends Integration({
      provider: "slow_token",
      category: IntegrationCategory.Calendar,
      levels: [ConnectionLevel.User],
      auth: {
        type: AuthType.OAuth2Code,
        authorizeUrl: "https://auth.slow.example/authorize",
        tokenUrl: "https://auth.slow.example/token",
        revokeUrl: "https://auth.slow.example/revoke",
        clientId: "public-client",
        scopes: ["read"],
        tokenTimeout: Duration.seconds(2),
      },
      baseUrl: "https://api.slow.example",
    }) {}
    class SlowTokenConnection extends Connection<SlowTokenIntegration> {
      async check(): Promise<ConnectedAccount> {
        return ConnectedAccount.create({ id: "me" });
      }
    }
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
      const { runtime, clock } = setup();
      const integration = runtime.integration(SlowTokenIntegration);
      const stored: OAuthTokens = {
        accessToken: "at-old",
        refreshToken: "rt-1",
        expiresAt: new Date(clock.at - 1000),
      };
      const connection = hydrateConnection(
        SlowTokenConnection,
        { id: "conn_00000000000000000000000009", fields: {}, secrets: {} },
        (built) => runtime.client(integration, built, stored),
      );
      const refresh = connection.api.get("/events").catch((error: unknown) => error);
      await vi.advanceTimersByTimeAsync(1999);
      expect(sent).toBe(1);
      await vi.advanceTimersByTimeAsync(1);
      const refused = await refresh;
      expect(refused).toBeInstanceOf(ProviderUnavailableError);
      expect(isRefusal((refused as Error).cause, RequestTimedOutError)).toBe(true);
      // A POST without an idempotency key is sent once.
      expect(sent).toBe(1);

      const revoke = runtime.revoke(integration, connection).catch((error: unknown) => error);
      await vi.advanceTimersByTimeAsync(2000);
      const failed = await revoke;
      expect(failed).toBeInstanceOf(ProviderUnavailableError);
      expect(isRefusal((failed as Error).cause, RequestTimedOutError)).toBe(true);
      expect(sent).toBe(2);
    } finally {
      vi.useRealTimers();
    }
  });

  it("asks for a new grant when no refresh token is left", async () => {
    const { runtime, clock } = setup();
    stubProvider(() => ({}));
    const integration = runtime.integration(CalendarIntegration);
    const connection = hydrateConnection(
      CalendarConnection,
      { id: "conn_00000000000000000000000002", fields: {}, secrets: {} },
      (built) =>
        runtime.client(integration, built, { accessToken: "at", expiresAt: new Date(clock.at) }),
    );
    const refused = await connection.api.get("/events").catch((error: unknown) => error);
    expect(ProviderRefusedError.is(refused, { code: "invalid_grant" })).toBe(true);
  });

  it("builds one integration instance per class, with itself as its runtime", () => {
    const { runtime } = setup();
    const first = runtime.integration(ServiceIntegration);
    expect(runtime.integration(ServiceIntegration)).toBe(first);
    expect(first).toBeInstanceOf(ServiceIntegration);
    expect(first.api).toBe(first.api);
  });

  it("trades a signed JWT bearer assertion for a token and caches it", async () => {
    const pair = await crypto.subtle.generateKey(
      {
        name: "RSASSA-PKCS1-v1_5",
        modulusLength: 2048,
        publicExponent: new Uint8Array([1, 0, 1]),
        hash: "SHA-256",
      },
      true,
      ["sign", "verify"],
    );
    const der = new Uint8Array(await crypto.subtle.exportKey("pkcs8", pair.privateKey));
    serviceAccountKey = `-----BEGIN PRIVATE KEY-----\n${encodeBase64(der)}\n-----END PRIVATE KEY-----\n`;
    const { runtime } = setup();
    const { callsTo } = stubProvider(() => ({ access_token: "ya29", expires_in: 3600 }));
    const api = runtime.client(runtime.integration(GoogleIntegration));
    await Promise.all([api.get("/a"), api.get("/b")]);
    expect(callsTo("/token")).toHaveLength(1);
    const form = new URLSearchParams(String(callsTo("/token")[0]?.[1].body));
    expect(form.get("grant_type")).toBe("urn:ietf:params:oauth:grant-type:jwt-bearer");
    expect(form.has("client_id")).toBe(false);
    const [header = "", claims = ""] = (form.get("assertion") ?? "").split(".");
    expect(decode(header)).toMatchObject({ alg: "RS256", kid: "kid-1" });
    expect(decode(claims)).toMatchObject({
      iss: "svc@project.example",
      aud: "https://oauth2.google.example/token",
      scope: "wallet.issuer",
    });
    expect(new Headers(callsTo("api.google")[1]?.[1].headers).get("authorization")).toBe(
      "Bearer ya29",
    );
  });
});

/** A runtime with no secrets, an in-memory rate-limit store and `clock`. */
const runtimeOf = (clock = new MovableClock()) =>
  new IntegrationRuntime(new EmptySecretStore(), new MemoryRateLimitStoreDriver(), clock);

describe("IntegrationRuntime circuit breakers and bulkheads (STA-1467)", () => {
  /** The common description of the guarded integrations: no auth, no retries. */
  const PLAIN = {
    category: IntegrationCategory.Other,
    levels: [ConnectionLevel.Scope],
    auth: { type: AuthType.None },
    retry: { attempts: 1 },
  } as const;

  class StatusIntegration extends Integration({
    ...PLAIN,
    provider: "status",
    baseUrl: "https://{host}",
  }) {
    host = "eu.status.example";
  }

  class OpenIntegration extends Integration({
    ...PLAIN,
    provider: "open",
    baseUrl: "https://api.open.example",
    circuitBreaker: false,
  }) {}

  class TunedIntegration extends Integration({
    ...PLAIN,
    provider: "tuned",
    baseUrl: "https://api.tuned.example",
    circuitBreaker: { failureThreshold: 2, cooldown: Duration.seconds(5) },
    concurrency: { limit: 1 },
  }) {}

  class RegionConnection extends Connection<StatusIntegration> {
    host?: string;

    async check(): Promise<ConnectedAccount> {
      return ConnectedAccount.create({ id: "status" });
    }
  }

  /** The client of `connection id` on `host`, through `runtime`. */
  function regionClient(runtime: IntegrationRuntime, id: `conn_${string}`, host: string) {
    const integration = runtime.integration(StatusIntegration);
    return hydrateConnection(RegionConnection, { id, fields: { host }, secrets: {} }, (built) =>
      runtime.client(integration, built),
    ).api;
  }

  it("opens one circuit per origin after 5 failures in a row by default, shared by every connection", async () => {
    const fetchMock = vi.fn(async () => new Response("{}", { status: 503 }));
    vi.stubGlobal("fetch", fetchMock);
    const clock = new MovableClock();
    const runtime = runtimeOf(clock);
    for (const id of [
      "conn_00000000000000000000000001",
      "conn_00000000000000000000000002",
      "conn_00000000000000000000000003",
      "conn_00000000000000000000000004",
      "conn_00000000000000000000000005",
    ] as const)
      await expect(
        regionClient(runtime, id, "eu.status.example").get("/health"),
      ).rejects.toMatchObject({ status: 503 });
    expect(fetchMock).toHaveBeenCalledTimes(5);
    await expect(
      regionClient(runtime, "conn_00000000000000000000000006", "eu.status.example").get("/health"),
    ).rejects.toMatchObject({ reason: "circuit_open", retryAfterMs: 30_000 });
    expect(fetchMock).toHaveBeenCalledTimes(5);
    // Another origin of the same Integration (another region) keeps its own circuit.
    await expect(
      regionClient(runtime, "conn_00000000000000000000000007", "us.status.example").get("/health"),
    ).rejects.toMatchObject({ status: 503 });
    expect(fetchMock).toHaveBeenCalledTimes(6);
    // After the cooldown one trial call goes; it works, so the circuit closes.
    clock.at += 30_000;
    fetchMock.mockImplementation(async () => new Response('{"ok":true}', { status: 200 }));
    await expect(
      regionClient(runtime, "conn_00000000000000000000000001", "eu.status.example").get("/health"),
    ).resolves.toEqual({ ok: true });
  });

  it("keeps one circuit per connection for an Integration that keys it by credential", async () => {
    class AccountIntegration extends Integration({
      ...PLAIN,
      provider: "account",
      baseUrl: "https://api.account.example",
      circuitBreaker: { failureThreshold: 1, by: RateLimitScope.Credential },
    }) {}
    class AccountConnection extends Connection<AccountIntegration> {
      async check(): Promise<ConnectedAccount> {
        return ConnectedAccount.create({ id: "account" });
      }
    }
    const fetchMock = vi.fn(async () => new Response("{}", { status: 503 }));
    vi.stubGlobal("fetch", fetchMock);
    const runtime = runtimeOf();
    const integration = runtime.integration(AccountIntegration);
    const clientOf = (id: `conn_${string}`) =>
      hydrateConnection(AccountConnection, { id, fields: {}, secrets: {} }, (built) =>
        runtime.client(integration, built),
      ).api;
    const failing = clientOf("conn_00000000000000000000000001");
    await expect(failing.get("/health")).rejects.toMatchObject({ status: 503 });
    await expect(failing.get("/health")).rejects.toMatchObject({ reason: "circuit_open" });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    // Another tenant's connection, and the platform's own credentials, are not shed by the first one's failures.
    fetchMock.mockImplementation(async () => new Response('{"ok":true}', { status: 200 }));
    await expect(clientOf("conn_00000000000000000000000002").get("/health")).resolves.toEqual({
      ok: true,
    });
    await expect(runtime.client(integration).get("/health")).resolves.toEqual({ ok: true });
    // The same connection through a new client still finds its own open circuit.
    await expect(clientOf("conn_00000000000000000000000001").get("/health")).rejects.toMatchObject({
      reason: "circuit_open",
    });
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it("keeps no circuit for an Integration that turns it off", async () => {
    const fetchMock = vi.fn(async () => new Response("{}", { status: 503 }));
    vi.stubGlobal("fetch", fetchMock);
    const runtime = runtimeOf();
    const api = runtime.client(runtime.integration(OpenIntegration));
    for (let call = 0; call < 7; call += 1)
      await expect(api.get("/health")).rejects.toMatchObject({ status: 503 });
    expect(fetchMock).toHaveBeenCalledTimes(7);
  });

  it("takes an Integration's own threshold and cooldown, and its concurrency bulkhead", async () => {
    const gate: { answer?: (response: Response) => void } = {};
    const fetchMock = vi.fn(
      () =>
        new Promise<Response>((resolve) => {
          gate.answer = resolve;
        }),
    );
    vi.stubGlobal("fetch", fetchMock);
    const clock = new MovableClock();
    const runtime = runtimeOf(clock);
    const integration = runtime.integration(TunedIntegration);
    const slow = runtime.client(integration).get("/health");
    await vi.waitFor(() => expect(gate.answer).toBeDefined());
    await expect(runtime.client(integration).get("/health")).rejects.toMatchObject({
      reason: "bulkhead_full",
    });
    gate.answer?.(new Response("{}", { status: 500 }));
    await expect(slow).rejects.toMatchObject({ status: 500 });
    fetchMock.mockImplementation(async () => new Response("{}", { status: 500 }));
    await expect(runtime.client(integration).get("/health")).rejects.toMatchObject({
      status: 500,
    });
    await expect(runtime.client(integration).get("/health")).rejects.toMatchObject({
      reason: "circuit_open",
      retryAfterMs: 5000,
    });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});
