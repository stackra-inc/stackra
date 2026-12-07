/**
 * Stackra file contract:
 * Purpose: `QUEUE_CONFORMANCE_CASES`, the rules of the `QueueDriver` port as runnable cases: a unique key held while a
 *          job waits, a retry that waits for its time, priority first, the least busy scope next, a scope's running
 *          cap, a throttle release that gives the attempt back, a dead letter and its redrive, and batch counts.
 * Boundary: test code only, in the `./testing` entry, vendor-neutral and free of any test framework. Each case gets a
 *           fresh, empty driver and fixed instants, so no clock runs. Cases that reserve need a polled store (memory,
 *           Postgres); a broker-delivered driver skips them by id.
 * Runtime: isomorphic
 * Governing contract: ADR 0148 (decisions 1, 2 and 3); ADR 0142.
 */
import { Duration } from "@stackra/contracts";
import type { PublicId } from "@stackra/contracts";

import { JobStatus } from "#contracts/index";
import type { QueueDriver, QueuedJob } from "#contracts/index";
import { jsonMismatch } from "#testing/functions/json-mismatch.function";
import type { QueueConformanceCase } from "#testing/types/queue-conformance-case.type";

/** Noon on 2026-10-24 plus `seconds`. */
const at = (seconds: number): Date => new Date(Date.UTC(2026, 9, 24, 12, 0, seconds));

/** A waiting job of queue `conformance`, due at noon, with `fields` on top. */
function jobOf(id: PublicId<"job">, fields: Partial<QueuedJob> = {}): QueuedJob {
  return {
    id,
    queue: "conformance",
    key: "conformance.job.run@1",
    input: { n: 1 },
    status: JobStatus.Waiting,
    attempts: 0,
    runAt: at(0),
    lease: Duration.seconds(60),
    ...fields,
  };
}

/** The job `driver` reserves of `queue` at `now`, loaded as the claim names it. */
async function reserved(
  driver: QueueDriver,
  queue: string | undefined,
  now: Date,
): Promise<QueuedJob | undefined> {
  const claim = await driver.reserve(queue, now);
  return claim === undefined ? undefined : driver.load(claim.id);
}

/** A scope node. */
const scope = (id: PublicId<"scp">) => ({ id, path: `platform.${id}` });

const failure = { code: "conformance", message: "conformance" };

/** Every case, in run order. */
export const QUEUE_CONFORMANCE_CASES: readonly QueueConformanceCase[] = [
  {
    id: "queue.unique",
    run: async (driver) => [
      ...jsonMismatch("first push", await driver.push(jobOf("job_a", { uniqueKey: "u" })), true),
      ...jsonMismatch("second push", await driver.push(jobOf("job_b", { uniqueKey: "u" })), false),
    ],
  },
  {
    id: "queue.retry-waits",
    run: async (driver) => {
      await driver.push(jobOf("job_a"));
      const first = await reserved(driver, "conformance", at(1));
      await driver.retry("job_a", at(30), failure);
      const early = await reserved(driver, "conformance", at(10));
      const late = await reserved(driver, "conformance", at(30));
      return [
        ...jsonMismatch("first attempt", first?.attempts, 1),
        ...jsonMismatch("before its time", early?.id, undefined),
        ...jsonMismatch(
          "at its time",
          [late?.id, late?.attempts, late?.lastError],
          ["job_a", 2, failure],
        ),
      ];
    },
  },
  {
    id: "queue.priority",
    run: async (driver) => {
      await driver.push(jobOf("job_low", { runAt: at(0) }));
      await driver.push(jobOf("job_high", { runAt: at(5), priority: 10 }));
      return jsonMismatch(
        "highest priority first",
        (await reserved(driver, undefined, at(10)))?.id,
        "job_high",
      );
    },
  },
  {
    id: "queue.fair-scopes",
    run: async (driver) => {
      const busy = scope("scp_busy");
      await driver.push(jobOf("job_b1", { scope: busy, runAt: at(0) }));
      await driver.push(jobOf("job_b2", { scope: busy, runAt: at(1) }));
      await driver.push(jobOf("job_q1", { scope: scope("scp_quiet"), runAt: at(2) }));
      const first = await reserved(driver, undefined, at(10));
      const second = await reserved(driver, undefined, at(10));
      return [
        ...jsonMismatch("oldest first while no scope runs", first?.id, "job_b1"),
        ...jsonMismatch("then the scope with fewer running jobs", second?.id, "job_q1"),
      ];
    },
  },
  {
    id: "queue.scope-cap",
    run: async (driver) => {
      const capped = scope("scp_capped");
      await driver.push(jobOf("job_c1", { scope: capped, scopeConcurrency: 1, runAt: at(0) }));
      await driver.push(jobOf("job_c2", { scope: capped, scopeConcurrency: 1, runAt: at(1) }));
      const first = await reserved(driver, undefined, at(10));
      const blocked = await reserved(driver, undefined, at(10));
      await driver.remove("job_c1");
      const freed = await reserved(driver, undefined, at(10));
      return [
        ...jsonMismatch("first of the scope", first?.id, "job_c1"),
        ...jsonMismatch("none past the cap", blocked?.id, undefined),
        ...jsonMismatch("the next once one ends", freed?.id, "job_c2"),
      ];
    },
  },
  {
    id: "queue.release",
    run: async (driver) => {
      await driver.push(jobOf("job_a"));
      await reserved(driver, undefined, at(1));
      await driver.release("job_a", at(20));
      const early = await reserved(driver, undefined, at(10));
      const later = await reserved(driver, undefined, at(20));
      return [
        ...jsonMismatch("waits until released time", early?.id, undefined),
        ...jsonMismatch("the attempt was given back", later?.attempts, 1),
      ];
    },
  },
  {
    id: "queue.dead-letter",
    run: async (driver) => {
      await driver.push(jobOf("job_a"));
      await reserved(driver, undefined, at(1));
      await driver.deadLetter("job_a", failure);
      const dead = await driver.deadLetters("conformance", 10);
      const claimed = await driver.claimDead({ queue: "conformance", limit: 10 });
      const one = await driver.claimDead({ id: "job_a", limit: 1 });
      const redriven = await driver.redrive("job_a", at(5));
      const again = await reserved(driver, undefined, at(5));
      return [
        ...jsonMismatch(
          "dead letters",
          dead.map((job) => [job.id, job.status]),
          [["job_a", "dead"]],
        ),
        ...jsonMismatch(
          "claimed",
          [claimed.map((claim) => claim.id), one.map((claim) => claim.id)],
          [["job_a"], ["job_a"]],
        ),
        ...jsonMismatch("redrive", redriven, true),
        ...jsonMismatch("redriven attempt", again?.attempts, 1),
      ];
    },
  },
  {
    id: "queue.batch",
    run: async (driver) => {
      await driver.openBatch({ id: "jbt_conformance", total: 3, done: 0, failed: 0 });
      await driver.settleBatch("jbt_conformance", false);
      const settled = await driver.settleBatch("jbt_conformance", true);
      return [
        ...jsonMismatch("settled", settled, {
          id: "jbt_conformance",
          total: 3,
          done: 1,
          failed: 1,
        }),
        ...jsonMismatch("read", await driver.batch("jbt_conformance"), settled),
        ...jsonMismatch("unknown", await driver.batch("jbt_missing"), undefined),
      ];
    },
  },
];
