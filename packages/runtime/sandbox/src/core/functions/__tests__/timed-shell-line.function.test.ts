/**
 * Stackra file contract:
 * Purpose: tests of `timedShellLine`: the limit rounds up to whole seconds and is never below one, every word is
 *          quoted, and standard input is piped in front only when the request has some.
 * Boundary: unit tests; pure function, no fixtures.
 * Runtime: node (vitest)
 * Governing contract: ADR 0543 (decision 2).
 */
import { describe, expect, it } from "@stackra/testing";

import { timedShellLine } from "#core/functions/timed-shell-line.function";

describe("timedShellLine", () => {
  it("runs the vector under timeout, rounding the limit up to whole seconds", () => {
    expect(timedShellLine(["npm", "test"], { timeoutMs: 4500 })).toEqual({
      line: "'timeout' '-s' 'KILL' '5s' 'npm' 'test'",
      seconds: 5,
    });
  });

  it("never gives a limit under one second", () => {
    expect(timedShellLine(["true"], { timeoutMs: 10 }).seconds).toBe(1);
  });

  it("pipes standard input in front, quoted, only when there is some", () => {
    expect(timedShellLine(["cat"], { timeoutMs: 1000, stdin: "it's $HOME" }).line).toBe(
      "printf %s 'it'\\''s $HOME' | 'timeout' '-s' 'KILL' '1s' 'cat'",
    );
  });
});
