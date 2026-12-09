/**
 * Stackra file contract:
 * Purpose: unit tests of `jwksKeySource`: it follows the discovery document to the key set, serves a known `kid` from
 *          the cache, refetches once for an unknown `kid` (and not again inside the refetch window), refetches after
 *          the cache time, throws on a failing answer (`upstream_failed`) or a discovery document that names another
 *          issuer, and refuses a hanging issuer with `RequestTimedOutError` at the configured timeout.
 * Boundary: test only; a recording terminal fetch (one `Request` per call, as `outboundFetch` sends it) and a mocked
 *           clock, so nothing reaches the network.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0269; ADR 0206 (decision 8); ADR 0260 (amendment 2026-12-09, STA-3923);
 *                     OpenID Connect Discovery 1.0.
 */
import { Duration } from "@stackra/contracts";
import { isRefusal } from "@stackra/errors";
import { afterEach, beforeEach, describe, expect, it } from "@stackra/testing";
import { RequestTimedOutError, UpstreamFailedError } from "@stackra/transport";
import type { Transport } from "@stackra/transport";
import { vi } from "vitest";

import { jwksKeySource } from "#core/functions/jwks-key-source.function";

const ISSUER = "https://auth.example.test";

/** A fetch stub over a discovery document and a mutable key set; records each URL. */
function issuer(discoveryIssuer = ISSUER) {
  const calls: string[] = [];
  const state = {
    keys: [{ kid: "k1", kty: "RSA" }] as { kid: string; kty: string }[],
    status: 200,
  };
  const fetcher: Transport = async (request) => {
    const url = request.url;
    calls.push(url);
    const body = url.endsWith("/.well-known/openid-configuration")
      ? { issuer: discoveryIssuer, jwks_uri: `${ISSUER}/oauth/v2/keys` }
      : { keys: state.keys };
    return new Response(JSON.stringify(body), { status: state.status });
  };
  return { calls, state, fetcher };
}

describe("jwksKeySource", () => {
  beforeEach(() => {
    vi.useFakeTimers({ now: new Date("2026-10-29T12:00:00Z") });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("follows discovery to the key set and caches it", async () => {
    const { calls, fetcher } = issuer();
    const keys = jwksKeySource(ISSUER, 3600, { fetch: fetcher });
    expect(await keys("k1")).toEqual({ kid: "k1", kty: "RSA" });
    expect(await keys("k1")).toEqual({ kid: "k1", kty: "RSA" });
    expect(calls).toEqual([
      `${ISSUER}/.well-known/openid-configuration`,
      `${ISSUER}/oauth/v2/keys`,
    ]);
  });

  it("refetches once for an unknown kid, then not again inside the window", async () => {
    const { calls, state, fetcher } = issuer();
    const keys = jwksKeySource(ISSUER, 3600, { fetch: fetcher });
    await keys("k1");
    vi.advanceTimersByTime(31_000);
    state.keys = [...state.keys, { kid: "k2", kty: "RSA" }];
    expect(await keys("k2")).toEqual({ kid: "k2", kty: "RSA" });
    expect(calls).toHaveLength(4);
    expect(await keys("unknown")).toBeNull();
    expect(calls).toHaveLength(4);
  });

  it("refetches after the cache time", async () => {
    const { calls, fetcher } = issuer();
    const keys = jwksKeySource(ISSUER, 60, { fetch: fetcher });
    await keys("k1");
    vi.advanceTimersByTime(61_000);
    await keys("k1");
    expect(calls).toHaveLength(4);
  });

  it("throws upstream_failed on a failing answer, after the one retry a GET gets", async () => {
    const { calls, state, fetcher } = issuer();
    state.status = 503;
    const failure = jwksKeySource(ISSUER, 3600, { fetch: fetcher })("k1").catch(
      (error: unknown) => error,
    );
    // The retry waits its backoff on the fake clock.
    await vi.advanceTimersByTimeAsync(10_000);
    const error = await failure;
    expect(isRefusal(error, UpstreamFailedError)).toBe(true);
    expect((error as UpstreamFailedError).status).toBe(503);
    expect(calls).toHaveLength(2);
  });

  it("refuses a hanging issuer with RequestTimedOutError at the configured timeout", async () => {
    let sent = 0;
    // Never answers; rejects as the platform does once outboundFetch aborts the request's signal.
    const hanging: Transport = (request) => {
      sent += 1;
      return new Promise((_, reject) => {
        request.signal.addEventListener(
          "abort",
          () => reject(new DOMException("The operation was aborted.", "AbortError")),
          { once: true },
        );
      });
    };
    const timeout = Duration.seconds(2);
    const failure = jwksKeySource(ISSUER, 3600, { timeout, fetch: hanging })("k1").catch(
      (error: unknown) => error,
    );
    let settled = false;
    void failure.then(() => {
      settled = true;
    });
    // The first attempt is still waiting a millisecond before its timeout.
    await vi.advanceTimersByTimeAsync(1999);
    expect(settled).toBe(false);
    // Its timeout, the retry's backoff and the retry's own timeout.
    await vi.advanceTimersByTimeAsync(10_000);
    const error = await failure;
    expect(isRefusal(error, RequestTimedOutError)).toBe(true);
    expect((error as RequestTimedOutError).timeout).toBe(timeout);
    expect(sent).toBe(2);
  });

  it("throws when discovery names another issuer", async () => {
    const { fetcher } = issuer("https://evil.test");
    await expect(jwksKeySource(ISSUER, 3600, { fetch: fetcher })("k1")).rejects.toThrow(
      /another issuer/,
    );
  });
});
