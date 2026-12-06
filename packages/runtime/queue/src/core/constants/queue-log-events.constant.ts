/**
 * Stackra file contract:
 * Purpose: `QUEUE_LOG_EVENTS`, the structured log events of the worker: a job dropped after its last attempt, a failed
 *          `onDeadLetter` hook, a worker loop that could not reach its store, and a heartbeat that was not answered;
 *          on the Workers target (ADR 0542), a Queues message that is not a job, a delivery that failed and is retried,
 *          and an overdue job the minute sweep published again (a lost or dead-lettered message).
 * Boundary: a frozen constant, internal to this package; the worker writes these through the `Logger` port when one is
 *           bound, with the job id, key and attempts and the caught error as `cause`, never the input;
 *           `HeartbeatService` writes the job name and the status code or the error's name, never the URL.
 * Runtime: isomorphic
 * Governing contract: ADR 0147 (structured log events); ADR 0148 (decision 1); ADR 0542 (decision 4).
 */

/** The worker's log events. */
export const QUEUE_LOG_EVENTS = Object.freeze({
  /** A job without a dead letter failed its last attempt and was removed. */
  jobDropped: "queue.job_dropped",
  /** The action's `onDeadLetter` method threw. */
  deadLetterHookFailed: "queue.dead_letter_hook_failed",
  /** A worker loop failed to reserve or record a job and paused. */
  workerFailed: "queue.worker_failed",
  /** A Cloudflare Queues message was not a job (a poison message): it was acknowledged without running. */
  messagePoisoned: "queue.message_poisoned",
  /** A Cloudflare Queues delivery failed before its outcome was recorded; Queues delivers it again after a backoff. */
  deliveryFailed: "queue.delivery_failed",
  /** The minute sweep published an overdue job again: its message was lost or dead-lettered by Queues. */
  jobSwept: "queue.job_swept",
  /** A heartbeat was refused, failed or ran past its timeout (the job name and the status or error name only). */
  heartbeatFailed: "queue.heartbeat_failed",
});
