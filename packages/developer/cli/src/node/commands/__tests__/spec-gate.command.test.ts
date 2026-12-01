/**
 * Stackra file contract:
 * Purpose: unit tests of `SpecGateCommand` on the console: `stackra spec gate <mode> [target]` hands the mode, the
 *          target and the flags to `runSpecGate` in the working directory, writes its lines to stdout and stderr, and
 *          exits with its code.
 * Boundary: test only; `runSpecGate` is replaced by a fake.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0502; STA-2941.
 */
import { runCommandForTest } from "@stackra/console/testing";
import { describe, expect, it } from "@stackra/testing";
import { vi } from "vitest";

import { runSpecGate } from "@stackra/agents/node";

import { SpecGateCommand } from "#node/commands/spec-gate.command";

vi.mock("@stackra/agents/node", () => ({ runSpecGate: vi.fn() }));

describe("SpecGateCommand", () => {
  it("runs the mode with its flags and exits with the gate's code", async () => {
    vi.mocked(runSpecGate).mockImplementation((_args, io) => {
      io.err("spec-gate: a problem");
      return 1;
    });
    const run = await runCommandForTest(
      [SpecGateCommand],
      ["spec", "gate", "ci", "--base", "origin/dev"],
      { cwd: "/repo" },
    );
    expect(run.exitCode).toBe(1);
    expect(run.stderr).toContain("spec-gate: a problem");
    expect(vi.mocked(runSpecGate).mock.calls[0]?.[0]).toEqual(["ci", "--base=origin/dev"]);
    expect(vi.mocked(runSpecGate).mock.calls[0]?.[1].root).toBe("/repo");

    vi.mocked(runSpecGate).mockImplementation((_args, io) => {
      io.out(".agents/specs/sta-1-x");
      return 0;
    });
    const dir = await runCommandForTest([SpecGateCommand], ["spec:gate", "dir", "--key", "STA-1"]);
    expect(dir.exitCode).toBe(0);
    expect(dir.stdout).toContain(".agents/specs/sta-1-x");
    expect(vi.mocked(runSpecGate).mock.calls[1]?.[0]).toEqual(["dir", "--key", "STA-1"]);
  });
});
