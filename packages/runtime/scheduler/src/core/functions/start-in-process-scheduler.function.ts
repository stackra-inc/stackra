/**
 * Stackra file contract:
 * Purpose: `startInProcessScheduler(options)`, the service's own cron timer on a self-hosted target that is always on
 *          (loop 1 plan, item A3; ADR 0148 decision 4). When the environment sets `STACKRA_SCHEDULER=in-process`
 *          (Runway's Compose target does), it waits for each minute boundary plus a 50 ms margin (so a timer that
 *          fires a little early never ticks just before the slot) and runs the tick it was given; gen's wiring
 *          (`cron.ts`) passes `SchedulerService.tick` with the member's own cron keys, run through the app's handlers,
 *          which pushes those crons' due runs and the member's stored schedules'. Without the switch it does nothing, so on a managed cloud the
 *          engine's CronJobs stay the only trigger.
 * Boundary: a timer only; the once-per-tick guarantee is `SchedulerService.tick`'s, not this loop's. Every replica runs
 *           this loop, and `tick` lets one runner through per minute (`Locks.tryWith` on the `scheduler:tick` lock,
 *           Postgres by default) and records each fire time (`ScheduleDriver.recordFire`), so a replica that ticks
 *           the same minute pushes nothing. A failed tick is reported and the timer keeps going. The timer does not
 *           hold the process open (`unref`), so a service still stops when the engine stops.
 * Runtime: isomorphic
 * Governing contract: ADR 0148 (decisions 4 and 5); the 2026-12-04 loop 1 plan, step 10, item A3; STA-3273.
 */
import { IN_PROCESS_SCHEDULER } from "#core/constants/in-process-scheduler.constant";
import type { InProcessSchedulerOptions } from "#core/types/in-process-scheduler-options.type";
import type { InProcessScheduler } from "#core/types/in-process-scheduler.type";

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

/** Reports a failed tick on standard error, with no value from the tick's input. */
function reportToStderr(error: unknown): void {
  // oxlint-disable-next-line no-console -- the default reporter when the host passes none; a tick error must show
  console.error("[scheduler] in-process tick failed:", error);
}

/**
 * Starts the in-process scheduler when the environment asks for it.
 *
 * @param options - the tick, and optionally the environment, clock, wait and error reporter.
 * @returns whether it started, the loop's promise and `stop`.
 * @example
 * startInProcessScheduler({
 *   tick: () => app.handlers.run(async (container) => { await container.get(SchedulerService).tick(); }),
 * }); // with STACKRA_SCHEDULER=in-process: one tick per minute, one runner across the replicas
 */
export function startInProcessScheduler(options: InProcessSchedulerOptions): InProcessScheduler {
  // oxlint-disable-next-line stackra/no-raw-env -- the switch is a deploy-time variable read once at boot, before any container exists
  const env = options.env ?? globalThis.process?.env ?? {};
  if (env[IN_PROCESS_SCHEDULER.variable] !== IN_PROCESS_SCHEDULER.value)
    return { started: false, done: Promise.resolve(), stop: () => undefined };
  const now = options.now ?? (() => Date.now());
  const wait = options.wait ?? realWait;
  const onError = options.onError ?? reportToStderr;
  const controller = new AbortController();
  const interval = IN_PROCESS_SCHEDULER.intervalMs;
  const loop = async (): Promise<void> => {
    while (!controller.signal.aborted) {
      // oxlint-disable-next-line no-await-in-loop -- one wait, then one tick, each after the one before
      await wait(interval - (now() % interval) + IN_PROCESS_SCHEDULER.marginMs, controller.signal);
      if (controller.signal.aborted) break;
      try {
        // oxlint-disable-next-line no-await-in-loop -- see above
        await options.tick();
      } catch (error) {
        onError(error);
      }
    }
  };
  return { started: true, done: loop(), stop: () => controller.abort() };
}
