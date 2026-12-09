/**
 * Stackra file contract:
 * Purpose: unit tests of the `relay` `AnalyticsDriver` (STA-1624): one request per send to the ingest path of the
 *          ingest origin, the deliveries unchanged in the body, the `Stackra-Consent` header of a snapshot asked for the
 *          batch's anonymous id, no vendor key anywhere, no request for an empty list, no header when the consent
 *          endpoint fails, no beacon, and the errors for a missing origin and an error status (the catalogued
 *          `upstream_failed` for a 5xx); a hanging analytics service is refused with `RequestTimedOutError` at exactly
 *          `relayTimeout`.
 * Boundary: test only; `fetch` is stubbed and routed by path (the driver's call passes it one `Request`), no
 *           network, and the timeout test runs on fake timers.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0269; ADR 0483 (decisions 1 and 2); ADR 0472; ADR 0260 (amendment 2026-12-09,
 *                     STA-3923).
 */
import { buildConfig } from "@stackra/config";
import { ConsentConfig, ConsentLedger, MemoryConsentStoreDriver } from "@stackra/consent";
import { kindOf } from "@stackra/container";
import { Duration } from "@stackra/contracts";
import { afterEach, describe, expect, it } from "@stackra/testing";
import { RequestTimedOutError, UpstreamFailedError } from "@stackra/transport";
import { vi } from "vitest";

import { AnalyticsConfig } from "#config/analytics.config";
import { AnalyticsDriver } from "#contracts/ports/analytics-driver.port";
import { RelayAnalyticsDriver } from "#core/drivers/relay-analytics.driver";

const ORIGIN = "https://api.example.com";

/** A relay over a fresh ledger, sending to `ingestOrigin`, waiting `relayTimeout` when one is given. */
function relay(ingestOrigin = `${ORIGIN}/`, relayTimeout?: Duration) {
  const ledger = new ConsentLedger(buildConfig(ConsentConfig), new MemoryConsentStoreDriver());
  const config = buildConfig(AnalyticsConfig, {
    values: {
      driver: "relay",
      ingestOrigin,
      ...(relayTimeout === undefined ? {} : { relayTimeout }),
    },
  });
  return new RelayAnalyticsDriver(config, ledger);
}

/** A delivery named `name`. */
const delivery = (name: string) => ({
  eventId: "evt_01jbadk0g0aaaaaaaaaaaaaaaa",
  anonymousId: "anon_01jbadk0g0bbbbbbbbbbbbbbbb",
  sessionId: "ses_01jbadk0g0cccccccccccccccc",
  context: { library: { name: "@stackra/analytics" } },
  name,
  properties: { plan: "pro" },
  occurredAt: "2026-10-30T09:00:00.000Z",
});

/** The URL a stubbed `fetch` was asked for: the driver's own call passes one `Request`, another caller a string. */
const urlOf = (input: RequestInfo | URL): string =>
  typeof input === "string" ? input : input instanceof URL ? input.href : input.url;

/** Stubs `fetch`: the consent endpoint answers `snapshot` status, the ingest path `ingest` status. */
function answer(ingest = 200, snapshot = 200) {
  const fetch = vi.fn((input: RequestInfo | URL) =>
    Promise.resolve(
      urlOf(input).endsWith("/public/consent/snapshots")
        ? new Response(
            JSON.stringify({ token: "csn.token", expiresAt: "2999-01-01T00:00:00.000Z" }),
            { status: snapshot },
          )
        : new Response("{}", { status: ingest }),
    ),
  );
  vi.stubGlobal("fetch", fetch);
  return fetch;
}

/** A call `fetch` received, read through `Request`: a `Request` as the driver sends it, or a `(url, init)` pair. */
interface Seen {
  readonly url: string;
  readonly method: string;
  readonly keepalive: boolean;
  readonly headers: Headers;
  readonly body: string;
}

/** The calls `fetch` received for `path`. */
async function calls(fetch: ReturnType<typeof answer>, path: string): Promise<Seen[]> {
  const all = fetch.mock.calls as unknown as [RequestInfo | URL, RequestInit | undefined][];
  return Promise.all(
    all
      .filter(([input]) => urlOf(input).endsWith(path))
      .map(async ([input, init]) => {
        const request = new Request(input, init);
        return {
          url: request.url,
          method: request.method,
          keepalive: request.keepalive,
          headers: request.headers,
          body: await request.text(),
        };
      }),
  );
}

/** The first call to `path`; a test that expects one fails here when there is none. */
async function firstCall(fetch: ReturnType<typeof answer>, path: string): Promise<Seen> {
  const [call] = await calls(fetch, path);
  expect(call).toBeDefined();
  return call as Seen;
}

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("RelayAnalyticsDriver", () => {
  it("is a driver of the AnalyticsDriver port", () => {
    expect(kindOf(RelayAnalyticsDriver)?.kind).toBe("driver");
    expect(relay()).toBeInstanceOf(AnalyticsDriver);
  });

  // @covers sta-1624:FR-001
  it("posts the deliveries unchanged to the ingest path with the consent header", async () => {
    const fetch = answer();
    const deliveries = [delivery("screen.viewed"), delivery("lead.submitted")];
    await relay().send(deliveries);
    const call = await firstCall(fetch, "/public/analytics/batches");
    expect(call.url).toBe(`${ORIGIN}/public/analytics/batches`);
    expect(call.method).toBe("POST");
    expect(call.keepalive).toBe(true);
    expect(call.headers.get("Stackra-Consent")).toBe("csn.token");
    expect(JSON.parse(call.body)).toEqual({ deliveries });
  });

  // @covers sta-1624:FR-001
  it("asks the snapshot for the batch's anonymous id, once while the decision holds", async () => {
    const fetch = answer();
    const driver = relay();
    await driver.send([delivery("a")]);
    await driver.send([delivery("b")]);
    const snapshots = await calls(fetch, "/public/consent/snapshots");
    expect(snapshots).toHaveLength(1);
    expect(JSON.parse(snapshots[0]?.body ?? "{}").subject).toBe("anon_01jbadk0g0bbbbbbbbbbbbbbbb");
  });

  // @covers sta-1624:FR-001
  it("sends no vendor key or vendor host", async () => {
    const fetch = answer();
    await relay().send([delivery("a")]);
    for (const call of [
      ...(await calls(fetch, "/public/consent/snapshots")),
      ...(await calls(fetch, "/public/analytics/batches")),
    ]) {
      expect(call.url.startsWith(ORIGIN)).toBe(true);
      expect(call.body).not.toContain("api_key");
    }
  });

  it("still posts, without the header, when the consent endpoint fails", async () => {
    const fetch = answer(200, 503);
    await relay().send([delivery("a")]);
    const call = await firstCall(fetch, "/public/analytics/batches");
    expect(call.headers.has("Stackra-Consent")).toBe(false);
  });

  it("requests nothing for an empty list and has no beacon", async () => {
    const fetch = answer();
    const driver = relay();
    await driver.send([]);
    expect(fetch).not.toHaveBeenCalled();
    expect(driver.beacon([delivery("a")])).toBe(false);
  });

  it("rejects without an ingest origin and on an error status", async () => {
    answer(503);
    await expect(relay("").send([delivery("a")])).rejects.toThrow(/ingestOrigin is not set/);
    await expect(relay().send([delivery("a")])).rejects.toBeInstanceOf(UpstreamFailedError);
  });

  it("is refused with RequestTimedOutError when the analytics service hangs past the configured timeout", async () => {
    vi.useFakeTimers();
    // the consent endpoint answers at once; only the ingest path hangs
    vi.stubGlobal(
      "fetch",
      vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
        if (urlOf(input).endsWith("/public/consent/snapshots"))
          return Promise.resolve(
            new Response(JSON.stringify({ token: "t", expiresAt: "2999-01-01T00:00:00.000Z" })),
          );
        const { signal } = new Request(input, init);
        return new Promise((_, reject) => {
          signal.addEventListener(
            "abort",
            () => reject(new DOMException("The operation was aborted.", "AbortError")),
            { once: true },
          );
        });
      }),
    );
    const pending = relay(`${ORIGIN}/`, Duration.seconds(4))
      .send([delivery("a")])
      .catch((error: unknown) => error);
    await vi.advanceTimersByTimeAsync(4000);
    expect(await pending).toBeInstanceOf(RequestTimedOutError);
  });
});
