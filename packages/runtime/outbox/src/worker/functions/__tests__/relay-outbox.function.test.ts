/**
 * Stackra file contract:
 * Purpose: unit tests of `relayOutbox`: it connects the relay to the invocation's container with the deployment
 *          identity the generated entry writes (STA-1792: the producer every envelope names, the wire names it may
 *          publish), or with none, and runs passes until one handles nothing, answering the count they handled; it stops at `WORKER_RELAY_LIMITS.maxPasses`, and starts no
 *          pass once the budget on the bound clock is spent; a pass that fails rejects, for the Cron Trigger to log.
 * Boundary: test only; the relay and the clock are stand-ins under the `OutboxRelayService` and `Clock` tokens (a pass
 *           itself is tested with the service).
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0269; ADR 0542 (decision 4); ADR 0511 (decision 11: the verified producer).
 */
import type { AnyClass, Container } from "@stackra/container";
import { Clock } from "@stackra/contracts";
import { describe, expect, it } from "@stackra/testing";
import { vi } from "vitest";

import { OutboxRelayService } from "#node/services/outbox-relay.service";
import { WORKER_RELAY_LIMITS } from "#worker/constants/worker-relay-limits.constant";
import { relayOutbox } from "#worker/functions/relay-outbox.function";

/** A clock a test moves. */
class ManualClock extends Clock {
  time = 0;

  now(): Date {
    return new Date(this.time);
  }
}

/** A container binding a stand-in relay whose passes answer `relay`, and `clock` when given. */
function setup(relay: () => Promise<number>, clock?: Clock) {
  const stand = { connect: vi.fn(), relay: vi.fn(relay) };
  const container = {
    has: (type: AnyClass) => type === OutboxRelayService || (type === Clock && clock !== undefined),
    get: (type: AnyClass) => (type === Clock ? clock : stand),
  } as unknown as Container;
  return { stand, container };
}

describe(relayOutbox, () => {
  it("connects the relay and runs passes until one handles nothing, answering their count", async () => {
    const counts = [100, 40, 0];
    const { stand, container } = setup(async () => counts.shift() ?? 0);
    expect(await relayOutbox(container)).toBe(140);
    expect(stand.connect).toHaveBeenCalledWith(container, undefined);
    expect(stand.relay).toHaveBeenCalledTimes(3);
  });

  it("connects the relay with the deployment identity, so envelopes name their producer (STA-1792)", async () => {
    const { stand, container } = setup(async () => 0);
    const identity = { service: "orders", publishes: ["orders.order.paid.v1"] };
    await relayOutbox(container, identity);
    expect(stand.connect).toHaveBeenCalledWith(container, identity);
    // connected before the first pass, so the first envelope already carries the stamp
    expect(stand.connect.mock.invocationCallOrder[0]).toBeLessThan(
      stand.relay.mock.invocationCallOrder[0] ?? 0,
    );
  });

  it("runs one pass when nothing is due", async () => {
    const { stand, container } = setup(async () => 0);
    expect(await relayOutbox(container)).toBe(0);
    expect(stand.relay).toHaveBeenCalledOnce();
  });

  it("stops at the most passes one firing runs", async () => {
    const { stand, container } = setup(async () => 100);
    expect(await relayOutbox(container)).toBe(100 * WORKER_RELAY_LIMITS.maxPasses);
    expect(stand.relay).toHaveBeenCalledTimes(WORKER_RELAY_LIMITS.maxPasses);
  });

  it("starts no pass once the budget on the bound clock is spent", async () => {
    const clock = new ManualClock();
    const { stand, container } = setup(async () => {
      clock.time += WORKER_RELAY_LIMITS.budgetMs;
      return 100;
    }, clock);
    expect(await relayOutbox(container)).toBe(100);
    expect(stand.relay).toHaveBeenCalledOnce();
  });

  it("rejects with the pass's failure", async () => {
    const { container } = setup(async () => {
      throw new Error("store down");
    });
    await expect(relayOutbox(container)).rejects.toThrow("store down");
  });
});
