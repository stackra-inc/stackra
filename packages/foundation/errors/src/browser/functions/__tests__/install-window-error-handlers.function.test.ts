/**
 * Stackra file contract:
 * Purpose: unit tests of `installWindowErrorHandlers` (STA-3953): an `error` event reports its error once, one with no
 *          error object (a cross-origin "Script error.") is skipped, an `unhandledrejection` event reports its reason
 *          once; an error React's root already reported is not reported again; the installed reporter is the global
 *          one until uninstall, which removes the listeners; a second install replaces the first.
 * Boundary: test only; the target is a plain `EventTarget`, so no DOM is needed.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0269; ADR 0232 (amendment of 2026-12-09: browser handlers).
 */
import { afterEach, describe, expect, it } from "@stackra/testing";

import { installWindowErrorHandlers } from "#browser/functions/install-window-error-handlers.function";
import { MemoryErrorReporterDriver } from "#core/drivers/memory-error-reporter.driver";
import { globalErrorReporter } from "#core/functions/global-error-reporter.function";
import { reportOnce } from "#core/functions/report-once.function";

/** An event carrying `fields`, as the browser's `ErrorEvent` and `PromiseRejectionEvent` do. */
function eventOf(type: string, fields: Record<string, unknown>): Event {
  return Object.assign(new Event(type), fields);
}

let uninstall: (() => void) | undefined;

afterEach(() => {
  uninstall?.();
  uninstall = undefined;
});

describe(installWindowErrorHandlers, () => {
  it("reports an uncaught script error and an unhandled rejection once each", () => {
    const target = new EventTarget();
    const reporter = new MemoryErrorReporterDriver();
    uninstall = installWindowErrorHandlers(reporter, target);
    const thrown = new TypeError("x is undefined");
    const rejected = new Error("fetch failed");
    target.dispatchEvent(eventOf("error", { error: thrown }));
    target.dispatchEvent(eventOf("error", { error: thrown }));
    target.dispatchEvent(eventOf("error", { message: "Script error." }));
    target.dispatchEvent(eventOf("unhandledrejection", { reason: rejected }));
    expect(reporter.errors).toEqual([thrown, rejected]);
  });

  it("leaves an error the root already reported alone", () => {
    const target = new EventTarget();
    const reporter = new MemoryErrorReporterDriver();
    uninstall = installWindowErrorHandlers(reporter, target);
    const rendered = new Error("render failed");
    reportOnce(reporter, rendered);
    target.dispatchEvent(eventOf("error", { error: rendered }));
    expect(reporter.errors).toEqual([rendered]);
  });

  it("installs the global reporter, replaces a previous install and removes everything on uninstall", () => {
    const target = new EventTarget();
    const first = new MemoryErrorReporterDriver();
    installWindowErrorHandlers(first, target);
    const second = new MemoryErrorReporterDriver();
    const remove = installWindowErrorHandlers(second, target);
    expect(globalErrorReporter()).toBe(second);
    const error = new Error("once");
    target.dispatchEvent(eventOf("error", { error }));
    expect(first.errors).toEqual([]);
    expect(second.errors).toEqual([error]);
    remove();
    target.dispatchEvent(eventOf("error", { error: new Error("after") }));
    expect(second.errors).toEqual([error]);
    expect(globalErrorReporter()).toBeUndefined();
  });
});
