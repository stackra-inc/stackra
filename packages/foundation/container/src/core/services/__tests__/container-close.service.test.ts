/**
 * Stackra file contract:
 * Purpose: unit tests of `Container.close()`'s isolation (STA-3956): a shutdown hook that throws, rejects or hangs
 *          never keeps the hooks after it from running, so the telemetry drivers (built first, shut down last) always
 *          flush; a hung hook is given up after `hookTimeoutMs`; and the failures come back together, after every
 *          hook ran, as one `AggregateError` naming each class and never a hook's own message.
 * Boundary: test only; plain services in a generated-style wiring, no I/O.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0269 (tests import @stackra/testing); ADR 0263 (lifecycle); ADR
 *                     0184 (amendment of 9 Dec 2026, STA-3956).
 */
import { describe, expect, it } from "@stackra/testing";

import { Service } from "#core/bases/service.base";
import { Container } from "#core/services/container.service";
import type { Wiring } from "#core/types/wiring.type";

/** What each test's hooks did, in order. */
let order: string[] = [];

/** Stands for a telemetry driver: built first, so shut down last, and it must always flush. */
class Telemetry extends Service {
  onApplicationShutdown(): void {
    order.push("telemetry flushed");
  }
}

/** A hook that throws with a message carrying a value that must never be reported. */
class Broken extends Service {
  onApplicationShutdown(): void {
    order.push("broken");
    throw new TypeError("password=hunter2");
  }
}

/** A hook that never settles, such as a pool waiting on a dead connection. */
class Hung extends Service {
  onApplicationShutdown(): Promise<void> {
    order.push("hung");
    return new Promise(() => {});
  }
}

/** A container that builds `Telemetry` first and each of `later` after it. */
async function containerOf(...later: (new () => Service)[]): Promise<Container> {
  const wiring: Wiring = {
    member: "close",
    bindings: [
      { module: "close", provide: Telemetry, deps: [] },
      ...later.map((provide) => ({ module: "close", provide, deps: [] })),
    ],
  };
  const container = await Container.create([wiring]);
  container.get(Telemetry);
  for (const provide of later) container.get(provide);
  return container;
}

describe("Container.close isolates each shutdown hook", () => {
  it("runs every hook when one throws, then reports it by class, never by its message", async () => {
    order = [];
    const container = await containerOf(Broken);
    const closing = container.close();
    await expect(closing).rejects.toBeInstanceOf(AggregateError);
    await closing.catch((error: AggregateError) => {
      expect(error.message).toContain("Broken threw TypeError");
      expect(error.message).not.toContain("hunter2");
      expect(error.errors).toHaveLength(1);
    });
    expect(order).toEqual(["broken", "telemetry flushed"]);
    expect(container.instances()).toEqual([]);
  });

  it("gives up on a hung hook after hookTimeoutMs and still flushes telemetry", async () => {
    order = [];
    const container = await containerOf(Hung);
    await expect(container.close({ hookTimeoutMs: 20 })).rejects.toThrow(
      "Hung timed out after 20 ms",
    );
    expect(order).toEqual(["hung", "telemetry flushed"]);
  });

  it("resolves when every hook finishes in time", async () => {
    order = [];
    const container = await containerOf();
    await expect(container.close()).resolves.toBeUndefined();
    expect(order).toEqual(["telemetry flushed"]);
  });
});
