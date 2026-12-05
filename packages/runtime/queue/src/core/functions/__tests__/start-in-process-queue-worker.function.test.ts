/**
 * Stackra file contract:
 * Purpose: unit tests of `startInProcessQueueWorker` (STA-3273, round 4):
 *          - without `STACKRA_QUEUE_WORKER=in-process` nothing starts and the work never runs;
 *          - with it, one loop per queue runs the work with the worker's signal, and `stop` aborts that signal and
 *            ends every loop;
 *          - a failed run is reported, the loop waits the restart pause, then works the queue again;
 *          - work that returns with no error is started again only after the idle pause;
 *          - two replicas' workers over one shared store run each stored job exactly once.
 * Boundary: test only; the memory queue driver stands for the shared store (its `reserve` hands a job to one caller,
 *           as the Postgres driver's `for update skip locked` does), and the wait is a stub, so no real timer runs.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0148 (decision 6); the 2026-12-04 loop 1 plan, step 10, item A3.
 */
import { Duration } from "@stackra/contracts";
import type { PublicId } from "@stackra/contracts";
import { describe, expect, it } from "@stackra/testing";

import { JobStatus } from "#contracts/index";
import { MemoryQueueDriver } from "#core/drivers/memory-queue.driver";
import { startInProcessQueueWorker } from "#core/functions/start-in-process-queue-worker.function";

/** The switch on. */
const ON = { STACKRA_QUEUE_WORKER: "in-process" };

/** Resolves when `signal` aborts. */
function aborted(signal: AbortSignal): Promise<void> {
  return new Promise((resolve) => {
    if (signal.aborted) resolve();
    else signal.addEventListener("abort", () => resolve(), { once: true });
  });
}

/** Lets pending promise work run. */
const settle = (): Promise<void> =>
  new Promise((resolve) => {
    setTimeout(resolve, 0);
  });

describe("startInProcessQueueWorker", () => {
  it("does nothing without the switch", async () => {
    const worked: string[] = [];
    const worker = startInProcessQueueWorker({
      queues: ["default"],
      env: { STACKRA_QUEUE_WORKER: "off" },
      work: async (queue) => {
        worked.push(queue);
      },
    });
    await worker.done;
    expect(worker.started).toBe(false);
    expect(worked).toEqual([]);
  });

  it("runs one loop per queue with the worker's signal, and stop ends them", async () => {
    const worked: string[] = [];
    const worker = startInProcessQueueWorker({
      queues: ["default", "maintenance"],
      env: ON,
      work: async (queue, signal) => {
        worked.push(queue);
        await aborted(signal);
      },
    });
    await settle();
    expect(worker.started).toBe(true);
    expect(worked).toEqual(["default", "maintenance"]);
    worker.stop();
    await worker.done;
    expect(worked).toEqual(["default", "maintenance"]);
  });

  it("reports a failed run, pauses, and works the queue again", async () => {
    const errors: unknown[] = [];
    const pauses: number[] = [];
    let runs = 0;
    const worker = startInProcessQueueWorker({
      queues: ["default"],
      env: ON,
      wait: async (milliseconds) => {
        pauses.push(milliseconds);
      },
      onError: (error) => errors.push(error),
      work: async (_queue, signal) => {
        runs += 1;
        if (runs === 1) throw new Error("store down");
        await aborted(signal);
      },
    });
    await settle();
    expect(runs).toBe(2);
    expect(pauses).toEqual([5000]);
    expect(errors.map((error) => (error as Error).message)).toEqual(["store down"]);
    worker.stop();
    await worker.done;
  });

  it("pauses between runs of work that returns with no error, so it never spins (review LOW)", async () => {
    const pauses: number[] = [];
    let runs = 0;
    const worker = startInProcessQueueWorker({
      queues: ["default"],
      env: ON,
      wait: async (milliseconds) => {
        pauses.push(milliseconds);
        if (pauses.length === 3) worker.stop();
      },
      // the work returns at once, as it does when its queue is missing
      work: async () => {
        runs += 1;
      },
    });
    await worker.done;
    expect(runs).toBe(3);
    expect(pauses).toEqual([1000, 1000, 1000]);
  });

  it("runs each stored job once across two replicas over one store", async () => {
    const store = new MemoryQueueDriver();
    const at = new Date(Date.UTC(2026, 11, 5, 12, 0, 0));
    for (const id of ["job_1", "job_2", "job_3", "job_4"] as PublicId<"job">[])
      // oxlint-disable-next-line no-await-in-loop -- four jobs stored before the workers start
      await store.push({
        id,
        queue: "default",
        key: "digest.digest.tick@1",
        input: {},
        status: JobStatus.Waiting,
        attempts: 0,
        runAt: at,
        lease: Duration.seconds(60),
      });
    const ran: Record<string, string[]> = { a: [], b: [] };
    // Each replica's work reserves due jobs until none is left, then waits for the stop, as `QueueWorkerService.work`.
    const replica = (name: "a" | "b") =>
      startInProcessQueueWorker({
        queues: ["default"],
        env: ON,
        work: async (queue, signal) => {
          for (;;) {
            // oxlint-disable-next-line no-await-in-loop -- one reservation after another, as the worker's loop
            const claim = await store.reserve(queue, at);
            if (claim === undefined) break;
            ran[name]?.push(claim.id);
            // oxlint-disable-next-line no-await-in-loop -- the next replica's turn, so the two interleave
            await settle();
          }
          await aborted(signal);
        },
      });
    const workers = [replica("a"), replica("b")];
    for (let step = 0; step < 10; step += 1)
      // oxlint-disable-next-line no-await-in-loop -- lets both loops drain the store
      await settle();
    for (const worker of workers) worker.stop();
    await Promise.all(workers.map((worker) => worker.done));
    // oxlint-disable-next-line unicorn/no-array-sort -- sorts a copy made here; toSorted is ES2023 and the base lib is ES2022
    const all = [...(ran["a"] ?? []), ...(ran["b"] ?? [])].sort();
    expect(all).toEqual(["job_1", "job_2", "job_3", "job_4"]);
    expect(ran["a"]?.length).toBeGreaterThan(0);
    expect(ran["b"]?.length).toBeGreaterThan(0);
  });
});
