/**
 * Stackra file contract:
 * Purpose: proves `problemOf` redacts the run's secret values in the title and every text field, carries a redacted
 *          copy of the error and its causes when redaction changes them (what `--verbose` prints), keeps the error
 *          itself when nothing changes, and redacts nothing without a `redact`.
 * Boundary: unit test; pure.
 * Runtime: node
 * Governing contract: STA-1966 spec FR-011; ADR 0147 (amendment 2026-12-09, STA-3957); ADR 0022 (test placement).
 */
import { CommandError } from "#core/errors/command-error.error";
import { problemOf } from "#core/functions/problem-of.function";

const hide = (text: string): string => text.replaceAll("s3cret", "[redacted]");

describe("problemOf", () => {
  it("redacts the title and every text field", () => {
    const error = new CommandError("login failed for s3cret", {
      why: "the key s3cret was refused",
      fix: "rotate s3cret",
      detail: "output: s3cret",
    });
    const problem = problemOf(error, "https://docs.example/login", hide);
    expect(problem.title).toBe("login failed for [redacted]");
    expect(problem.why).toBe("the key [redacted] was refused");
    expect(problem.fix).toBe("rotate [redacted]");
    expect(problem.detail).toBe("output: [redacted]");
    expect(problem.docs).toBe("https://docs.example/login");
  });

  it("carries a redacted copy of the error chain when redaction changes it", () => {
    const error = new Error("outer", { cause: new Error("inner s3cret") });
    const problem = problemOf(error, undefined, hide);
    expect(problem.error).not.toBe(error);
    const copy = problem.error as Error;
    expect(copy.message).toBe("outer");
    expect((copy.cause as Error).message).toBe("inner [redacted]");
    expect(JSON.stringify(copy.stack)).not.toContain("s3cret");
  });

  it("keeps the error itself when nothing is redacted, and redacts nothing without redact", () => {
    const clean = new Error("nothing secret here");
    expect(problemOf(clean, undefined, hide).error).toBe(clean);
    expect(problemOf(new Error("s3cret")).title).toBe("s3cret");
  });
});
