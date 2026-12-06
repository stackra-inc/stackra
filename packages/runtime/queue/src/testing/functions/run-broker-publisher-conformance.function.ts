/**
 * Stackra file contract:
 * Purpose: `runBrokerPublisherConformance(make, options?)`, the shared `BrokerPublisher` conformance suite of @stackra/queue: every driver of the
 *          port runs it, on the engine target and on the Workers target (ADR 0542 conformance plan). The cases:
 *          - `broker.delivers`: a published message reaches its topic with the same id and an equal body.
 *          - `broker.topics-apart`: a message published to one topic never reaches another.
 *          - `broker.at-least-once-id`: a message delivered twice carries the same id both times, so a consumer can dedupe.
 *          - `broker.unknown-topic`: publishing to a topic with no route rejects with a TypeError naming the topic, never resolves silently.
 *          - `broker.too-large`: a body over the driver's cap rejects with a RangeError before anything is sent.
 * Boundary: a test helper in the `./testing` entry, free of any test framework, so a driver package asserts every
 *           result's `mismatches` empty with its own runner: a memory driver in the unit tier, a Postgres driver over a
 *           disposable database in the integration tier, a Workers driver through Miniflare in the `worker` tier. An
 *           error a case throws is a miss of that case, never a crash of the run. `options.skip` names cases a driver
 *           documents it cannot meet (with the reason in its own file contract). Each case gets a fresh publisher
 *           from `make`, routed for the topics `queue.conformance` and `conformance.other.v1`; `options.unknownTopic`
 *           names one with no route (`conformance.unrouted.v1` by default) and `options.maxMessageBytes` the driver's
 *           cap, which `broker.too-large` goes one byte over.
 * Runtime: isomorphic
 * Governing contract: ADR 0142 (every driver passes its port's suite); ADR 0542 (conformance plan); ADR 0269.
 */
import type { BrokerPublisher, BrokerMessage } from "#contracts/index";
import type { BrokerPublisherConformanceResult } from "#testing/types/broker-publisher-conformance-result.type";

/** What a case reads from the broker: each message that reached it, with its topic, in order. */
type Delivered = readonly { readonly topic: string; readonly message: BrokerMessage }[];

/** One fresh publisher and the reader of what reached the broker. */
interface Subject {
  readonly publisher: BrokerPublisher;
  readonly delivered: () => Promise<Delivered>;
}

/** The suite's options. */
interface Options {
  /** Case ids the driver documents it cannot meet. */
  readonly skip?: readonly string[];
  /** The driver's message cap in bytes, for `broker.too-large` (Cloudflare Queues' 128 KB when absent). */
  readonly maxMessageBytes?: number;
  /** A topic with no route on this driver, for `broker.unknown-topic` (`conformance.unrouted.v1` when absent). */
  readonly unknownTopic?: string;
}

/** The routed topic every case publishes to. */
const TOPIC = "queue.conformance";

/** A second routed topic, for `broker.topics-apart`. */
const OTHER = "conformance.other.v1";

/** A body with a nested value, so "equal" means a deep JSON equality. */
const BODY = { kind: "conformance", n: 1, nested: { list: [1, "two", null] } };

/** The mismatch of `got` against `want`, compared as JSON; empty when equal. */
function same(label: string, got: unknown, want: unknown): string[] {
  return JSON.stringify(got) === JSON.stringify(want)
    ? []
    : [`${label}: expected ${JSON.stringify(want)}, got ${JSON.stringify(got)}`];
}

/** The rejection of `work`, or `undefined` when it resolves. */
async function rejection(work: () => Promise<unknown>): Promise<unknown> {
  try {
    await work();
    return undefined;
  } catch (error) {
    return error ?? new Error("rejected with nothing");
  }
}

/** Every case, in run order. */
const CASES: readonly {
  readonly id: string;
  readonly run: (subject: Subject, options: Options) => Promise<string[]>;
}[] = [
  {
    id: "broker.delivers",
    run: async ({ publisher, delivered }) => {
      await publisher.publish(TOPIC, { id: "msg_delivers", body: BODY });
      const got = (await delivered()).filter((entry) => entry.topic === TOPIC);
      return same(
        "delivered",
        got.map((entry) => [entry.message.id, entry.message.body]),
        [["msg_delivers", BODY]],
      );
    },
  },
  {
    id: "broker.topics-apart",
    run: async ({ publisher, delivered }) => {
      await publisher.publish(TOPIC, { id: "msg_here", body: BODY });
      await publisher.publish(OTHER, { id: "msg_there", body: BODY });
      const got = await delivered();
      return [
        ...same(
          TOPIC,
          got.filter((entry) => entry.topic === TOPIC).map((entry) => entry.message.id),
          ["msg_here"],
        ),
        ...same(
          OTHER,
          got.filter((entry) => entry.topic === OTHER).map((entry) => entry.message.id),
          ["msg_there"],
        ),
      ];
    },
  },
  {
    id: "broker.at-least-once-id",
    run: async ({ publisher, delivered }) => {
      const message: BrokerMessage = { id: "msg_twice", body: BODY };
      await publisher.publish(TOPIC, message);
      await publisher.publish(TOPIC, message);
      const got = (await delivered()).filter((entry) => entry.topic === TOPIC);
      return same(
        "both deliveries carry the id",
        got.map((entry) => entry.message.id),
        ["msg_twice", "msg_twice"],
      );
    },
  },
  {
    id: "broker.unknown-topic",
    run: async ({ publisher, delivered }, options) => {
      const topic = options.unknownTopic ?? "conformance.unrouted.v1";
      const error = await rejection(() => publisher.publish(topic, { id: "msg_lost", body: BODY }));
      const misses: string[] = [];
      if (!(error instanceof TypeError))
        misses.push(`unknown topic: expected a TypeError, got ${String(error)}`);
      else if (!error.message.includes(topic))
        misses.push(`unknown topic: the TypeError does not name ${topic}: ${error.message}`);
      return [...misses, ...same("nothing delivered", (await delivered()).length, 0)];
    },
  },
  {
    id: "broker.too-large",
    run: async ({ publisher, delivered }, options) => {
      const cap = options.maxMessageBytes ?? 131_072;
      const error = await rejection(() =>
        publisher.publish(TOPIC, { id: "msg_large", body: { pad: "x".repeat(cap + 1) } }),
      );
      return [
        ...(error instanceof RangeError
          ? []
          : [`too large: expected a RangeError, got ${String(error)}`]),
        ...same("nothing delivered", (await delivered()).length, 0),
      ];
    },
  },
];

/**
 * Runs the suite on a fresh publisher and a reader of what reached the broker (the memory broker's log, a Miniflare queue's consumed batches).
 *
 * @example
 * const results = await runBrokerPublisherConformance(make, { skip: ["broker.too-large"] });
 * expect(results.flatMap((result) => result.mismatches)).toEqual([]);
 */
export async function runBrokerPublisherConformance(
  make: () => Promise<{
    readonly publisher: BrokerPublisher;
    readonly delivered: () => Promise<
      readonly { readonly topic: string; readonly message: BrokerMessage }[]
    >;
  }>,
  options: Options = {},
): Promise<BrokerPublisherConformanceResult[]> {
  const results: BrokerPublisherConformanceResult[] = [];
  for (const conformance of CASES) {
    if (options.skip?.includes(conformance.id) === true) continue;
    let mismatches: string[];
    try {
      mismatches = await conformance.run(await make(), options);
    } catch (error) {
      mismatches = [`threw: ${error instanceof Error ? error.message : String(error)}`];
    }
    results.push({ caseId: conformance.id, mismatches });
  }
  return results;
}
