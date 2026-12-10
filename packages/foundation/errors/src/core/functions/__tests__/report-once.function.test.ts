/**
 * Stackra file contract:
 * Purpose: unit tests of the report-once rule (STA-3953): `reportOnce` hands an error to the reporter the first time
 *          and never again, however many layers catch it; the mark is shared by every copy of the package (a
 *          `globalThis` set) and leaves the error untouched, a frozen one included; an `AggregateError` counts as
 *          reported when every member was; a primitive cannot be marked; no reporter reports nothing; a throwing
 *          reporter never reaches the caller; `reportUnhandled` uses the installed reporter only.
 * Boundary: test only; the memory `ErrorReporter`.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0269; ADR 0232 (amendment of 2026-12-09: report once).
 */
import { afterEach, describe, expect, it } from "@stackra/testing";

import { ErrorReporter } from "#contracts/ports/error-reporter.port";
import { REPORTED_ERRORS_SLOT } from "#core/constants/reported-errors-slot.constant";
import { MemoryErrorReporterDriver } from "#core/drivers/memory-error-reporter.driver";
import { globalErrorReporter } from "#core/functions/global-error-reporter.function";
import { isReported } from "#core/functions/is-reported.function";
import { markReported } from "#core/functions/mark-reported.function";
import { reportOnce } from "#core/functions/report-once.function";
import { reportUnhandled } from "#core/functions/report-unhandled.function";
import { setGlobalErrorReporter } from "#core/functions/set-global-error-reporter.function";

afterEach(() => {
  setGlobalErrorReporter(undefined);
});

describe(reportOnce, () => {
  it("reports an error the first time only, with its context", () => {
    const reporter = new MemoryErrorReporterDriver();
    const error = new Error("boom");
    expect(isReported(error)).toBe(false);
    expect(reportOnce(reporter, error, { correlationId: "req_1" })).toBe(true);
    expect(reportOnce(reporter, error, { correlationId: "req_2" })).toBe(false);
    expect(reportOnce(new MemoryErrorReporterDriver(), error)).toBe(false);
    expect(reporter.errors).toEqual([error]);
    expect(reporter.contexts).toEqual([{ correlationId: "req_1" }]);
    expect(isReported(error)).toBe(true);
  });

  it("keeps the mark on globalThis, so every bundle of the process sees it, and never changes the error", () => {
    const error = Object.freeze(new Error("frozen"));
    markReported(error);
    const shared = (globalThis as unknown as Record<symbol, WeakSet<object>>)[REPORTED_ERRORS_SLOT];
    expect(shared?.has(error)).toBe(true);
    expect(Object.getOwnPropertySymbols(error)).toEqual([]);
  });

  it("treats an aggregate of reported errors as reported, and an empty one as not", () => {
    const reporter = new MemoryErrorReporterDriver();
    const first = new Error("step one");
    const second = new Error("step two");
    reportOnce(reporter, first);
    expect(isReported(new AggregateError([first, second]))).toBe(false);
    reportOnce(reporter, second);
    const aggregate = new AggregateError([first, second]);
    expect(isReported(aggregate)).toBe(true);
    expect(reportOnce(reporter, aggregate)).toBe(false);
    expect(isReported(new AggregateError([]))).toBe(false);
    expect(reporter.errors).toEqual([first, second]);
  });

  it("reports a primitive every time, since it cannot be marked", () => {
    const reporter = new MemoryErrorReporterDriver();
    reportOnce(reporter, "thrown string");
    reportOnce(reporter, "thrown string");
    expect(reporter.errors).toEqual(["thrown string", "thrown string"]);
    expect(isReported("thrown string")).toBe(false);
  });

  it("does nothing without a reporter and never throws for a throwing one", () => {
    const error = new Error("unbound");
    expect(reportOnce(undefined, error)).toBe(false);
    expect(isReported(error)).toBe(false);
    class BrokenReporter extends ErrorReporter {
      report(): void {
        throw new Error("reporter down");
      }
    }
    expect(() => reportOnce(new BrokenReporter(), error)).not.toThrow();
    expect(isReported(error)).toBe(true);
  });
});

describe(reportUnhandled, () => {
  it("reports to the installed reporter once, and to nothing before one is installed", () => {
    const early = new Error("before boot");
    expect(reportUnhandled(early)).toBe(false);
    const reporter = new MemoryErrorReporterDriver();
    setGlobalErrorReporter(reporter);
    expect(globalErrorReporter()).toBe(reporter);
    const error = new Error("render failed");
    expect(reportUnhandled(error)).toBe(true);
    expect(reportUnhandled(error)).toBe(false);
    expect(reporter.errors).toEqual([error]);
    setGlobalErrorReporter(undefined);
    expect(globalErrorReporter()).toBeUndefined();
  });
});
