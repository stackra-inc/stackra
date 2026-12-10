/**
 * Stackra file contract:
 * Purpose: `BrokerMessage`, one message a `BrokerPublisher` hands to a broker topic: its id, which subscribers
 *          deduplicate by, its JSON body, how long a broker that can hold a message should hold it first, and the trace
 *          context of its producer (`traceparent`, `tracestate`, `correlationId`: a `MessageTrace` of
 *          @stackra/contracts), which every generated consumer continues (`continueMessageTrace`).
 * Boundary: a type only, JSON-safe: the body is plain data (an integration event envelope, a job), never a class
 *           instance. A broker delivers at least once, so every subscriber treats the id as its deduplication key.
 *           `delaySeconds` is a hint, never part of the delivered message: a broker that holds messages (Cloudflare
 *           Queues, up to its 12-hour cap) delivers it that much later; one that cannot (memory, Valkey streams, Encore
 *           Pub/Sub) delivers at once and the consumer refuses a job that is not due, so it comes again (ADR 0542).
 *           The trace fields are ids only and optional; a transport that keeps only the id and body (Valkey streams)
 *           drops them, and the consumer reads the same fields from the body (a job's or an envelope's meta).
 * Runtime: isomorphic
 * Governing contract: ADR 0148 (decision 3: Encore Pub/Sub and Valkey drivers); ADR 0142 (decision 1: transports are
 *                     drivers); ADR 0141 (decision 2: ids); ADR 0147 (amendment of 2026-12-09 (b): trace context across
 *                     every async hop).
 */

/** A message for a broker topic. */
export interface BrokerMessage {
  /** Unique per message; subscribers deduplicate by it. */
  readonly id: string;

  /** The JSON body. */
  readonly body: unknown;

  /** Seconds a broker that can hold a message waits before it delivers this one; absent or `0`, at once. */
  readonly delaySeconds?: number;

  /**
   * The W3C `traceparent` of the span that produced it (`currentMessageTrace`), which the consumer continues as a
   * consumer span linked to it; absent when it was produced outside every span.
   */
  readonly traceparent?: string;

  /** The vendor `tracestate` beside `traceparent`, passed on as it came. */
  readonly tracestate?: string;

  /** The producing request's correlation id, which the consumer runs under. */
  readonly correlationId?: string;
}
