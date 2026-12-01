/**
 * Stackra file contract:
 * Purpose: unit tests of `AgentsSyncCommand` on the console: `stackra agents sync` projects `.agents/` in the working
 *          directory, lists what it wrote, returns it as the `--json` data, and fails with 1 on a conflict or a broken
 *          source.
 * Boundary: test only; `syncAgents` is replaced by a fake, so no file is written.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0282 (decisions 9 and 10); STA-1966; STA-2941.
 */
import { runCommandForTest } from "@stackra/console/testing";
import { describe, expect, it } from "@stackra/testing";
import { vi } from "vitest";

import { syncAgents } from "@stackra/agents/node";

import { AgentsSyncCommand } from "#node/commands/agents-sync.command";

vi.mock("@stackra/agents/node", () => ({ syncAgents: vi.fn() }));

/** An empty projection. */
const none = { written: [], linked: [], pruned: [], ok: 3, drift: [], conflict: [], broken: [] };

describe("AgentsSyncCommand", () => {
  it("runs as `agents sync` in the working directory and lists what it wrote", async () => {
    vi.mocked(syncAgents).mockReturnValue({ ...none, written: ["CLAUDE.md"] });
    const wrote = await runCommandForTest([AgentsSyncCommand], ["agents", "sync"], {
      cwd: "/work",
    });
    expect(wrote.exitCode).toBe(0);
    expect(wrote.stdout).toContain("CLAUDE.md");
    expect(syncAgents).toHaveBeenCalledWith("/work");

    vi.mocked(syncAgents).mockReturnValue(none);
    const same = await runCommandForTest([AgentsSyncCommand], ["agents:sync", "--json"]);
    expect(same.json).toEqual({
      ok: true,
      data: { written: [], linked: [], pruned: [], findings: [] },
    });
  });

  it("fails with 1 on a conflict or a broken source", async () => {
    vi.mocked(syncAgents).mockReturnValue({
      ...none,
      conflict: [".claude/agents/a.md: a file stackra agents sync did not generate"],
      broken: [".agents/agents/b.md: missing or non-string 'description'"],
    });
    const failed = await runCommandForTest([AgentsSyncCommand], ["agents", "sync"]);
    expect(failed.exitCode).toBe(1);
    expect(failed.stdout).toContain("conflict: .claude/agents/a.md");
    expect(failed.stdout).toContain("broken: .agents/agents/b.md");
  });
});
