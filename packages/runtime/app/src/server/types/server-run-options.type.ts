/**
 * Stackra file contract:
 * Purpose: `ServerRunOptions`, the second argument of `ServerHandlers.run`: whether the call passes the load-shedding
 *          bulkhead, and the request's abort signal. A cron run says `shed: false`: Encore never retries a failed
 *          CronJob invocation and a fired action moves no watermark, so a cron run turned away would be lost for good.
 *          An HTTP call passes its request's `signal`, so a client that goes away while its call waits for a place
 *          leaves the queue at once instead of holding a place for up to `maxQueueWaitMs` (STA-1467). A generated
 *          consumer (a queue or event subscription) passes the delivered message as `consume`, so the call continues
 *          its producer's trace as a consumer span under the producer's correlation id; a generated cron adapter
 *          passes `firing`, so the run mints its `run_` id and opens the firing's root span (ADR 0147 amendment of
 *          2026-12-09 (b)).
 * Boundary: a type only. The generated adapters pass it; a service never calls `run` itself. `consume` and `firing`
 *           are exclusive in practice (a generated adapter passes one or neither); `consume` wins when both are given.
 * Runtime: node
 * Governing contract: ADR 0295 (decision 8); ADR 0148 (decision 6: the cron run); STA-1467 (load shedding); ADR 0147
 *                     (amendment of 2026-12-09 (b): trace context across every async hop); STA-3951.
 */

/** How `ServerHandlers.run` admits one call. */
export interface ServerRunOptions {
  /**
   * `false` skips the bulkhead: the call starts at once, however many are in flight, and is never turned away as
   * overloaded. Still counted in flight (a drain waits for it) and still refused while the app drains. Default `true`.
   */
  readonly shed?: boolean;

  /**
   * The request's abort signal. When it has aborted, or aborts while the call waits for a bulkhead place, the call
   * takes no place, leaves the queue at once and rejects with the signal's reason; it never runs.
   */
  readonly signal?: AbortSignal;

  /**
   * The message a generated consumer delivers: its `destination` (the topic: `queue.default`, `orders.order.paid.v1`)
   * and the delivered `message` itself, whose trace context the call continues (`messageTraceOf`,
   * `continueMessageTrace`): a consumer span `process <destination>` linked to the producer's span, under the
   * producer's correlation id instead of a fresh one.
   */
  readonly consume?: { readonly destination: string; readonly message: unknown };

  /**
   * The cron firing a generated cron adapter runs: its `name` (the CronJob's id). The call runs under a fresh `run_`
   * id as its correlation id, in the firing's root span `cron <name>` (`runCronFiring`), so the jobs it pushes carry
   * the run id and the firing's trace.
   */
  readonly firing?: { readonly name: string };
}
