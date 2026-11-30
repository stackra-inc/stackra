/**
 * Stackra file contract:
 * Purpose: unit tests of `SpecTraceCommand` on the console: `stackra spec trace <mode> [dir]` hands the mode, the folder
 *          and the flags to `runSpecTrace` in the working directory and exits with its code.
 * Boundary: test only; `runSpecTrace` is replaced by a fake.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0120; STA-2941.
 */
import { runCommandForTest } from "@stackra/console/testing";
import { describe, expect, it } from "@stackra/testing";
import { vi } from "vitest";

import { runSpecTrace } from "@stackra/agents/node";

import { SpecTraceCommand } from "#node/commands/spec-trace.command";

vi.mock("@stackra/agents/node", () => ({ runSpecTrace: vi.fn() }));

describe("SpecTraceCommand", () => {
  it("runs the mode with its folder and flags", async () => {
    vi.mocked(runSpecTrace).mockReturnValue(0);
    const run = await runCommandForTest(
      [SpecTraceCommand],
      ["spec", "trace", "trace", ".agents/specs/sta-1-x", "--matrix"],
      { cwd: "/repo" },
    );
    expect(run.exitCode).toBe(0);
    expect(vi.mocked(runSpecTrace).mock.calls[0]?.[0]).toEqual([
      "trace",
      ".agents/specs/sta-1-x",
      "--json",
    ]);
    expect(vi.mocked(runSpecTrace).mock.calls[0]?.[1].root).toBe("/repo");
  });
});
