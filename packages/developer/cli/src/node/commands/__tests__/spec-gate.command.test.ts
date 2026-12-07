/**
 * Stackra file contract:
 * Purpose: unit tests of the retired `SpecGateCommand`: every call the old spec gate took still parses, exits 0 and
 *          prints only the retirement notice on stderr, which says the exit 0 is deliberate; it checks nothing (owner's
 *          ruling of 2026-12-04). Inside GitHub Actions it also prints a warning annotation on stdout (F-13).
 * Boundary: test only; runs the command on the test console.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); the owner's ruling of 2026-12-04 that Flow and the spec gate are
 *                     retired (loop 1 amendment, item A4); STA-3462.
 */
import { runCommandForTest } from "@stackra/console/testing";
import { afterEach, beforeEach, describe, expect, it } from "@stackra/testing";
import { vi } from "vitest";

import { SpecGateCommand } from "#node/commands/spec-gate.command";

describe("SpecGateCommand (retired)", () => {
  // Outside GitHub Actions by default, so the suite reads the same on a laptop and in CI.
  beforeEach(() => {
    vi.stubEnv("GITHUB_ACTIONS", "");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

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
    expect(run.stderr).toContain("It exits 0 on purpose");
  });

  it("adds a warning annotation inside GitHub Actions, still exiting 0 (F-13)", async () => {
    vi.stubEnv("GITHUB_ACTIONS", "true");
    const run = await runCommandForTest([SpecGateCommand], ["spec", "gate", "ci"], {
      cwd: "/repo",
    });
    expect(run.exitCode).toBe(0);
    expect(run.stdout).toMatch(
      /^::warning title=stackra spec gate is retired::`stackra spec gate` is retired/,
    );
  });
});
