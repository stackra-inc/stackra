/**
 * Stackra file contract:
 * Purpose: unit tests of `outboundFetch`: a hanging upstream is refused with `RequestTimedOutError` at exactly the
 *          configured timeout (and at the default when none is given), the caller's abort ends the call at once as
 *          the platform's `AbortError`, a `POST` without an `Idempotency-Key` is sent once while a `GET` is retried
 *          after a transient failure, a network failure becomes `UpstreamUnreachableError`, an error status is
 *          returned to the caller, and every settled call is told to the observers with its host, never its path.
 * Boundary: test only; a fake terminal fetch and vitest's fake timers, so nothing reaches the network and no test
 *           waits for real time.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0269; ADR 0260 (amendment 2026-12-09, STA-3923); ADR 0140.
 */
import { Duration } from "@stackra/contracts";
import { isRefusal } from "@stackra/errors";
import { afterEach, beforeEach, describe, expect, it } from "@stackra/testing";
import { vi } from "vitest";

import { OUTBOUND_DEFAULTS } from "#core/constants/outbound-defaults.constant";
import { RequestTimedOutError } from "#core/errors/request-timed-out.error";
import { UpstreamUnreachableError } from "#core/errors/upstream-unreachable.error";
import { addOutboundObserver } from "#core/functions/add-outbound-observer.function";
import { outboundFetch } from "#core/functions/outbound-fetch.function";
import type { OutboundOutcome } from "#core/types/outbound-outcome.type";
import type { Transport } from "#core/types/transport.type";

const url = "https://upstream.test/v1/things?token=secret";

/** A fake fetch that never answers and rejects, as the platform does, once its signal aborts; counts its calls. */
function hanging(): { fetch: Transport; calls: () => number } {
  let calls = 0;
  const fetch: Transport = (request) => {
    calls += 1;
    return new Promise((_, reject) => {
      const abort = (): void =>
        reject(new DOMException("The operation was aborted.", "AbortError"));
      if (request.signal.aborted) abort();
      else request.signal.addEventListener("abort", abort, { once: true });
    });
  };
  return { fetch, calls: () => calls };
}

/** A fake fetch that answers with `outcomes` in turn (an error is thrown), and records each request's method. */
function scripted(...outcomes: Array<Response | Error>): { fetch: Transport; methods: string[] } {
  const methods: string[] = [];
  const fetch: Transport = async (request) => {
    methods.push(request.method);
    const outcome = outcomes[Math.min(methods.length, outcomes.length) - 1];
    if (outcome instanceof Error) throw outcome;
    if (outcome === undefined) throw new Error("no outcome scripted");
    return outcome.clone();
  };
  return { fetch, methods };
}

/** Settles `promise` into its value or its error, so a fake-timer test can advance time before awaiting it. */
function settle<T>(promise: Promise<T>): Promise<{ value?: T; error?: unknown }> {
  return promise.then(
    (value) => ({ value }),
    (error: unknown) => ({ error }),
  );
}

describe("outboundFetch", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("refuses a hanging upstream with RequestTimedOutError at exactly the configured timeout", async () => {
    const upstream = hanging();
    const pending = settle(
      outboundFetch(url, { timeout: Duration.seconds(3), attempts: 1, fetch: upstream.fetch }),
    );
    await vi.advanceTimersByTimeAsync(2999);
    let settled = false;
    void pending.then(() => {
      settled = true;
    });
    await Promise.resolve();
    expect(settled).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    const { error } = await pending;
    expect(isRefusal(error, RequestTimedOutError)).toBe(true);
    expect((error as RequestTimedOutError).code).toBe("request_timed_out");
    expect((error as RequestTimedOutError).timeout).toBe(Duration.seconds(3));
    expect(upstream.calls()).toBe(1);
  });

  it("uses OUTBOUND_DEFAULTS.timeout (10 s) when the call names none", async () => {
    const upstream = hanging();
    const pending = settle(outboundFetch(url, { attempts: 1, fetch: upstream.fetch }));
    await vi.advanceTimersByTimeAsync(Duration.toMilliseconds(OUTBOUND_DEFAULTS.timeout));
    const { error } = await pending;
    expect((error as RequestTimedOutError).timeout).toBe(Duration.seconds(10));
  });

  it("retries a GET once after a timeout, with the full timeout per attempt, then refuses", async () => {
    const upstream = hanging();
    const pending = settle(
      outboundFetch(url, {
        timeout: Duration.seconds(1),
        attempts: 2,
        backoff: { base: Duration.seconds(0) },
        fetch: upstream.fetch,
      }),
    );
    // The first attempt is cut at its own full second, before the second one is sent.
    await vi.advanceTimersByTimeAsync(999);
    expect(upstream.calls()).toBe(1);
    // Then the (zero) backoff and the second attempt's own full second run out.
    await vi.runAllTimersAsync();
    const { error } = await pending;
    expect(isRefusal(error, RequestTimedOutError)).toBe(true);
    expect(upstream.calls()).toBe(2);
  });

  it("respects the caller's abort at once, as the platform's AbortError, and does not retry it", async () => {
    const upstream = hanging();
    const controller = new AbortController();
    const pending = settle(
      outboundFetch(url, {
        timeout: Duration.seconds(10),
        attempts: 3,
        signal: controller.signal,
        fetch: upstream.fetch,
      }),
    );
    await vi.advanceTimersByTimeAsync(100);
    controller.abort();
    const { error } = await pending;
    expect(isRefusal(error)).toBe(false);
    expect((error as Error).name).toBe("AbortError");
    expect(upstream.calls()).toBe(1);
  });

  it("does not send at all when the caller's signal is already aborted", async () => {
    const upstream = hanging();
    const { error } = await settle(
      outboundFetch(url, { signal: AbortSignal.abort(), fetch: upstream.fetch }),
    );
    expect((error as Error).name).toBe("AbortError");
  });

  it("sends a POST without an Idempotency-Key once, even after a network failure", async () => {
    const upstream = scripted(new TypeError("fetch failed"), new Response("ok"));
    const { error } = await settle(
      outboundFetch(url, { method: "POST", body: "{}", attempts: 3, fetch: upstream.fetch }),
    );
    expect(upstream.methods).toEqual(["POST"]);
    expect(isRefusal(error, UpstreamUnreachableError)).toBe(true);
  });

  it("retries a POST that carries an Idempotency-Key", async () => {
    const upstream = scripted(new TypeError("fetch failed"), new Response("ok"));
    const pending = settle(
      outboundFetch(url, {
        method: "POST",
        body: "{}",
        headers: { "idempotency-key": "k-1" },
        backoff: { base: Duration.seconds(0) },
        fetch: upstream.fetch,
      }),
    );
    await vi.runAllTimersAsync();
    const { value } = await pending;
    expect(value?.status).toBe(200);
    expect(upstream.methods).toEqual(["POST", "POST"]);
  });

  it("maps a network failure to UpstreamUnreachableError with the host only", async () => {
    const cause = new TypeError("fetch failed");
    const upstream = scripted(cause);
    const pending = settle(
      outboundFetch(url, { fetch: upstream.fetch, backoff: { base: Duration.seconds(0) } }),
    );
    await vi.runAllTimersAsync();
    const { error } = await pending;
    expect(isRefusal(error, UpstreamUnreachableError)).toBe(true);
    const refused = error as UpstreamUnreachableError;
    expect(refused.code).toBe("upstream_unreachable");
    expect(refused.retryable).toBe(true);
    expect(refused.toEnvelope().details).toEqual({ host: "upstream.test" });
    expect(refused.cause).toBe(cause);
    expect(upstream.methods).toHaveLength(OUTBOUND_DEFAULTS.attempts);
  });

  it("returns an error status to the caller instead of throwing", async () => {
    const upstream = scripted(new Response("nope", { status: 401 }));
    const response = await outboundFetch(url, { fetch: upstream.fetch });
    expect(response.status).toBe(401);
  });

  it("rethrows anything else the terminal fetch throws, unchanged", async () => {
    const odd = new Error("odd");
    const upstream = scripted(odd);
    const { error } = await settle(outboundFetch(url, { fetch: upstream.fetch }));
    expect(error).toBe(odd);
  });

  it("tells every observer each outcome with the name, host and attempts, never the path", async () => {
    const seen: OutboundOutcome[] = [];
    const stop = addOutboundObserver((outcome) => seen.push(outcome));
    const local: OutboundOutcome[] = [];
    const throwing = addOutboundObserver(() => {
      throw new Error("a broken metric");
    });
    try {
      const ok = scripted(new Response("ok"));
      await outboundFetch(url, {
        name: "test.things",
        fetch: ok.fetch,
        observe: (o) => local.push(o),
      });
      const refused = scripted(
        new Response("no", { status: 503 }),
        new Response("no", { status: 503 }),
      );
      const pending = settle(
        outboundFetch(url, { fetch: refused.fetch, backoff: { base: Duration.seconds(0) } }),
      );
      await vi.runAllTimersAsync();
      await pending;
    } finally {
      stop();
      throwing();
    }
    expect(local).toHaveLength(1);
    expect(
      seen.map(({ name, method, host, result, status, attempts }) => ({
        name,
        method,
        host,
        result,
        status,
        attempts,
      })),
    ).toEqual([
      {
        name: "test.things",
        method: "GET",
        host: "upstream.test",
        result: "ok",
        status: 200,
        attempts: 1,
      },
      {
        name: "upstream.test",
        method: "GET",
        host: "upstream.test",
        result: "status",
        status: 503,
        attempts: 2,
      },
    ]);
    expect(JSON.stringify(seen)).not.toContain("secret");
    expect(JSON.stringify(seen)).not.toContain("/v1/things");
  });

  it("reports a timeout and an abort to observers", async () => {
    const seen: OutboundOutcome["result"][] = [];
    const stop = addOutboundObserver((outcome) => seen.push(outcome.result));
    try {
      const timedOut = settle(
        outboundFetch(url, { timeout: Duration.seconds(1), attempts: 1, fetch: hanging().fetch }),
      );
      await vi.advanceTimersByTimeAsync(1000);
      await timedOut;
      await settle(outboundFetch(url, { signal: AbortSignal.abort(), fetch: hanging().fetch }));
    } finally {
      stop();
    }
    expect(seen).toEqual(["timeout", "aborted"]);
  });

  it("refuses a malformed URL with a TypeError before anything is sent", async () => {
    const upstream = scripted(new Response("ok"));
    await expect(outboundFetch("not a url", { fetch: upstream.fetch })).rejects.toThrow(TypeError);
    expect(upstream.methods).toEqual([]);
  });

  it("reads the global fetch per call when no terminal is given", async () => {
    const global = vi.fn(async () => new Response("from global"));
    vi.stubGlobal("fetch", global);
    try {
      const response = await outboundFetch(url);
      expect(await response.text()).toBe("from global");
      expect(global).toHaveBeenCalledTimes(1);
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
