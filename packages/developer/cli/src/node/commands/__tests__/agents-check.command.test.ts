/**
 * Stackra file contract:
 * Purpose: unit tests of `AgentsCheckCommand` on the console: it runs as `agents check` and `agents:check`, passes when
 *          the generated agent files match `.agents/` in the working directory, and fails with 1 and the fix on drift.
 * Boundary: test only; `syncAgents` is replaced by a fake, so no file is read.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0282 (decision 10 and enforcement); ADR 0506; STA-1966; STA-2941.
 */
import { runCommandForTest } from "@stackra/console/testing";
import { describe, expect, it } from "@stackra/testing";
import { vi } from "vitest";

import { syncAgents } from "@stackra/agents/node";

import { AgentsCheckCommand } from "#node/commands/agents-check.command";

vi.mock("@stackra/agents/node", () => ({ syncAgents: vi.fn() }));

/** An empty projection. */
const none = { written: [], linked: [], pruned: [], ok: 3, drift: [], conflict: [], broken: [] };

describe("AgentsCheckCommand", () => {
  it("passes when the files match and fails with the fix on drift", async () => {
    vi.mocked(syncAgents).mockReturnValue(none);
    const clean = await runCommandForTest([AgentsCheckCommand], ["agents", "check"], {
      cwd: "/repo",
    });
    expect(clean.exitCode).toBe(0);
    expect(clean.stdout).toContain("the agent files match .agents/");
    expect(syncAgents).toHaveBeenCalledWith("/repo", { check: true });

    vi.mocked(syncAgents).mockReturnValue({ ...none, drift: ["CLAUDE.md: stale"] });
    const drifted = await runCommandForTest([AgentsCheckCommand], ["agents:check"]);
    expect(drifted.exitCode).toBe(1);
    expect(drifted.stdout).toContain("CLAUDE.md: stale; run `stackra agents sync`");
  });
});
