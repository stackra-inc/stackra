/**
 * Stackra file contract:
 * Purpose: the OTLP driver of the `Tracer` port (driver name `otlp`): spans nest under the current span, continue an
 *          inbound W3C trace, carry the request's one correlation id as `requestId` (the carrier's, else the one in the
 *          `TelemetryContext`), lay their trace and span ids, flags and `tracestate` into the `TelemetryContext` while
 *          their work runs (so every log line and error report inside names them, `current()` answers them, and a
 *          producer stamps them on the message it sends, `currentMessageTrace`), and are batched and POSTed as
 *          OTLP/JSON to `<endpoint>/v1/traces`. A continued trace's first span is a `server` span, or with
 *          `{ kind: "consumer" }` a `consumer` span that also links the producer's span (a delivered message).
 * Boundary: no vendor SDK: web-standard `fetch` and WebCrypto only. The current span follows `await` through
 *           `AsyncLocalStorage`, taken with `process.getBuiltinModule` so no `node:` import reaches a bundle (Node, and
 *           Workers with node compatibility); where there is none (a browser), every span is a root and
 *           `continueTrace` only runs its work. A new trace is sampled at `traceSampleRatio`; a continued one follows
 *           its caller's flag; an unsampled span still propagates, and is never sent. Sending never throws into the
 *           traced work (dropped and counted, as the log reporter does). `flush()` and shutdown send what is queued.
 * Runtime: isomorphic
 * Governing contract: ADR 0184 (decision 1: OpenTelemetry, OTLP for every signal); ADR 0147 (decisions 1 and 3;
 *                     amendments of 2026-12-09: one correlation id, and (b) trace context across every async hop); ADR
 *                     0173 (secrets by name); W3C Trace Context.
 */
import type { SecretStore } from "@stackra/config/contracts";
import { Driver } from "@stackra/container";
import { currentTelemetryContext, Tracer, withTelemetryContext } from "@stackra/contracts";
import type {
  ContinueTraceOptions,
  TraceAttributes,
  TraceCarrier,
  TraceSpan,
} from "@stackra/contracts";

import type { OtlpConfig } from "#config/otlp.config";
import { formatTraceparent } from "#core/functions/format-traceparent.function";
import { otlpExporter } from "#core/functions/otlp-exporter.function";
import { otlpTracesBody } from "#core/functions/otlp-traces-body.function";
import { parseTraceparent } from "#core/functions/parse-traceparent.function";
import type { FinishedSpan } from "#core/types/finished-span.type";
import type { OtlpExporter } from "#core/types/otlp-exporter.type";
import type { SpanContext } from "#core/types/span-context.type";

/** What the async context holds: the inbound call's carrier and how it continues, then its current span. */
interface Active {
  readonly carrier?: TraceCarrier;
  readonly kind?: ContinueTraceOptions["kind"];
  readonly span?: SpanContext;
  readonly requestId?: string;
}

/** The part of `AsyncLocalStorage` this driver uses. */
interface ContextStore {
  run: <R>(store: Active, work: () => R) => R;
  getStore: () => Active | undefined;
}

/** A fresh `AsyncLocalStorage`, or `undefined` where the runtime has none. */
function asyncContext(): ContextStore | undefined {
  const runtime = (globalThis as { process?: { getBuiltinModule?: (id: string) => unknown } })
    .process;
  const hooks = runtime?.getBuiltinModule?.("node:async_hooks") as
    | { AsyncLocalStorage?: new () => ContextStore }
    | undefined;
  return hooks?.AsyncLocalStorage === undefined ? undefined : new hooks.AsyncLocalStorage();
}

/** `bytes` random bytes as lower-case hex. */
function randomHex(bytes: number): string {
  return Array.from(globalThis.crypto.getRandomValues(new Uint8Array(bytes)), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
}

/** The type a failed span records: the error's `code`, else its class name. */
function errorType(error: unknown): string {
  const code = (error as { code?: unknown } | null)?.code;
  if (typeof code === "string" && code !== "") return code;
  return error instanceof Error ? error.name : typeof error;
}

/**
 * Sends spans to an OpenTelemetry collector.
 *
 * @example
 * // runway.yaml (production): config.logger.otlp: { endpoint: https://otlp.example.test, serviceName: orders }
 * await tracer.continueTrace({ traceparent, requestId }, () =>
 *   tracer.span("action orders.order.create@1", { action: key }, async () => run()),
 * );
 * await tracer.flush();
 */
export class OtlpTracerDriver extends Driver(Tracer) {
  private readonly config: OtlpConfig;

  private readonly exporter: OtlpExporter<FinishedSpan>;

  private readonly context = asyncContext();

  /**
   * @param config - the collector, the service name, the headers secret's name, the batching bounds and the ratio.
   * @param secrets - the store the headers are read from.
   */
  constructor(config: OtlpConfig, secrets: SecretStore) {
    super();
    this.config = config;
    this.exporter = otlpExporter(config, secrets, "traces", (batch) =>
      otlpTracesBody(batch, config.serviceName, config.serviceVersion, config.environment),
    );
  }

  /** Spans dropped so far (queue overflow, or a batch the collector refused or never answered). */
  get dropped(): number {
    return this.exporter.dropped;
  }

  /** Sends what is queued before the container closes. */
  onApplicationShutdown(): Promise<void> {
    return this.flush();
  }

  /** Runs `work` in a span under the current one, ends it when `work` settles and queues it when sampled. */
  async span<T>(
    name: string,
    attributes: TraceAttributes,
    work: (span: TraceSpan) => Promise<T>,
  ): Promise<T> {
    const active = this.context?.getStore();
    const remote =
      active?.span === undefined ? parseTraceparent(active?.carrier?.traceparent) : undefined;
    const parent = active?.span ?? remote;
    const requestId =
      active?.requestId ?? active?.carrier?.requestId ?? currentTelemetryContext().correlationId;
    const context: SpanContext = {
      traceId: parent?.traceId ?? randomHex(16),
      spanId: randomHex(8),
      sampled: parent?.sampled ?? Math.random() < this.config.traceSampleRatio,
    };
    // a consumer's first span links the producer's span it continues (OpenTelemetry messaging conventions)
    const kind = remote === undefined ? "internal" : (active?.kind ?? "server");
    const links =
      kind === "consumer" && remote !== undefined
        ? [{ traceId: remote.traceId, spanId: remote.spanId }]
        : undefined;
    const recorded: Record<string, string | number | boolean> = {
      ...attributes,
      ...(requestId === undefined ? {} : { requestId }),
    };
    let failed: string | undefined;
    const handle: TraceSpan = {
      set: (more) => Object.assign(recorded, more),
      fail: (error) => {
        failed = errorType(error);
      },
    };
    const startMs = Date.now();
    // the span's ids, flags and tracestate (and the call's correlation id) ride in the telemetry context, so a log line
    // inside names them and a message produced inside carries them (`currentMessageTrace`)
    const run = (): Promise<T> =>
      withTelemetryContext(
        {
          traceId: context.traceId,
          spanId: context.spanId,
          traceFlags: context.sampled ? "01" : "00",
          tracestate: active?.carrier?.tracestate,
          correlationId: requestId,
        },
        () => work(handle),
      );
    try {
      return await (this.context === undefined
        ? run()
        : this.context.run(
            { span: context, ...(requestId === undefined ? {} : { requestId }) },
            run,
          ));
    } catch (error) {
      failed ??= errorType(error);
      throw error;
    } finally {
      if (context.sampled)
        this.exporter.push({
          name,
          context,
          ...(parent === undefined ? {} : { parentSpanId: parent.spanId }),
          kind,
          ...(links === undefined ? {} : { links }),
          startMs,
          endMs: Date.now(),
          attributes: recorded,
          ...(failed === undefined ? {} : { error: failed }),
        });
    }
  }

  /**
   * Runs `work` as one inbound call; its first span reads `carrier` when it starts, and is a `server` span, or a
   * `consumer` span linked to the producer's with `options.kind` `consumer`. The carrier's request id and tracestate,
   * when set already, ride in the telemetry context for every log line before that span too.
   */
  continueTrace<T>(
    carrier: TraceCarrier,
    work: () => Promise<T>,
    options?: ContinueTraceOptions,
  ): Promise<T> {
    const kind = options?.kind ?? "server";
    const run = (): Promise<T> =>
      this.context === undefined ? work() : this.context.run({ carrier, kind }, work);
    return withTelemetryContext(
      { correlationId: carrier.requestId, tracestate: carrier.tracestate },
      run,
    );
  }

  /** The current span's `traceparent`, else the inbound call's own, else `undefined`. */
  traceparent(): string | undefined {
    const active = this.context?.getStore();
    if (active?.span !== undefined) return formatTraceparent(active.span);
    const inbound = parseTraceparent(active?.carrier?.traceparent);
    return inbound === undefined ? undefined : formatTraceparent(inbound);
  }

  /** Sends every queued span and resolves once all sends have finished or failed. */
  override flush(): Promise<void> {
    return this.exporter.flush();
  }
}
