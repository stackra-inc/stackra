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
 *           documents it cannot meet (with the reason in its own file contract).
 * Runtime: isomorphic
 * Governing contract: ADR 0142 (every driver passes its port's suite); ADR 0542 (conformance plan); ADR 0269.
 */
import type { BrokerPublisher, BrokerMessage } from "#contracts/index";
import type { BrokerPublisherConformanceResult } from "#testing/types/broker-publisher-conformance-result.type";

/**
 * Runs the suite on a fresh publisher and a reader of what reached the broker (the memory broker's log, a Miniflare queue's consumed batches).
 *
 * @throws Error always, until lane `queue` (STA-3397) fills it.
 * @example
 * const results = await runBrokerPublisherConformance(make);
 * expect(results.flatMap((result) => result.mismatches)).toEqual([]);
 */
export function runBrokerPublisherConformance(
  _make: () => Promise<{
    readonly publisher: BrokerPublisher;
    readonly delivered: () => Promise<
      readonly { readonly topic: string; readonly message: BrokerMessage }[]
    >;
  }>,
  _options: { readonly skip?: readonly string[] } = {},
): Promise<BrokerPublisherConformanceResult[]> {
  throw new Error(
    "not implemented in contract: runBrokerPublisherConformance (STA-3397, lane queue)",
  );
}
