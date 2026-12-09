/**
 * Stackra file contract:
 * Purpose: `otlpExporter(config, secrets, signal, encode)`, the batching OTLP/HTTP sender of the log reporter, the
 *          tracer and the metrics driver: items are POSTed as OTLP/JSON to `<endpoint>/v1/<signal>`, a full batch at
 *          once and the rest after `flushIntervalMs`.
 * Boundary: no vendor SDK: web-standard `fetch` only, so it runs in a service and a Worker. It cannot use
 *           `outboundFetch`: `@stackra/transport` depends on `@stackra/errors`, which depends on this package, so
 *           importing it would be a dependency cycle. Each send is bounded here instead, by `OtlpConfig.timeoutMs`
 *           (10 seconds by default) through an `AbortController` (not `AbortSignal.timeout`, which Hermes lacks); a
 *           send the collector does not answer in time is dropped and counted. `push` never throws: a
 *           batch that fails to encode or send, or that the collector answers with a non-2xx status, is dropped and
 *           counted; past `maxQueue` the oldest items are dropped and counted, so a dead collector never grows memory
 *           without bound. The headers secret is read once through the `SecretStore` port. The collector is
 *           `collectorEndpoint`'s (runway's `endpoint`, else a well-formed `OTEL_EXPORTER_OTLP_ENDPOINT`), read once;
 *           with none nothing is queued. `flush()` sends what is queued and waits for every send.
 * Runtime: isomorphic
 * Governing contract: ADR 0184 (decisions 1, 2 and 5); ADR 0147 (decision 1: OTLP driver); ADR 0173 (secrets by name);
 *                     ADR 0260 (amendment 2026-12-09, STA-3923: the send is bounded by `timeoutMs`).
 */
import type { SecretStore } from "@stackra/config/contracts";

import type { OtlpConfig } from "#config/otlp.config";
import { collectorEndpoint } from "#core/functions/collector-endpoint.function";
import { otlpHeaders } from "#core/functions/otlp-headers.function";
import type { OtlpExporter } from "#core/types/otlp-exporter.type";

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
  signal: "logs" | "traces" | "metrics",
  encode: (batch: readonly T[]) => object,
): OtlpExporter<T> {
  // Read once: runway's endpoint, else the ambient variable when it is a URL, else "" (nothing is sent).
  const endpoint = collectorEndpoint(config);
  const queue: T[] = [];
  const inFlight = new Set<Promise<void>>();
  let timer: ReturnType<typeof setTimeout> | undefined;
  let headers: Readonly<Record<string, string>> | undefined;
  let dropped = 0;

  const schedule = (): void => {
    if (timer !== undefined) return;
    timer = setTimeout(send, config.flushIntervalMs);
    // A pending flush must not keep a Node process alive; Workers and browsers have no `unref`.
    (timer as { unref?: () => void }).unref?.();
  };

  function send(): void {
    clearTimeout(timer);
    timer = undefined;
    const batch = queue.splice(0, config.batchSize);
    if (batch.length === 0) return;
    const drop = (): void => {
      dropped += batch.length;
    };
    try {
      headers ??= otlpHeaders(secrets.get(config.headersSecret));
      // The send's time limit: the collector that does not answer by then is dropped and counted, never waited on.
      const limit = new AbortController();
      const limitTimer = setTimeout(() => limit.abort(), config.timeoutMs);
      // A pending limit must not keep a Node process alive; Workers and browsers have no `unref`.
      (limitTimer as { unref?: () => void }).unref?.();
      const sent = globalThis
        .fetch(`${endpoint.replace(/\/+$/, "")}/v1/${signal}`, {
          method: "POST",
          headers: { ...headers, "content-type": "application/json" },
          body: JSON.stringify(encode(batch)),
          signal: limit.signal,
        })
        .then((response: Response | undefined) => {
          if (response?.ok !== true) drop();
        }, drop)
        .finally(() => clearTimeout(limitTimer));
      inFlight.add(sent);
      void sent.finally(() => inFlight.delete(sent));
    } catch {
      // A throwing encode or fetch drops the batch; telemetry never fails its caller.
      drop();
    }
    if (queue.length > 0) schedule();
  }

  return {
    push(item: T): void {
      if (endpoint === "") return;
      queue.push(item);
      if (queue.length > config.maxQueue) {
        dropped += queue.length - config.maxQueue;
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
