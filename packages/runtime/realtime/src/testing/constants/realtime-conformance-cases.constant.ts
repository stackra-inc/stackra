/**
 * Stackra file contract:
 * Purpose: `REALTIME_CONFORMANCE_CASES`, the rules of the `RealtimeDriver` port as runnable cases: a broadcast reaches
 *          every subscriber of its channel and `publish` counts them (`realtime.delivers`); it never reaches another
 *          channel's subscriber (`realtime.channels-apart`); a closed subscriber receives nothing and is not counted
 *          (`realtime.closed`); and a second driver instance over the same store reaches the first one's subscribers
 *          (`realtime.across-instances`: two isolates, one Durable Object).
 * Boundary: test code only, in the `./testing` entry, free of any test framework. Delivery may be asynchronous (a
 *           socket through Miniflare), so a case waits up to `timeoutMs` for what must arrive and `quietMs` before it
 *           asserts that nothing did.
 * Runtime: isomorphic
 * Governing contract: ADR 0142 (every driver passes its port's suite); ADR 0542 (conformance plan).
 */
import type { RealtimeBroadcast } from "#contracts/index";
import { REALTIME_CONFORMANCE_PERMISSION } from "#testing/constants/realtime-conformance-permission.constant";
import type { RealtimeConformanceCase } from "#testing/types/realtime-conformance-case.type";
import type { RealtimeConformanceSubscriber } from "#testing/types/realtime-conformance-subscriber.type";

/** The first tenant's channel. */
const FIRST = "tenant.ten_cf1.conformance";

/** The second tenant's channel. */
const SECOND = "tenant.ten_cf2.conformance";

/** A broadcast of event `id` on `channel`. */
function broadcastOf(channel: string, id: string): RealtimeBroadcast {
  return {
    permission: REALTIME_CONFORMANCE_PERMISSION,
    message: { channel, name: "conformance.event.happened.v1", id },
  };
}

/** Waits `ms` milliseconds. */
function pause(ms: number): Promise<void> {
  return new Promise<void>((resolve) => {
    setTimeout(resolve, ms);
  });
}

/** Waits until `subscriber` received `count` messages, or `timeoutMs` passed. */
async function until(
  subscriber: RealtimeConformanceSubscriber,
  count: number,
  timeoutMs: number,
): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  while (subscriber.received().length < count && Date.now() < deadline) await pause(5);
}

/** The mismatch of `got` against `want`; empty when equal. */
function same(label: string, got: unknown, want: unknown): string[] {
  return JSON.stringify(got) === JSON.stringify(want)
    ? []
    : [`${label}: expected ${JSON.stringify(want)}, got ${JSON.stringify(got)}`];
}

/** Every case, in run order. */
export const REALTIME_CONFORMANCE_CASES: readonly RealtimeConformanceCase[] = [
  {
    id: "realtime.delivers",
    run: async ({ driver, connect }, { timeoutMs }) => {
      const first = await connect(FIRST);
      const second = await connect(FIRST);
      const sent = broadcastOf(FIRST, "evt_cf1");
      const reached = await driver.publish(sent);
      await until(first, 1, timeoutMs);
      await until(second, 1, timeoutMs);
      return [
        ...same("publish count", reached, 2),
        ...same("first subscriber", first.received(), [sent.message]),
        ...same("second subscriber", second.received(), [sent.message]),
      ];
    },
  },
  {
    id: "realtime.channels-apart",
    run: async ({ driver, connect }, { timeoutMs, quietMs }) => {
      const first = await connect(FIRST);
      const second = await connect(SECOND);
      const sent = broadcastOf(SECOND, "evt_cf2");
      const reached = await driver.publish(sent);
      await until(second, 1, timeoutMs);
      await pause(quietMs);
      return [
        ...same("publish count", reached, 1),
        ...same("other channel's subscriber", first.received(), []),
        ...same("channel's subscriber", second.received(), [sent.message]),
      ];
    },
  },
  {
    id: "realtime.closed",
    run: async ({ driver, connect }, { quietMs }) => {
      const subscriber = await connect(FIRST);
      subscriber.close();
      await pause(quietMs);
      const reached = await driver.publish(broadcastOf(FIRST, "evt_cf3"));
      await pause(quietMs);
      return [
        ...same("publish count", reached, 0),
        ...same("closed subscriber", subscriber.received(), []),
      ];
    },
  },
  {
    id: "realtime.across-instances",
    run: async ({ connect, sibling }, { timeoutMs }) => {
      if (sibling === undefined)
        return [
          "no sibling driver: the subject must give one, or the driver skips this case with its reason",
        ];
      const subscriber = await connect(FIRST);
      const other = await sibling();
      const sent = broadcastOf(FIRST, "evt_cf4");
      const reached = await other.publish(sent);
      await until(subscriber, 1, timeoutMs);
      return [
        ...same("publish count from the sibling", reached, 1),
        ...same("subscriber of the first instance", subscriber.received(), [sent.message]),
      ];
    },
  },
];
