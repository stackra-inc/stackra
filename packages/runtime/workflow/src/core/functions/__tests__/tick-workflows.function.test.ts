/**
 * Stackra file contract:
 * Purpose: unit tests of `tickWorkflows`: with the native runner bound it runs one `tick` at the given instant and
 *          answers how many runs advanced (an empty journal: none, with no poll loop and no timer left behind);
 *          another runner, or none bound, answers 0 and is not called.
 * Boundary: test only; the native runner over the memory journal and memory locks, the container a plain map.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0269; ADR 0542 (decision 4).
 */
import { WorkflowRunner } from "@stackra/actions/contracts";
import type { Container } from "@stackra/container";
import { Clock } from "@stackra/contracts";
import { Locks, MemoryLockDriver } from "@stackra/locking";
import { describe, expect, it } from "@stackra/testing";
import { vi } from "vitest";

import { MemoryWorkflowJournalDriver } from "#core/drivers/memory-workflow-journal.driver";
import { NativeWorkflowRunnerDriver } from "#core/drivers/native-workflow-runner.driver";
import { tickWorkflows } from "#core/functions/tick-workflows.function";

/** A clock fixed at noon UTC on 6 December 2026. */
class FixedClock extends Clock {
  now(): Date {
    return new Date("2026-12-06T12:00:00.000Z");
  }
}

/** A container binding `runner` as the `WorkflowRunner`, or nothing. */
const containerOf = (runner?: object): Pick<Container, "get" | "has"> =>
  ({
    has: (token: unknown) => token === WorkflowRunner && runner !== undefined,
    get: (token: unknown) => {
      if (token !== WorkflowRunner || runner === undefined) throw new Error("unbound");
      return runner;
    },
  }) as unknown as Pick<Container, "get" | "has">;

/** The native runner over memory stores. */
function nativeRunner(): NativeWorkflowRunnerDriver {
  const clock = new FixedClock();
  return new NativeWorkflowRunnerDriver(
    new MemoryWorkflowJournalDriver(),
    new Locks(new MemoryLockDriver(clock), clock),
    clock,
  );
}

/** The minute a Cron Trigger fired for. */
const AT = new Date("2026-12-06T11:59:00.000Z");

describe("tickWorkflows", () => {
  it("runs one native tick at the firing's instant and answers how many runs advanced", async () => {
    const runner = nativeRunner();
    const tick = vi.spyOn(runner, "tick").mockResolvedValue(3);
    await expect(tickWorkflows(containerOf(runner), AT)).resolves.toBe(3);
    expect(tick).toHaveBeenCalledExactlyOnceWith(AT);
  });

  it("advances nothing over an empty journal, and leaves no timer behind", async () => {
    vi.useFakeTimers();
    try {
      await expect(tickWorkflows(containerOf(nativeRunner()), AT)).resolves.toBe(0);
      expect(vi.getTimerCount()).toBe(0);
    } finally {
      vi.useRealTimers();
    }
  });

  it("answers 0 for another runner, which is never ticked", async () => {
    const other = { tick: vi.fn(), run: vi.fn(), signal: vi.fn() };
    await expect(tickWorkflows(containerOf(other), AT)).resolves.toBe(0);
    expect(other.tick).not.toHaveBeenCalled();
  });

  it("answers 0 with no runner bound", async () => {
    await expect(tickWorkflows(containerOf(), AT)).resolves.toBe(0);
  });
});
