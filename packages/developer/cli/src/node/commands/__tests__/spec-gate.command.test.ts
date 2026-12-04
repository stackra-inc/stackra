/**
 * Stackra file contract:
 * Purpose: unit tests of the retired `SpecGateCommand`: every call the old spec gate took still parses, exits 0 and
 *          prints only the retirement notice on stderr; it checks nothing (owner's ruling of 2026-12-04).
 * Boundary: test only; runs the command on the test console.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); the owner's ruling of 2026-12-04 that Flow and the spec gate are
 *                     retired (loop 1 amendment, item A4).
 */
import { runCommandForTest } from "@stackra/console/testing";
import { describe, expect, it } from "@stackra/testing";

import { SpecGateCommand } from "#node/commands/spec-gate.command";

describe("SpecGateCommand (retired)", () => {
  // The old CI forms, each of which used to read specs and git and could exit 1.
  it.each([
    [["spec", "gate", "ci", "--base", "origin/dev"]],
    [["spec:gate", "dir", "--key", "STA-1", "--slug", "x"]],
    [["spec", "gate", "check", ".agents/specs/sta-1-x"]],
    [["spec", "gate", "branch"]],
  ])("prints the notice and exits 0 for %j", async (argv) => {
    const run = await runCommandForTest([SpecGateCommand], argv, { cwd: "/repo" });
    expect(run.exitCode).toBe(0);
    expect(run.stdout).toBe("");
    expect(run.stderr).toContain("`stackra spec gate` is retired");
  });
});
