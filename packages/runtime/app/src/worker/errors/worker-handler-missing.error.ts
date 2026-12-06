/**
 * Stackra file contract:
 * Purpose: `WorkerHandlerMissingError`, what the Workers service runtime reports when the runtime hands it a queue
 *          batch or a Cron Trigger firing the generated entry has no handler for: a queue or a cron expression bound in
 *          wrangler but absent from the entry's `queues` or `crons` (the facts and the deployed config drifted).
 * Boundary: a plain `Error`, not a refusal: no caller receives it. It is reported once; the batch is retried (so no
 *           message is lost while the drift is fixed) and the firing is dropped without a runtime retry. It names the
 *           queue or the expression only, never a message body.
 * Runtime: worker
 * Governing contract: ADR 0542 (decisions 2 and 4); ADR 0232 (decision 8: report once).
 */

/**
 * No handler for a queue or a cron expression.
 *
 * @example
 * reporter.report(new WorkerHandlerMissingError("queue", "orders-order-paid-v1"));
 */
export class WorkerHandlerMissingError extends Error {
  /** Which handler map was asked. */
  readonly handler: "queue" | "cron";

  /** The queue name or cron expression that has no handler. */
  readonly subject: string;

  /**
   * @param handler - `queue` or `cron`.
   * @param subject - the queue name or the cron expression.
   */
  constructor(handler: "queue" | "cron", subject: string) {
    super(
      handler === "queue"
        ? `no handler for the queue ${subject}: its batch is retried; regenerate the Workers entry (stackra gen) and deploy`
        : `no handler for the Cron Trigger ${subject}: the firing is dropped; regenerate the Workers entry (stackra gen) and deploy`,
    );
    this.name = "WorkerHandlerMissingError";
    this.handler = handler;
    this.subject = subject;
  }
}
