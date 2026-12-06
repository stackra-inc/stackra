/**
 * Stackra file contract:
 * Purpose: unit tests of `relayOutbox`: it connects the relay to the invocation's container, runs one pass and answers
 *          the count the pass handled; a pass that fails rejects, for the Cron Trigger to log.
 * Boundary: test only; the relay is a stand-in under the `OutboxRelayService` token (its pass is tested with the
 *           service itself).
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0269; ADR 0542 (decision 4); ADR 0511.
 */
import type { AnyClass, Container } from "@stackra/container";
import { describe, expect, it } from "@stackra/testing";
import { vi } from "vitest";

import { OutboxRelayService } from "#node/services/outbox-relay.service";
import { relayOutbox } from "#worker/functions/relay-outbox.function";

/** A container binding a stand-in relay whose pass answers `relay`. */
function setup(relay: () => Promise<number>) {
  const stand = { connect: vi.fn(), relay: vi.fn(relay) };
  const container = {
    has: (type: AnyClass) => type === OutboxRelayService,
    get: () => stand,
  } as unknown as Container;
  return { stand, container };
}

describe(relayOutbox, () => {
  it("connects the relay and runs one pass, answering its count", async () => {
    const { stand, container } = setup(async () => 3);
    expect(await relayOutbox(container)).toBe(3);
    expect(stand.connect).toHaveBeenCalledWith(container);
    expect(stand.relay).toHaveBeenCalledOnce();
  });

  it("rejects with the pass's failure", async () => {
    const { container } = setup(async () => {
      throw new Error("store down");
    });
    await expect(relayOutbox(container)).rejects.toThrow("store down");
  });
});
