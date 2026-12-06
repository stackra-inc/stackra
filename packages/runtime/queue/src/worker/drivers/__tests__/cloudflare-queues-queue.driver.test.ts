/**
 * Stackra file contract:
 * Purpose: unit tests of `CloudflareQueuesQueueDriver`: it is the `QueueDriver` port; a push stores the row and
 *          publishes `queue.<name>` with the delay until `runAt` (none when due, Queues' 12-hour cap when later), a
 *          unique conflict publishes nothing, `reserve` answers no job; a delivery claims its row once (a duplicate is
 *          not due until the lease ends), a row not due refuses `job_not_due` with its time, a row not visible yet is
 *          retried within the commit grace and settled after it, a dead, removed or rescheduled row settles, and a job
 *          due past the cap hops; a retry and a release publish before they update the row (and a failed publish leaves
 *          the row running for the sweep); dead letters, redrive (published again) and batches use the row store; the
 *          sweep reserves an overdue job and republishes it with its attempt given back. The shared `QueueDriver`
 *          conformance suite runs through a delivering view (Queues' delivery standing in for `reserve`), less the
 *          ordering cases Queues does not keep.
 * Boundary: test only; a stand-in database answers the driver's statements with the rows Postgres would, and a
 *           recording broker keeps what was published. The SQL and row-level security run in the integration tier.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0269; ADR 0542 (decision 4); ADR 0148 (decisions 1, 2 and 3); ADR 0142.
 */
import { buildConfig } from "@stackra/config";
import { Clock, Duration } from "@stackra/contracts";
import type { PublicId } from "@stackra/contracts";
import { describe, expect, it } from "@stackra/testing";

import { QueueConfig } from "#config/queue.config";
import { JobStatus, QueueDriver } from "#contracts/index";
import type { QueuedJob } from "#contracts/index";
import { JobClaimNotLoadedError } from "#core/errors/job-claim-not-loaded.error";
import { JobNotDueError } from "#core/errors/job-not-due.error";
import { JobSettledError } from "#core/errors/job-settled.error";
import { runQueueConformance } from "#testing/functions/run-queue-conformance.function";
import { deliveringView } from "#worker/__tests__/fixtures/delivering-view.fixture";
import { jobsTable } from "#worker/__tests__/fixtures/jobs-table.fixture";
import { RecordingBroker } from "#worker/__tests__/fixtures/recording-broker.fixture";
import { CloudflareQueuesQueueDriver } from "#worker/drivers/cloudflare-queues-queue.driver";

const NOON = new Date(Date.UTC(2026, 11, 6, 12));

/** `seconds` after noon. */
const at = (seconds: number): Date => new Date(NOON.getTime() + seconds * 1000);

/** A clock a test moves. */
class ManualClock extends Clock {
  time = NOON.getTime();

  now(): Date {
    return new Date(this.time);
  }
}

/** A waiting job of queue `notes`, due at noon, with `fields` on top. */
function jobOf(id: string, fields: Partial<QueuedJob> = {}): QueuedJob {
  return {
    id: id as PublicId<"job">,
    queue: "notes",
    key: "notes.note.index@1",
    input: { noteId: "not_1" },
    status: JobStatus.Waiting,
    attempts: 0,
    runAt: NOON,
    lease: Duration.minutes(6),
    ...fields,
  };
}

/** A driver over a fresh table and broker, with `values` as `queue` config. */
function setup(values: Record<string, unknown> = {}) {
  const table = jobsTable();
  const broker = new RecordingBroker(table.log);
  const clock = new ManualClock();
  const driver = new CloudflareQueuesQueueDriver(
    broker,
    table.database,
    clock,
    // Runway values are partial text (`"20s"`), read by the schema, so they are not typed as the fields are.
    buildConfig(QueueConfig, { values: values as never }),
  );
  return { ...table, broker, clock, driver };
}

/** The refusal `work` rejects with. */
async function refusal(work: () => Promise<unknown>): Promise<unknown> {
  try {
    await work();
  } catch (error) {
    return error;
  }
  throw new Error("expected a rejection");
}

describe(CloudflareQueuesQueueDriver, () => {
  it("is the QueueDriver port", () => {
    expect(setup().driver).toBeInstanceOf(QueueDriver);
  });

  it("stores a pushed job and publishes it to its queue's topic, due at once", async () => {
    const { driver, broker, rows, log } = setup();
    expect(await driver.push(jobOf("job_a"))).toBe(true);
    expect(rows.get("job_a")?.status).toBe("waiting");
    expect(broker.sent).toHaveLength(1);
    expect(broker.sent[0]?.topic).toBe("queue.notes");
    expect(broker.sent[0]?.message.id).toBe("job_a");
    expect(broker.sent[0]?.message.delaySeconds).toBeUndefined();
    expect(log.indexOf("publish:job_a")).toBeGreaterThan(
      log.findIndex((line) => line.startsWith("sql:insert")),
    );
  });

  it("publishes a wake-up for the row, never the job's input", async () => {
    const { driver, broker } = setup();
    await driver.push(
      jobOf("job_big", {
        input: { pad: "x".repeat(200_000) },
        scope: { id: "scp_t1" as PublicId<"scp">, path: "platform.app.t1" },
        idempotencyKey: "idem_1",
      }),
    );
    const body = broker.sentAt(0).message.body as Record<string, unknown>;
    expect(Object.keys(body).sort()).toEqual(
      ["attempts", "id", "key", "lease", "queue", "runAt", "scope", "status"].sort(),
    );
    expect(JSON.stringify(body).length).toBeLessThan(1024);
    expect(broker.deliveredAt(0).scope).toEqual({ id: "scp_t1", path: "platform.app.t1" });
  });

  it("answers the whole job from its row when a wake-up is claimed", async () => {
    const { driver, broker } = setup();
    await driver.push(jobOf("job_a"));
    expect((await driver.claim(broker.deliveredAt(0), at(1))).input).toEqual({ noteId: "not_1" });
  });

  it("holds a delayed job until its runAt, and one past Queues' cap for the cap", async () => {
    const { driver, broker } = setup();
    await driver.push(jobOf("job_soon", { runAt: at(90.2) }));
    await driver.push(jobOf("job_later", { runAt: at(3 * 24 * 3600) }));
    expect(broker.sent.map((sent) => sent.message.delaySeconds)).toEqual([91, 43_200]);
  });

  it("publishes nothing when a live job holds the unique key", async () => {
    const { driver, broker } = setup();
    expect(await driver.push(jobOf("job_a", { uniqueKey: "u" }))).toBe(true);
    expect(await driver.push(jobOf("job_b", { uniqueKey: "u" }))).toBe(false);
    expect(broker.sent.map((sent) => sent.message.id)).toEqual(["job_a"]);
  });

  it("reserves no job: Queues delivers", async () => {
    const { driver } = setup();
    await driver.push(jobOf("job_a"));
    expect(await driver.reserve(undefined, at(60))).toBeUndefined();
    expect(await driver.reserve("notes", at(60))).toBeUndefined();
  });

  it("claims a delivered job once, with one more attempt held for its lease", async () => {
    const { driver, broker, rows } = setup();
    await driver.push(jobOf("job_a"));
    const job = broker.deliveredAt(0);
    const claimed = await driver.claim(job, at(1));
    expect([claimed.status, claimed.attempts]).toEqual([JobStatus.Running, 1]);
    expect(rows.get("job_a")?.locked_until).toEqual(at(1 + 6 * 60));
    const duplicate = await refusal(() => driver.claim(job, at(2)));
    expect(duplicate).toBeInstanceOf(JobNotDueError);
    expect((duplicate as JobNotDueError).runAt).toBe(at(361).toISOString());
  });

  it("claims a running job again once its lease lapsed", async () => {
    const { driver, broker } = setup();
    await driver.push(jobOf("job_a"));
    const job = broker.deliveredAt(0);
    await driver.claim(job, at(1));
    expect((await driver.claim(job, at(361))).attempts).toBe(2);
  });

  it("refuses a job delivered before its row is due with the row's time", async () => {
    const { driver, broker } = setup();
    await driver.push(jobOf("job_a", { runAt: at(30) }));
    const error = await refusal(() => driver.claim(broker.deliveredAt(0), at(10)));
    expect(error).toBeInstanceOf(JobNotDueError);
    expect((error as JobNotDueError).runAt).toBe(at(30).toISOString());
  });

  it("retries a row not visible yet within the commit grace, then settles it", async () => {
    const { driver } = setup({ cloudflareQueues: { commitGrace: "20s" } });
    const job = jobOf("job_uncommitted");
    const early = await refusal(() => driver.claim(job, at(1)));
    expect(early).toBeInstanceOf(JobNotDueError);
    expect((early as JobNotDueError).runAt).toBe(at(6).toISOString());
    const last = await refusal(() => driver.claim(job, at(18)));
    expect((last as JobNotDueError).runAt).toBe(at(20).toISOString());
    expect(await refusal(() => driver.claim(job, at(20)))).toBeInstanceOf(JobSettledError);
  });

  it("settles at once an early delivery (a capped delay) whose row is not visible", async () => {
    const { driver } = setup({ cloudflareQueues: { commitGrace: "20s" } });
    // Due in three days and delivered at the 12-hour cap: its push settled hours ago, so nothing waits for the due time.
    const job = jobOf("job_gone", { runAt: at(3 * 24 * 3600) });
    expect(await refusal(() => driver.claim(job, at(43_200)))).toBeInstanceOf(JobSettledError);
  });

  it("settles a delivery of a dead, removed or rescheduled job", async () => {
    const { driver, broker } = setup();
    await driver.push(jobOf("job_dead"));
    await driver.push(jobOf("job_done"));
    await driver.push(jobOf("job_moved"));
    const [dead, done, moved] = [0, 1, 2].map((index) => broker.deliveredAt(index));
    if (dead === undefined || done === undefined || moved === undefined)
      throw new Error("three pushes");
    await driver.claim(dead, at(1));
    await driver.deadLetter("job_dead", { code: "x", message: "x" });
    await driver.claim(done, at(1));
    await driver.remove("job_done");
    await driver.claim(moved, at(1));
    await driver.retry("job_moved", at(120), { code: "x", message: "x" });
    // Before the retry is due: the moved job's own retry message carries it, so this one settles.
    for (const job of [dead, done, moved])
      expect(await refusal(() => driver.claim(job, at(100)))).toBeInstanceOf(JobSettledError);
  });

  it("hops a job due past Queues' cap with a fresh message and settles the early delivery", async () => {
    const { driver, broker, clock } = setup();
    const runAt = at(3 * 24 * 3600);
    await driver.push(jobOf("job_far", { runAt }));
    clock.time = at(43_200).getTime();
    const error = await refusal(() => driver.claim(broker.deliveredAt(0), clock.now()));
    expect(error).toBeInstanceOf(JobSettledError);
    expect(broker.sent).toHaveLength(2);
    expect(broker.sent[1]?.message.id).toBe(`job_far:hop:${clock.time}`);
    expect(broker.sent[1]?.message.delaySeconds).toBe(43_200);
    expect(broker.deliveredAt(1).runAt).toEqual(runAt);
  });

  it("publishes a retry before it makes the row wait, keeping the error", async () => {
    const { driver, broker, rows, log } = setup();
    await driver.push(jobOf("job_a"));
    await driver.claim(broker.deliveredAt(0), at(1));
    log.splice(0);
    await driver.retry("job_a", at(40), { code: "provider_down", message: "down" });
    expect(log).toEqual([
      "sql:select id, queue,",
      "publish:job_a:1",
      'sql:update "queue"."jobs" set',
    ]);
    expect(broker.sent[1]?.message.delaySeconds).toBe(40);
    expect(rows.get("job_a")).toMatchObject({
      status: "waiting",
      run_at: at(40),
      last_error: { code: "provider_down", message: "down" },
    });
  });

  it("leaves the row running when the retry cannot be published", async () => {
    const { driver, broker, rows } = setup();
    await driver.push(jobOf("job_a"));
    await driver.claim(broker.deliveredAt(0), at(1));
    broker.fail = true;
    await expect(driver.retry("job_a", at(40), { code: "x", message: "x" })).rejects.toThrow(
      "broker down",
    );
    expect(rows.get("job_a")?.status).toBe("running");
  });

  it("refuses to retry a job the caller cannot read", async () => {
    const { driver } = setup();
    await expect(
      driver.retry("job_missing", at(40), { code: "x", message: "x" }),
    ).rejects.toBeInstanceOf(TypeError);
  });

  it("releases a throttled job with its attempt given back, published for its new time", async () => {
    const { driver, broker, rows } = setup();
    await driver.push(jobOf("job_a"));
    await driver.claim(broker.deliveredAt(0), at(1));
    await driver.release("job_a", at(61));
    const message = broker.deliveredAt(1);
    expect([message.attempts, message.runAt, broker.sent[1]?.message.id]).toEqual([
      0,
      at(61),
      `job_a:released:${at(61).getTime()}`,
    ]);
    expect(rows.get("job_a")).toMatchObject({ status: "waiting", attempts: 0, run_at: at(61) });
  });

  it("keeps dead letters, lists, claims and redrives them, publishing the redriven job", async () => {
    const { driver, broker } = setup();
    await driver.push(jobOf("job_a"));
    await driver.claim(broker.deliveredAt(0), at(1));
    await driver.deadLetter("job_a", { code: "gone", message: "gone" });
    expect((await driver.deadLetters("notes", 10)).map((job) => job.id)).toEqual(["job_a"]);
    expect(await driver.claimDead({ queue: "notes", limit: 5 })).toEqual([{ id: "job_a" }]);
    expect(await driver.load("job_a")).toMatchObject({ status: JobStatus.Dead });
    expect(await driver.redrive("job_a", at(10))).toBe(true);
    expect(broker.sent.at(-1)?.message.id).toBe(`job_a:redrive:${at(10).getTime()}`);
    expect(await driver.redrive("job_a", at(11))).toBe(false);
  });

  it("counts batches in the batch table", async () => {
    const { driver } = setup();
    await driver.openBatch({ id: "jbt_1", total: 2, done: 0, failed: 0 });
    expect(await driver.settleBatch("jbt_1", true)).toEqual({
      id: "jbt_1",
      total: 2,
      done: 0,
      failed: 1,
    });
    expect(await driver.batch("jbt_1")).toEqual({ id: "jbt_1", total: 2, done: 0, failed: 1 });
    expect(await driver.batch("jbt_missing")).toBeUndefined();
  });

  it("sweeps an overdue job: reserved across owners, made due now and published again", async () => {
    const { driver, broker, rows } = setup({ cloudflareQueues: { sweepAfter: "5m" } });
    await driver.push(jobOf("job_lost"));
    expect(await driver.reserveOverdue(at(299))).toBeUndefined();
    const claim = await driver.reserveOverdue(at(300));
    expect(claim).toEqual({ id: "job_lost" });
    await driver.republish("job_lost", at(300));
    expect(rows.get("job_lost")).toMatchObject({ status: "waiting", attempts: 0, run_at: at(300) });
    expect(broker.sent.at(-1)?.message.id).toBe(`job_lost:swept:${at(300).getTime()}`);
    expect(await driver.reserveOverdue(at(300))).toBeUndefined();
    await expect(driver.republish("job_missing", at(300))).rejects.toBeInstanceOf(
      JobClaimNotLoadedError,
    );
  });

  it("passes the QueueDriver conformance suite through Queues delivery, less the ordering cases", async () => {
    const results = await runQueueConformance(
      () => {
        const { driver, broker } = setup();
        return deliveringView(driver, broker);
      },
      // Queues delivers in its own order: priority, fair scopes and scope caps are not applied (driver file contract).
      { skip: ["queue.priority", "queue.fair-scopes", "queue.scope-cap"] },
    );
    expect(results.map((result) => result.caseId)).toEqual([
      "queue.unique",
      "queue.retry-waits",
      "queue.release",
      "queue.dead-letter",
      "queue.batch",
    ]);
    expect(results.flatMap((result) => result.mismatches)).toEqual([]);
  });
});
