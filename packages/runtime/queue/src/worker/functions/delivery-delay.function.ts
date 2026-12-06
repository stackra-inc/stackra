/**
 * Stackra file contract:
 * Purpose: `deliveryDelay`, the whole seconds a Cloudflare Queues message is retried after: until an instant (a job
 *          not due yet), or after a failed delivery's backoff on the job curve (`JOB_BACKOFF`, by the message's
 *          delivery attempts). Always from 1 second to Queues' 12-hour cap, so `message.retry` never rejects it.
 * Boundary: pure apart from the backoff's jitter. Internal to this package.
 * Runtime: worker
 * Governing contract: ADR 0542 (decision 4); ADR 0148 (decision 1: retries with backoff and jitter).
 */
import { backoffDelay } from "@stackra/contracts";

import { JOB_BACKOFF } from "#core/constants/job-backoff.constant";
import { CLOUDFLARE_QUEUES_LIMITS } from "#worker/constants/cloudflare-queues-limits.constant";

/** `seconds` rounded up into Queues' accepted range. */
function bounded(seconds: number): number {
  return Math.min(CLOUDFLARE_QUEUES_LIMITS.maxDelaySeconds, Math.max(1, Math.ceil(seconds)));
}

/**
 * The seconds to wait: until `until` from `now`, or after delivery attempt `attempts` failed.
 *
 * @example
 * deliveryDelay({ until: "2026-12-06T10:00:30Z" }, new Date("2026-12-06T10:00:00Z")); // 30
 * deliveryDelay({ attempts: 2 }, now); // about 20 (the job curve, with jitter)
 */
export function deliveryDelay(
  wait: { readonly until: string } | { readonly attempts: number },
  now: Date,
): number {
  if ("until" in wait) return bounded((Date.parse(wait.until) - now.getTime()) / 1000 || 1);
  return bounded(backoffDelay(JOB_BACKOFF, Math.max(1, Math.trunc(wait.attempts))) / 1000);
}
