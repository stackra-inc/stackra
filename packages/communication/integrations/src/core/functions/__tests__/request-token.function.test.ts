/**
 * Stackra file contract:
 * Purpose: unit tests of `requestToken`: a grant authenticates the client with Basic or form fields and returns the
 *          tokens with their expiry; a refused grant is `ProviderRefusedError` with the OAuth code; a failed endpoint
 *          or an answer without a token is `ProviderUnavailableError`, with no token in either; an endpoint that never
 *          answers is given up at the request's `timeout` (the auth-path 5 seconds when none is given).
 * Boundary: test only; the global `fetch` `outboundFetch` sends through is stubbed (one `Request` per call) and the
 *           timeout runs on fake timers.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0308 (rules 6, 7 and 20); RFC 6749; ADR 0260 (amendment
 *                     2026-12-09, STA-3923).
 */
import { Duration } from "@stackra/contracts";
import { isRefusal } from "@stackra/errors";
import { afterEach, describe, expect, it } from "@stackra/testing";
import { OUTBOUND_DEFAULTS, RequestTimedOutError } from "@stackra/transport";
import { vi } from "vitest";

import { ProviderRefusedError } from "#core/errors/provider-refused.error";
import { ProviderUnavailableError } from "#core/errors/provider-unavailable.error";
import { requestToken } from "#core/functions/request-token.function";

const NOW = new Date("2026-10-24T09:00:00Z");

const REQUEST = {
  url: "https://auth.provider.example/token",
  form: { grant_type: "client_credentials", scope: "mail.send" },
  clientId: "client-1",
  clientSecret: "secret-1",
  authentication: "basic",
  provider: "provider",
  now: NOW,
} as const;

/**
 * Stubs `fetch` with one answer and returns the mock; `outboundFetch` sends one `Request`, which the stub hands the mock
 * as its URL and an init (headers, the body as text), so each call reads as `[url, init]`.
 */
function answerWith(response: Response | Error) {
  const fetchMock = vi.fn(async (_url: string, _init: RequestInit) => {
    if (response instanceof Error) throw response;
    return response;
  });
  vi.stubGlobal("fetch", async (request: Request) =>
    fetchMock(request.url, {
      method: request.method,
      headers: request.headers,
      body: await request.text(),
    }),
  );
  return fetchMock;
}

/** Stubs `fetch` with an endpoint that never answers and rejects, as the platform does, once its signal aborts. */
function hang() {
  vi.stubGlobal(
    "fetch",
    (request: Request) =>
      new Promise<Response>((_resolve, reject) => {
        request.signal.addEventListener("abort", () => reject(request.signal.reason), {
          once: true,
        });
      }),
  );
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe("requestToken", () => {
  it("authenticates with Basic and returns the tokens with their expiry", async () => {
    const fetchMock = answerWith(
      Response.json({
        access_token: "at-1",
        refresh_token: "rt-1",
        expires_in: 3600,
        token_type: "Bearer",
      }),
    );
    await expect(requestToken(REQUEST)).resolves.toEqual({
      accessToken: "at-1",
      refreshToken: "rt-1",
      expiresAt: new Date("2026-10-24T10:00:00Z"),
    });
    const init = fetchMock.mock.calls[0]?.[1];
    expect(new Headers(init?.headers).get("authorization")).toBe(
      `Basic ${btoa("client-1:secret-1")}`,
    );
    expect(String(init?.body)).toBe("grant_type=client_credentials&scope=mail.send");
  });

  it("exchanges an authorization code with the endpoint and client as data", async () => {
    const fetchMock = answerWith(Response.json({ access_token: "at-3", refresh_token: "rt-3" }));
    await expect(
      requestToken({
        ...REQUEST,
        form: {
          grant_type: "authorization_code",
          code: "code-1",
          redirect_uri: "https://app.example/cb",
        },
        authentication: "body",
      }),
    ).resolves.toEqual({ accessToken: "at-3", refreshToken: "rt-3" });
    const body = new URLSearchParams(String(fetchMock.mock.calls[0]?.[1].body));
    expect(body.get("grant_type")).toBe("authorization_code");
    expect(body.get("code")).toBe("code-1");
    expect(body.get("client_secret")).toBe("secret-1");
  });

  it("sends a public client's id as a form field", async () => {
    const fetchMock = answerWith(Response.json({ access_token: "at-2" }));
    await expect(requestToken({ ...REQUEST, clientSecret: undefined })).resolves.toEqual({
      accessToken: "at-2",
    });
    expect(String(fetchMock.mock.calls[0]?.[1].body)).toContain("client_id=client-1");
  });

  it("refuses a refused grant with its OAuth code", async () => {
    answerWith(
      Response.json({ error: "invalid_grant", error_description: "expired" }, { status: 400 }),
    );
    const refused = await requestToken(REQUEST).catch((error: unknown) => error);
    expect(ProviderRefusedError.is(refused, { status: 400, code: "invalid_grant" })).toBe(true);
  });

  it("is unavailable on no answer, a 5xx or an answer without a token", async () => {
    answerWith(new TypeError("fetch failed"));
    await expect(requestToken(REQUEST)).rejects.toBeInstanceOf(ProviderUnavailableError);
    answerWith(new Response("down", { status: 503 }));
    await expect(requestToken(REQUEST)).rejects.toBeInstanceOf(ProviderUnavailableError);
    answerWith(Response.json({ token_type: "Bearer" }));
    await expect(requestToken(REQUEST)).rejects.toBeInstanceOf(ProviderUnavailableError);
  });

  it("redacts an error code that echoes the client secret or a grant's token", async () => {
    answerWith(Response.json({ error: "bad_secret-1" }, { status: 401 }));
    const secret = await requestToken(REQUEST).catch((error: unknown) => error);
    expect(ProviderRefusedError.is(secret, { status: 401, code: "[redacted]" })).toBe(true);
    answerWith(Response.json({ error: "rt_5c0a77" }, { status: 400 }));
    const refresh = await requestToken({
      ...REQUEST,
      form: { grant_type: "refresh_token", refresh_token: "rt_5c0a77" },
    }).catch((error: unknown) => error);
    expect(ProviderRefusedError.is(refresh, { status: 400, code: "[redacted]" })).toBe(true);
  });

  it("gives up an endpoint that never answers at the request's timeout, 5 seconds by default", async () => {
    vi.useFakeTimers();
    for (const [timeout, wait] of [
      [Duration.seconds(2), 2000],
      [undefined, Duration.toMilliseconds(OUTBOUND_DEFAULTS.authTimeout)],
    ] as const) {
      hang();
      const pending = requestToken({
        ...REQUEST,
        ...(timeout === undefined ? {} : { timeout }),
      }).catch((error: unknown) => error);
      let settled = false;
      void pending.then(() => {
        settled = true;
      });
      await vi.advanceTimersByTimeAsync(wait - 1);
      expect(settled).toBe(false);
      await vi.advanceTimersByTimeAsync(1);
      const refused = await pending;
      expect(refused).toBeInstanceOf(ProviderUnavailableError);
      expect(isRefusal((refused as Error).cause, RequestTimedOutError)).toBe(true);
    }
  });
});
