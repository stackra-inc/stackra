/**
 * Stackra file contract:
 * Purpose: unit tests of `otlpExporter`: it POSTs a full batch at once to `<endpoint>/v1/<signal>` with the secret's
 *          headers, a partial batch after the interval, the rest on flush; with no endpoint it sends nothing; and it
 *          counts what it drops (queue overflow, a rejected fetch, a non-2xx answer, a throwing encoder) without ever
 *          throwing; and the hardening of STA-3956: a request past `exportTimeoutMs` is abandoned, a retryable failure
 *          (network error, timeout, 408, 429, 5xx) is tried once more, another 4xx is not, and every drop lands in
 *          the `telemetry.dropped` ledger with its reason (the exporter's conformance suite).
 * Boundary: test only; `fetch` is stubbed and timers are faked, so nothing leaves the process. The header value is
 *           made up.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0269; ADR 0184 (decisions 1 and 2; amendment of 9 Dec 2026, STA-3956).
 */
import { buildConfig } from "@stackra/config";
import { SecretStore } from "@stackra/config/contracts";
import { afterEach, beforeEach, describe, expect, it } from "@stackra/testing";
import { vi } from "vitest";

import { OtlpConfig } from "#config/otlp.config";
import { otlpExporter } from "#core/functions/otlp-exporter.function";
import { resetTelemetryDrops } from "#core/functions/reset-telemetry-drops.function";
import { telemetryDrops } from "#core/functions/telemetry-drops.function";

class HeaderSecrets extends SecretStore {
  get(name: string): string | undefined {
    return name === "OTEL_EXPORTER_OTLP_HEADERS" ? "x-team=ops" : undefined;
  }
}

function exporter(
  values: Record<string, unknown>,
  encode = (batch: readonly number[]) => ({ batch }),
) {
  return otlpExporter(buildConfig(OtlpConfig, { values }), new HeaderSecrets(), "traces", encode);
}

/** The batches of every request sent. */
function sent(fetch: ReturnType<typeof vi.fn>): number[][] {
  return fetch.mock.calls.map(
    (call) => (JSON.parse(String((call[1] as RequestInit).body)) as { batch: number[] }).batch,
  );
}

let fetch: ReturnType<typeof vi.fn>;

beforeEach(() => {
  vi.useFakeTimers();
  fetch = vi.fn(async () => new Response(null, { status: 200 }));
  vi.stubGlobal("fetch", fetch);
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  resetTelemetryDrops();
});

describe("otlpExporter", () => {
  it("posts a full batch at once to the signal's path with the secret's headers", async () => {
    const out = exporter({ endpoint: "https://otlp.example.test/", batchSize: 2 });
    out.push(1);
    out.push(2);
    const [url, init] = fetch.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("https://otlp.example.test/v1/traces");
    expect(init.headers).toMatchObject({ "x-team": "ops", "content-type": "application/json" });
    expect(sent(fetch)).toEqual([[1, 2]]);
    await out.flush();
    expect(out.dropped).toBe(0);
  });

  it("sends a partial batch after the interval, and the rest on flush", async () => {
    const out = exporter({ endpoint: "https://otlp.example.test", flushIntervalMs: 500 });
    out.push(1);
    expect(fetch).not.toHaveBeenCalled();
    vi.advanceTimersByTime(500);
    out.push(2);
    await out.flush();
    expect(sent(fetch)).toEqual([[1], [2]]);
  });

  it("sends nothing without an endpoint", async () => {
    const out = exporter({});
    out.push(1);
    await out.flush();
    expect(fetch).not.toHaveBeenCalled();
  });

  it("counts the oldest items dropped past maxQueue", async () => {
    const out = exporter({ endpoint: "https://otlp.example.test", maxQueue: 2 });
    for (const n of [1, 2, 3]) out.push(n);
    await out.flush();
    expect(sent(fetch)).toEqual([[2, 3]]);
    expect(out.dropped).toBe(1);
  });

  it("retries a failed send once and counts it only when the retry fails too, never throwing", async () => {
    const out = exporter({ endpoint: "https://otlp.example.test", batchSize: 1 });
    // The two first tries fail (a network error, a 503), then item 1's retry gets a 429 and item 2's retry goes
    // through: item 1 is dropped as send_failed, item 2 is not lost.
    fetch.mockRejectedValueOnce(new Error("down"));
    fetch.mockResolvedValueOnce(new Response(null, { status: 503 }));
    fetch.mockResolvedValueOnce(new Response(null, { status: 429 }));
    expect(() => out.push(1)).not.toThrow();
    out.push(2);
    const flushed = out.flush();
    await vi.runAllTimersAsync();
    await expect(flushed).resolves.toBeUndefined();
    expect(fetch).toHaveBeenCalledTimes(4);
    expect(out.dropped).toBe(1);
    expect(telemetryDrops()).toEqual([{ signal: "traces", reason: "send_failed", count: 1 }]);
  });

  it("does not retry a batch the collector refuses with another 4xx", async () => {
    const out = exporter({ endpoint: "https://otlp.example.test", batchSize: 1 });
    fetch.mockResolvedValueOnce(new Response(null, { status: 400 }));
    out.push(1);
    await out.flush();
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(telemetryDrops()).toEqual([{ signal: "traces", reason: "rejected", count: 1 }]);
  });

  it("abandons a request past exportTimeoutMs, retries it once, then counts a timeout", async () => {
    // A collector that never answers until the request is aborted.
    fetch.mockImplementation(
      (_url: string, init: RequestInit) =>
        new Promise((_resolve, reject) => {
          init.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        }),
    );
    const out = exporter({
      endpoint: "https://otlp.example.test",
      batchSize: 1,
      exportTimeoutMs: 200,
    });
    out.push(1);
    const flushed = out.flush();
    await vi.runAllTimersAsync();
    await flushed;
    expect(fetch).toHaveBeenCalledTimes(2);
    expect(out.dropped).toBe(1);
    expect(telemetryDrops()).toEqual([{ signal: "traces", reason: "timeout", count: 1 }]);
  });

  it("records queue overflow and encode failures in the ledger too", async () => {
    const full = exporter({ endpoint: "https://otlp.example.test", maxQueue: 2 });
    for (const n of [1, 2, 3]) full.push(n);
    await full.flush();
    const broken = exporter({ endpoint: "https://otlp.example.test", batchSize: 1 }, () => {
      throw new Error("encode");
    });
    expect(() => broken.push(1)).not.toThrow();
    expect(broken.dropped).toBe(1);
    expect(telemetryDrops()).toEqual([
      { signal: "traces", reason: "queue_full", count: 1 },
      { signal: "traces", reason: "encode_failed", count: 1 },
    ]);
  });
});
