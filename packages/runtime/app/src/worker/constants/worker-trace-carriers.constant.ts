/**
 * Stackra file contract:
 * Purpose: `WORKER_TRACE_CARRIERS`, the trace carrier of each `fetch` invocation by its request container: the Workers
 *          service runtime opens the invocation inside `Tracer.continueTrace(carrier, ...)` and registers the carrier
 *          here; `runRequestGuards` fills it from the request's W3C `traceparent` and the edge's request id once the
 *          guards pass, as the engine target's `handlers.guard` does, so a call's spans join the caller's trace.
 * Boundary: internal to the `./worker` entry; a `WeakMap`, so a carrier lives exactly as long as its request container
 *           and nothing is kept across invocations. Empty when no `Tracer` is bound.
 * Runtime: worker
 * Governing contract: ADR 0184 (decision 1: one trace across hops); ADR 0542 (decision 1); STA-1572.
 */
import type { TraceCarrier } from "@stackra/contracts";

/** The carrier of each traced invocation, keyed by its request container. */
export const WORKER_TRACE_CARRIERS = new WeakMap<object, TraceCarrier>();
