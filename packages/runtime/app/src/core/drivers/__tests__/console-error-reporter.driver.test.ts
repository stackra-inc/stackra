/**
 * Stackra file contract:
 * Purpose: unit tests of `ConsoleErrorReporterDriver`: it is an `ErrorReporter`; verbose (a developer machine) it
 *          writes the error as it is to `console.error`, after the correlation id when given; by default (production,
 *          or a boot that failed) it writes one summary line with the error's name, code and correlation id and never
 *          its message, stack, cause or fields (STA-3953); it does not throw when the console does.
 * Boundary: test only; spies on the console.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0269; ADR 0232 (decision 8; amendment of 2026-12-09).
 */
import { ErrorReporter } from "@stackra/errors/contracts";
import { afterEach, describe, expect, it } from "@stackra/testing";
import { vi } from "vitest";

import { ConsoleErrorReporterDriver } from "#core/drivers/console-error-reporter.driver";

describe("ConsoleErrorReporterDriver", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("is an ErrorReporter", () => {
    expect(new ConsoleErrorReporterDriver()).toBeInstanceOf(ErrorReporter);
  });

  it("writes the whole error to console.error when verbose", () => {
    const write = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const error = new Error("boom");
    const reporter = new ConsoleErrorReporterDriver({ verbose: true });
    reporter.report(error);
    reporter.report(error, { correlationId: "req_1" });
    expect(write).toHaveBeenNthCalledWith(1, error);
    expect(write).toHaveBeenNthCalledWith(2, "correlationId req_1:", error);
  });

  it("writes only a summary line by default, never the raw error", () => {
    const write = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const error = Object.assign(new TypeError("card 4242 4242 4242 4242 of a@b.test"), {
      code: "ECONNRESET",
      customer: { email: "a@b.test" },
    });
    new ConsoleErrorReporterDriver().report(error, { correlationId: "req_1" });
    new ConsoleErrorReporterDriver().report("a thrown string with password=hunter2");
    expect(write).toHaveBeenCalledTimes(2);
    expect(JSON.parse(String(write.mock.calls[0]?.[0]))).toEqual({
      level: "error",
      event: "errors.unreported",
      name: "TypeError",
      code: "ECONNRESET",
      correlationId: "req_1",
    });
    expect(JSON.parse(String(write.mock.calls[1]?.[0]))).toEqual({
      level: "error",
      event: "errors.unreported",
      name: "string",
    });
    const written = JSON.stringify(write.mock.calls);
    for (const leaked of ["4242", "a@b.test", "hunter2", "at "])
      expect(written).not.toContain(leaked);
  });

  it("never throws, even when the console does", () => {
    vi.spyOn(console, "error").mockImplementation(() => {
      throw new Error("console gone");
    });
    expect(() => new ConsoleErrorReporterDriver().report(new Error("boom"))).not.toThrow();
    expect(() =>
      new ConsoleErrorReporterDriver({ verbose: true }).report(new Error("boom")),
    ).not.toThrow();
  });
});
