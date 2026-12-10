/**
 * Stackra file contract:
 * Purpose: unit tests of `installNativeErrorHandlers` (STA-3953, ADR 0232 decision 5): an error reaching
 *          `ErrorUtils`' global handler is reported once and then handed to the previous handler with its fatal flag;
 *          an unhandled rejection Hermes tracks is reported once; missing globals are skipped; uninstall puts the
 *          previous handler back, stops the rejection reports and clears the global reporter.
 * Boundary: test only; `ErrorUtils` and `HermesInternal` are fakes passed in, so no React Native runtime is needed.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0269; ADR 0232 (decision 5; amendment of 2026-12-09).
 */
import { afterEach, describe, expect, it } from "@stackra/testing";
import { vi } from "vitest";

import { MemoryErrorReporterDriver } from "#core/drivers/memory-error-reporter.driver";
import { globalErrorReporter } from "#core/functions/global-error-reporter.function";
import { installNativeErrorHandlers } from "#native/functions/install-native-error-handlers.function";
import type { NativeErrorGlobals } from "#native/types/native-error-globals.type";

/** Fakes of React Native's `ErrorUtils` and Hermes's rejection tracker. */
function fakes(): {
  readonly globals: NativeErrorGlobals;
  readonly previous: ReturnType<typeof vi.fn>;
  handler: () => ((error: unknown, isFatal?: boolean) => void) | undefined;
  unhandled: () => ((id: number, rejection: unknown) => void) | undefined;
} {
  const previous = vi.fn();
  let current: ((error: unknown, isFatal?: boolean) => void) | undefined = previous;
  let tracker: ((id: number, rejection: unknown) => void) | undefined;
  return {
    previous,
    handler: () => current,
    unhandled: () => tracker,
    globals: {
      ErrorUtils: {
        getGlobalHandler: () => current,
        setGlobalHandler: (handler) => {
          current = handler;
        },
      },
      HermesInternal: {
        enablePromiseRejectionTracker: (options) => {
          tracker = options.onUnhandled;
        },
      },
    },
  };
}

let uninstall: (() => void) | undefined;

afterEach(() => {
  uninstall?.();
  uninstall = undefined;
});

describe(installNativeErrorHandlers, () => {
  it("reports a global error once and still hands it to the previous handler", () => {
    const fake = fakes();
    const reporter = new MemoryErrorReporterDriver();
    uninstall = installNativeErrorHandlers(reporter, fake.globals);
    const crash = new Error("native crash");
    fake.handler()?.(crash, true);
    fake.handler()?.(crash, true);
    expect(reporter.errors).toEqual([crash]);
    expect(fake.previous).toHaveBeenCalledWith(crash, true);
    expect(fake.previous).toHaveBeenCalledTimes(2);
  });

  it("reports an unhandled rejection Hermes tracks once", () => {
    const fake = fakes();
    const reporter = new MemoryErrorReporterDriver();
    uninstall = installNativeErrorHandlers(reporter, fake.globals);
    const reason = new Error("forgotten promise");
    fake.unhandled()?.(1, reason);
    fake.unhandled()?.(1, reason);
    expect(reporter.errors).toEqual([reason]);
    expect(globalErrorReporter()).toBe(reporter);
  });

  it("skips missing globals and undoes everything on uninstall", () => {
    const reporter = new MemoryErrorReporterDriver();
    const remove = installNativeErrorHandlers(reporter, {});
    expect(globalErrorReporter()).toBe(reporter);
    remove();
    const fake = fakes();
    const restore = installNativeErrorHandlers(reporter, fake.globals);
    restore();
    expect(fake.handler()).toBe(fake.previous);
    fake.unhandled()?.(2, new Error("after"));
    expect(reporter.errors).toEqual([]);
    expect(globalErrorReporter()).toBeUndefined();
  });
});
