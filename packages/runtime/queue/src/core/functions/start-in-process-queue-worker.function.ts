/**
 * Stackra file contract:
 * Purpose: `startInProcessQueueWorker(options)`, the service's own queue worker on a self-hosted target that is
 *          always on (STA-3273, round 4). A self-hosted host has no separate worker deployment, so with the default
 *          `postgres` queue driver nothing would run the jobs a request or a cron tick stores. When the environment
 *          sets `STACKRA_QUEUE_WORKER=in-process` (Runway's Compose target does), it runs one loop per queue: each
 *          calls the work it was given (gen's `queues.ts` passes `QueueWorkerService.work`, which reserves the next
 *          due job, runs it through the action pipeline and waits a second when none is due) until `stop`. Without
 *          the switch it does nothing, so on a managed cloud the broker subscriptions or a worker deployment stay the
 *          only runners.
 * Boundary: a loop only; that each job runs once is the driver's guarantee (the Postgres driver reserves a job for one
 *           worker with `for update skip locked`), so every replica may run these loops. When a queue's work rejects
 *           (the store is down), the error is reported and the loop starts the work again after five seconds; when it
 *           returns with no error before the stop, the loop waits one second before it starts it again, so it never
 *           spins a CPU. The wait
 *           does not hold the process open (`unref`), so a service still stops when the engine stops.
 * Runtime: isomorphic
 * Governing contract: ADR 0148 (decision 6: the worker runs each job through the pipeline); the 2026-12-04 loop 1
 *                     plan, step 10, item A3; STA-3273.
 */
import { IN_PROCESS_QUEUE_WORKER } from "#core/constants/in-process-queue-worker.constant";
import type { InProcessQueueWorker } from "#core/types/in-process-queue-worker.type";
import type { InProcessQueueWorkerOptions } from "#core/types/in-process-queue-worker-options.type";

/** Waits `milliseconds` on an unref'd timer, or less when `signal` aborts. */
function realWait(milliseconds: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve) => {
    if (signal.aborted) {
      resolve();
      return;
    }
    const done = (): void => {
      clearTimeout(timer);
      signal.removeEventListener("abort", done);
      resolve();
    };
    const timer = setTimeout(done, milliseconds);
    // A timer must not keep a stopping service alive (Node only; other runtimes have no `unref`).
    (timer as { unref?: () => void }).unref?.();
    signal.addEventListener("abort", done, { once: true });
  });
}

/** Reports a failed run of a queue's work on standard error. */
function reportToStderr(error: unknown): void {
  // oxlint-disable-next-line no-console -- the default reporter when the host passes none; a worker error must show
  console.error("[queue] in-process worker failed:", error);
}

/**
 * Starts the in-process queue worker when the environment asks for it.
 *
 * @param options - the queues and their work, and optionally the environment, wait and error reporter.
 * @returns whether it started, the loops' promise and `stop`.
 * @example
 * startInProcessQueueWorker({
 *   queues: ["default"],
 *   work: async (queue, signal) => {
 *     const worker = await app.handlers.run((container) => container.get(QueueWorkerService));
 *     await worker.work(queue, { signal });
 *   },
 * }); // with STACKRA_QUEUE_WORKER=in-process: every replica works the stored jobs, each job once
 */
export function startInProcessQueueWorker(
  options: InProcessQueueWorkerOptions,
): InProcessQueueWorker {
  // oxlint-disable-next-line stackra/no-raw-env -- the switch is a deploy-time variable read once at boot, before any container exists
  const env = options.env ?? globalThis.process?.env ?? {};
  if (env[IN_PROCESS_QUEUE_WORKER.variable] !== IN_PROCESS_QUEUE_WORKER.value)
    return { started: false, done: Promise.resolve(), stop: () => undefined };
  const wait = options.wait ?? realWait;
  const onError = options.onError ?? reportToStderr;
  const controller = new AbortController();
  const loop = async (queue: string): Promise<void> => {
    while (!controller.signal.aborted) {
      try {
        // oxlint-disable-next-line no-await-in-loop -- the work runs until the signal aborts; it starts again only after it ends
        await options.work(queue, controller.signal);
        // Work that ends with no error before the stop (a missing queue) starts again only after a pause, never at once.
        // oxlint-disable-next-line no-await-in-loop -- one pause between two runs of the work
        if (!controller.signal.aborted)
          await wait(IN_PROCESS_QUEUE_WORKER.idleMs, controller.signal);
      } catch (error) {
        onError(error);
        // oxlint-disable-next-line no-await-in-loop -- one pause after a failure, before the next run
        await wait(IN_PROCESS_QUEUE_WORKER.restartMs, controller.signal);
      }
    }
  };
  const done = Promise.all(options.queues.map((queue) => loop(queue))).then(() => undefined);
  return { started: true, done, stop: () => controller.abort() };
}
