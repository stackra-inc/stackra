/**
 * Stackra file contract:
 * Purpose: `RecordingBroker`, a `BrokerPublisher` for the `./worker` unit tests that keeps every message as the wire
 *          would carry it (the body through JSON, the delay hint beside it), notes each publish in a shared log, fails
 *          on demand, and answers the `QueuedJob` a recorded message would hand `consumeJobBatch` (`deliveredAt`).
 * Boundary: test only; nothing is delivered by itself: a test hands recorded messages to the consumer or the
 *           delivering view, as Cloudflare Queues would.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0269; ADR 0542 (decision 4).
 */
import { Driver } from "@stackra/container";

import { BrokerPublisher } from "#contracts/ports/broker-publisher.port";
import type { BrokerMessage } from "#contracts/types/broker-message.type";
import type { QueuedJob } from "#contracts/types/queued-job.type";
import { reviveJob } from "#worker/functions/revive-job.function";

/** One recorded publish. */
interface Sent {
  readonly topic: string;
  readonly message: BrokerMessage;
}

/** Records what is published; `fail` makes the next publishes reject. */
export class RecordingBroker extends Driver(BrokerPublisher) {
  /** Every message, in order, as the wire carries it. */
  readonly sent: Sent[] = [];

  /** Makes every publish reject while true. */
  fail = false;

  /** Where each publish is noted. */
  private readonly log: string[];

  /**
   * @param log - where each publish is noted (`publish:<id>`), beside the statements of a stand-in database.
   */
  constructor(log: string[] = []) {
    super();
    this.log = log;
  }

  /**
   * The recorded publish at `index` (from the end when negative).
   *
   * @throws RangeError when there is none.
   */
  sentAt(index: number): Sent {
    const sent = this.sent.at(index);
    if (sent === undefined) throw new RangeError(`nothing was published at ${index}`);
    return sent;
  }

  /**
   * The job the recorded publish at `index` carries, as `consumeJobBatch` revives it.
   *
   * @throws RangeError when there is none.
   */
  deliveredAt(index: number): QueuedJob {
    const sent = this.sentAt(index);
    return reviveJob({ id: sent.message.id, body: sent.message.body });
  }

  /** Records `message` for `topic`, or rejects while `fail` is set. */
  publish(topic: string, message: BrokerMessage): Promise<void> {
    if (this.fail) return Promise.reject(new Error("broker down"));
    this.log.push(`publish:${message.id}`);
    this.sent.push({
      topic,
      message: {
        id: message.id,
        // oxlint-disable-next-line unicorn/prefer-structured-clone -- a JSON round trip on purpose: it is what the wire does
        body: JSON.parse(JSON.stringify(message.body)) as unknown,
        ...(message.delaySeconds === undefined ? {} : { delaySeconds: message.delaySeconds }),
      },
    });
    return Promise.resolve();
  }
}
