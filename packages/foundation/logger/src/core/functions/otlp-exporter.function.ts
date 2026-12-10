/**
 * Stackra file contract:
 * Purpose: `otlpExporter(config, secrets, signal, encode)`, the batching OTLP/HTTP sender of the log reporter, the
 *          tracer and the metrics driver: items are POSTed as OTLP/JSON to `<endpoint>/v1/<signal>`, a full batch at
 *          once and the rest after `flushIntervalMs`.
 * Boundary: no vendor SDK: web-standard `fetch` only, so it runs in a service and a Worker. `push` never throws.
 *           Every request is bounded by `exportTimeoutMs` (an `AbortController`), and a batch whose request failed
 *           in a way a retry can fix (a network error, the timeout, a 408, a 429 or a 5xx) is sent once more after a
 *           jittered pause (`RETRY_PAUSE_MS` plus up to `RETRY_JITTER_MS`), so a collector restart loses nothing and
 *           many instances do not retry in step. A batch that still fails, one the collector refuses with another
 *           4xx, one that fails to encode, and the oldest items past `maxQueue` are dropped and counted, both in
 *           `dropped` and in the per-process drop ledger (`recordTelemetryDrop`), which the OTLP metrics driver
 *           exports as `telemetry.dropped{signal, reason}` (STA-3956): loss is never silent and a dead collector never
 *           grows memory without bound. The headers secret is read once through the `SecretStore` port. The
 *           collector is `collectorEndpoint`'s (runway's `endpoint`, else a well-formed `OTEL_EXPORTER_OTLP_ENDPOINT`),
 *           read once; with none nothing is queued. `flush()` sends what is queued and waits for every send, its
 *           retry included, so the longest flush is two timeouts plus one pause.
 * Runtime: isomorphic
 * Governing contract: ADR 0184 (decisions 1, 2 and 5; amendment of 9 Dec 2026, STA-3956: timeout, one retry, drops
 *                     exported); ADR 0147 (decision 1: OTLP driver); ADR 0173 (secrets by name).
 */
import type { SecretStore } from "@stackra/config/contracts";

import type { OtlpConfig } from "#config/otlp.config";
import { collectorEndpoint } from "#core/functions/collector-endpoint.function";
import { otlpHeaders } from "#core/functions/otlp-headers.function";
import { recordTelemetryDrop } from "#core/functions/record-telemetry-drop.function";
import type { OtlpExporter } from "#core/types/otlp-exporter.type";
import type { TelemetryDropReason } from "#core/types/telemetry-drop-reason.type";
import type { TelemetrySignal } from "#core/types/telemetry-signal.type";

/** The fixed part of the pause before the one retry, in milliseconds. */
const RETRY_PAUSE_MS = 250;

/** The random part added to the pause, up to this many milliseconds, so instances do not retry in step. */
const RETRY_JITTER_MS = 500;

/** What one try of a request ended with: sent, or why not and whether a retry may fix it. */
type Outcome =
  | { readonly ok: true }
  | { readonly ok: false; readonly reason: TelemetryDropReason; readonly retry: boolean };

/** Whether a collector's status is worth one more try: a 408, a 429 or a 5xx. */
const retryableStatus = (status: number): boolean =>
  status === 408 || status === 429 || status >= 500;

/** Resolves after `milliseconds`; the timer never keeps a Node process alive. */
function pause(milliseconds: number): Promise<void> {
  return new Promise((resolve) => {
    const timer = setTimeout(resolve, milliseconds);
    (timer as { unref?: () => void }).unref?.();
  });
}

/**
 * Builds the sender of one signal.
 *
 * @example
 * const spans = otlpExporter(config, secrets, "traces", (batch) => otlpTracesBody(batch, config.serviceName));
 * spans.push(span);
 * await spans.flush();
 */
export function otlpExporter<T>(
  config: OtlpConfig,
  secrets: SecretStore,
  signal: TelemetrySignal,
  encode: (batch: readonly T[]) => object,
): OtlpExporter<T> {
  // Read once: runway's endpoint, else the ambient variable when it is a URL, else "" (nothing is sent).
  const endpoint = collectorEndpoint(config);
  const url = `${endpoint.replace(/\/+$/, "")}/v1/${signal}`;
  const queue: T[] = [];
  const inFlight = new Set<Promise<void>>();
  let timer: ReturnType<typeof setTimeout> | undefined;
  let headers: Readonly<Record<string, string>> | undefined;
  let dropped = 0;

  /** Counts `count` items dropped for `reason`, here and in the ledger `telemetry.dropped` is exported from. */
  const drop = (count: number, reason: TelemetryDropReason): void => {
    dropped += count;
    recordTelemetryDrop(signal, reason, count);
  };

  const schedule = (): void => {
    if (timer !== undefined) return;
    timer = setTimeout(send, config.flushIntervalMs);
    // A pending flush must not keep a Node process alive; Workers and browsers have no `unref`.
    (timer as { unref?: () => void }).unref?.();
  };

  /** One try of `body`, bounded by `exportTimeoutMs`; it never rejects. */
  async function attempt(body: string): Promise<Outcome> {
    const abort = new AbortController();
    const deadline = setTimeout(() => abort.abort(), config.exportTimeoutMs);
    (deadline as { unref?: () => void }).unref?.();
    try {
      const response: Response | undefined = await globalThis.fetch(url, {
        method: "POST",
        headers: { ...headers, "content-type": "application/json" },
        body,
        signal: abort.signal,
      });
      if (response?.ok === true) return { ok: true };
      const status = response?.status ?? 0;
      // A 4xx other than 408 and 429 is the collector refusing this batch: sending it again changes nothing.
      return retryableStatus(status) || status === 0
        ? { ok: false, reason: "send_failed", retry: true }
        : { ok: false, reason: "rejected", retry: false };
    } catch {
      // The error itself is not kept: its message may carry the collector's URL.
      return { ok: false, reason: abort.signal.aborted ? "timeout" : "send_failed", retry: true };
    } finally {
      clearTimeout(deadline);
    }
  }

  /** Sends `body` (a batch of `count` items), retrying once after a jittered pause; drops and counts on failure. */
  async function deliver(body: string, count: number): Promise<void> {
    const first = await attempt(body);
    if (first.ok) return;
    if (!first.retry) {
      drop(count, first.reason);
      return;
    }
    await pause(RETRY_PAUSE_MS + Math.random() * RETRY_JITTER_MS);
    const second = await attempt(body);
    if (!second.ok) drop(count, second.reason);
  }

  function send(): void {
    clearTimeout(timer);
    timer = undefined;
    const batch = queue.splice(0, config.batchSize);
    if (batch.length === 0) return;
    try {
      headers ??= otlpHeaders(secrets.get(config.headersSecret));
      const sent = deliver(JSON.stringify(encode(batch)), batch.length);
      inFlight.add(sent);
      void sent.finally(() => inFlight.delete(sent));
    } catch {
      // A throwing encode drops the batch; telemetry never fails its caller.
      drop(batch.length, "encode_failed");
    }
    if (queue.length > 0) schedule();
  }

  return {
    push(item: T): void {
      if (endpoint === "") return;
      queue.push(item);
      if (queue.length > config.maxQueue) {
        drop(queue.length - config.maxQueue, "queue_full");
        queue.splice(0, queue.length - config.maxQueue);
      }
      if (queue.length >= config.batchSize) {
        send();
        return;
      }
      schedule();
    },
    async flush(): Promise<void> {
      while (queue.length > 0) send();
      await Promise.all(inFlight);
    },
    get dropped(): number {
      return dropped;
    },
  };
}
