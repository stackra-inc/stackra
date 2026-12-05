/**
 * Stackra file contract:
 * Purpose: unit tests of the retired `SpecTraceCommand`: every call the old spec trace took still parses, exits 0 and
 *          prints only the retirement notice on stderr; it checks nothing (owner's ruling of 2026-12-04).
 * Boundary: test only; runs the command on the test console.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); the owner's ruling of 2026-12-04 that Flow and the spec gate are
 *                     retired (loop 1 amendment, item A4).
 */
import { runCommandForTest } from "@stackra/console/testing";
import { describe, expect, it } from "@stackra/testing";

import { SpecTraceCommand } from "#node/commands/spec-trace.command";

describe("SpecTraceCommand (retired)", () => {
  it.each([
    [["spec", "trace", "ci", "--base", "origin/main"]],
    [["spec", "trace", "trace", ".agents/specs/sta-1-x", "--matrix"]],
  ])("prints the notice and exits 0 for %j", async (argv) => {
    const run = await runCommandForTest([SpecTraceCommand], argv, { cwd: "/repo" });
    expect(run.exitCode).toBe(0);
    expect(run.stdout).toBe("");
    expect(run.stderr).toContain("`stackra spec trace` is retired");
  });
});
