/**
 * Stackra file contract:
 * Purpose: unit tests of `installProcessErrorHandlers` (STA-3953, ADR 0232 decision 6): an uncaught exception is
 *          reported once, flushed and ends the process with 1; an unhandled rejection is reported once and the process
 *          keeps running; an error a boundary reported already is not reported again; the installed reporter is the
 *          global one until uninstall, which removes both listeners; a second install replaces the first.
 * Boundary: test only; the installed listeners are called directly (never through `process.emit`, which vitest's own
 *           listeners would see as a real crash), and `exit` is a spy, so the test process never exits.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0269; ADR 0232 (decision 6; amendment of 2026-12-09).
 */
import { afterEach, describe, expect, it } from "@stackra/testing";
import { vi } from "vitest";

import { MemoryErrorReporterDriver } from "#core/drivers/memory-error-reporter.driver";
import { globalErrorReporter } from "#core/functions/global-error-reporter.function";
import { reportOnce } from "#core/functions/report-once.function";
import { installProcessErrorHandlers } from "#node/functions/install-process-error-handlers.function";

/** A memory reporter that also buffers, as the Sentry driver does. */
class FlushingReporter extends MemoryErrorReporterDriver {
  flushed = 0;

  /** Counts each flush. */
  async flush(): Promise<void> {
    this.flushed += 1;
  }
}

let uninstall: (() => void) | undefined;

/** The listener this install added last for `event`. */
function listener(event: "uncaughtException" | "unhandledRejection"): (error: unknown) => void {
  const added = process.listeners(event).at(-1);
  if (added === undefined) throw new Error(`no ${event} listener`);
  return added as unknown as (error: unknown) => void;
}

afterEach(() => {
  uninstall?.();
  uninstall = undefined;
});

describe(installProcessErrorHandlers, () => {
  it("reports an uncaught exception once, flushes, then exits 1", async () => {
    const reporter = new FlushingReporter();
    const exit = vi.fn();
    uninstall = installProcessErrorHandlers(reporter, { exit });
    const crash = new Error("state is gone");
    listener("uncaughtException")(crash);
    await vi.waitFor(() => expect(exit).toHaveBeenCalledWith(1));
    expect(reporter.errors).toEqual([crash]);
    expect(reporter.flushed).toBe(1);
  });

  it("reports an unhandled rejection once and keeps the process running", () => {
    const reporter = new MemoryErrorReporterDriver();
    const exit = vi.fn();
    uninstall = installProcessErrorHandlers(reporter, { exit });
    const reason = new Error("forgotten promise");
    listener("unhandledRejection")(reason);
    listener("unhandledRejection")(reason);
    expect(reporter.errors).toEqual([reason]);
    expect(exit).not.toHaveBeenCalled();
  });

  it("leaves an error a boundary reported alone", () => {
    const reporter = new MemoryErrorReporterDriver();
    uninstall = installProcessErrorHandlers(reporter, { exit: vi.fn() });
    const answered = new Error("answered 500 already");
    reportOnce(reporter, answered, { correlationId: "req_1" });
    listener("unhandledRejection")(answered);
    expect(reporter.errors).toEqual([answered]);
  });

  it("installs the global reporter, replaces a previous install and removes everything on uninstall", () => {
    const before = process.listenerCount("unhandledRejection");
    const first = new MemoryErrorReporterDriver();
    installProcessErrorHandlers(first, { exit: vi.fn() });
    const second = new MemoryErrorReporterDriver();
    uninstall = installProcessErrorHandlers(second, { exit: vi.fn() });
    expect(globalErrorReporter()).toBe(second);
    expect(process.listenerCount("unhandledRejection")).toBe(before + 1);
    uninstall();
    uninstall = undefined;
    expect(process.listenerCount("unhandledRejection")).toBe(before);
    expect(globalErrorReporter()).toBeUndefined();
  });
});
