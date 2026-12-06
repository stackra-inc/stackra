/**
 * Stackra file contract:
 * Purpose: `deliveringView(driver, broker)`, a view of the `cloudflare_queues` queue driver whose `reserve` takes the
 *          next message Cloudflare Queues would deliver at `now` (in publish order, each held until its job's `runAt`)
 *          and claims it, as `consumeJobBatch` does; every other method is the driver's own. The shared `QueueDriver`
 *          conformance suite then exercises the delivery protocol (claim, not due, settled) instead of a polling
 *          reservation the driver does not have.
 * Boundary: test only. A delivery that is not due goes back to wait; a settled one is dropped, as the consumer
 *           acknowledges it. It reads only what the recording broker kept.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0269; ADR 0142 (every driver passes its port's suite); ADR 0542
 *                     (decision 4).
 */
import type { QueueDriver } from "#contracts/ports/queue-driver.port";
import type { JobClaim } from "#contracts/types/job-claim.type";
import type { QueuedJob } from "#contracts/types/queued-job.type";
import { JobNotDueError } from "#core/errors/job-not-due.error";
import { JobSettledError } from "#core/errors/job-settled.error";
import type { RecordingBroker } from "#worker/__tests__/fixtures/recording-broker.fixture";
import type { CloudflareQueuesQueueDriver } from "#worker/drivers/cloudflare-queues-queue.driver";

/**
 * The delivering view of `driver`, reading what `broker` recorded.
 *
 * @example
 * await runQueueConformance(() => deliveringView(driver, broker), { skip: ["queue.priority"] });
 */
export function deliveringView(
  driver: CloudflareQueuesQueueDriver,
  broker: RecordingBroker,
): QueueDriver {
  const pending: QueuedJob[] = [];
  let read = 0;
  const reserve = async (queue: string | undefined, now: Date): Promise<JobClaim | undefined> => {
    for (; read < broker.sent.length; read += 1) pending.push(broker.deliveredAt(read));
    for (const job of [...pending]) {
      if ((queue !== undefined && job.queue !== queue) || job.runAt.getTime() > now.getTime())
        continue;
      pending.splice(pending.indexOf(job), 1);
      try {
        return { id: (await driver.claim(job, now)).id };
      } catch (error) {
        if (error instanceof JobNotDueError) pending.push(job);
        else if (!(error instanceof JobSettledError)) throw error;
      }
    }
    return undefined;
  };
  return new Proxy(driver, {
    get(target, property) {
      if (property === "reserve") return reserve;
      const value: unknown = Reflect.get(target, property, target);
      return typeof value === "function" ? (value as () => unknown).bind(target) : value;
    },
  });
}
