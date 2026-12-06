/**
 * Stackra file contract:
 * Purpose: `WorkerHarness`, one Worker running on real workerd through Miniflare, as a `worker` tier test drives it:
 *          `fetch` dispatches an HTTP request through the Worker's `fetch` handler, `scheduled` runs its `scheduled`
 *          handler for one Cron Trigger expression, `queue` delivers one batch to its `queue` handler and answers what it
 *          acked and retried, and `dispose` stops workerd.
 * Boundary: a type only; `startWorkerHarness` makes one. The answers are standard `Response`s and plain objects, so a
 *           test never imports Miniflare's own types.
 * Runtime: node
 * Governing contract: ADR 0542 (decisions 10 and 11).
 */
import type { WorkerHarnessMessage } from "./worker-harness-message.type.ts";
import type { WorkerHarnessQueueOutcome } from "./worker-harness-queue-outcome.type.ts";
import type { WorkerHarnessScheduledOutcome } from "./worker-harness-scheduled-outcome.type.ts";

/** One running Worker. */
export interface WorkerHarness {
  /** The local URL workerd serves on. */
  readonly url: URL;

  /** Dispatches `input` (a path or a URL) through the Worker's `fetch` handler. */
  readonly fetch: (input: string, init?: RequestInit) => Promise<Response>;

  /** Runs the Worker's `scheduled` handler for `cron` at `scheduledTime` (now when unset). */
  readonly scheduled: (
    cron: string,
    scheduledTime?: Date,
  ) => Promise<WorkerHarnessScheduledOutcome>;

  /** Delivers `messages` as one batch of queue `name` to the Worker's `queue` handler. */
  readonly queue: (
    name: string,
    messages: readonly WorkerHarnessMessage[],
  ) => Promise<WorkerHarnessQueueOutcome>;

  /** Stops workerd; the harness cannot be used after it. */
  readonly dispose: () => Promise<void>;
}
