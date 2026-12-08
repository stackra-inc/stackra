/**
 * Stackra file contract:
 * Purpose: unit tests of `AgentsSetupCommand` on the console (STA-3624): `stackra agents setup --target <tool>` runs
 *          `setupAgents` in the working directory with the named tools (repeatable), lists what it made and wrote and
 *          returns it as the `--json` data; without a terminal a missing `--target` exits 2 naming the flag instead of
 *          asking; in a terminal it offers the tools as a multi-select; an unknown tool exits 2 before anything is
 *          written; a conflict or a broken source exits 1, and a broken `.mcp.yaml` that setup and sync both report
 *          is listed once; drift the sync could not fix (an OpenCode guard plugin that is not wired) exits 1 rather
 *          than reporting an unguarded tool as set up; and the package README documents the command.
 * Boundary: test only; `setupAgents` is replaced by a fake, so no file is written.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0282 (decisions 9 and 10, as amended by STA-2941); STA-1730
 *                     spec FR-023; STA-3624.
 */
import { readFileSync } from "node:fs";

import { runCommandForTest } from "@stackra/console/testing";
import { beforeEach, describe, expect, it } from "@stackra/testing";
import { vi } from "vitest";

import { setupAgents } from "@stackra/agents/node";

import { AgentsSetupCommand } from "#node/commands/agents-setup.command";

vi.mock("@stackra/agents/node", () => ({ setupAgents: vi.fn() }));

/** An empty sync projection. */
const projection = {
  written: [],
  linked: [],
  pruned: [],
  ok: 0,
  drift: [],
  conflict: [],
  broken: [],
};

/** A setup that made the OpenCode and Cursor folders and their seeds. */
const done = {
  targets: ["opencode", "cursor"] as const,
  created: [".opencode", ".cursor"],
  seeded: ["opencode.json", ".opencode/plugins/guard/index.mjs", ".cursor/mcp.json"],
  kept: [],
  conflict: [],
  broken: [],
  projection: { ...projection, written: [".agents/hooks/guard.mjs", ".cursor/rules/secrets.mdc"] },
};

beforeEach(() => {
  vi.mocked(setupAgents).mockReset();
});

describe("AgentsSetupCommand", () => {
  it("sets the named tools up in the working directory and lists what it wrote", async () => {
    vi.mocked(setupAgents).mockReturnValue({ ...done, targets: [...done.targets] });
    const result = await runCommandForTest(
      [AgentsSetupCommand],
      ["agents", "setup", "--target", "opencode", "--target", "cursor"],
      { cwd: "/work" },
    );
    expect(result.exitCode).toBe(0);
    expect(setupAgents).toHaveBeenCalledWith("/work", ["opencode", "cursor"]);
    expect(result.stdout).toContain("OpenCode (.opencode)");
    expect(result.stdout).toContain(".cursor/mcp.json");
    expect(result.stdout).toContain(".cursor/rules/secrets.mdc");
  });

  it("returns what it made as the --json data", async () => {
    vi.mocked(setupAgents).mockReturnValue({ ...done, targets: [...done.targets] });
    const result = await runCommandForTest(
      [AgentsSetupCommand],
      ["agents:setup", "--target", "opencode", "--target", "cursor", "--json"],
    );
    expect(result.json).toEqual({
      ok: true,
      data: {
        targets: ["opencode", "cursor"],
        created: [".opencode", ".cursor"],
        seeded: ["opencode.json", ".opencode/plugins/guard/index.mjs", ".cursor/mcp.json"],
        kept: [],
        written: [".agents/hooks/guard.mjs", ".cursor/rules/secrets.mdc"],
        linked: [],
        pruned: [],
        findings: [],
      },
    });
  });

  it("exits 2 naming --target without a terminal, never asking and never writing", async () => {
    const result = await runCommandForTest([AgentsSetupCommand], ["agents", "setup"]);
    expect(result.exitCode).toBe(2);
    expect(result.asked).toEqual([]);
    expect(result.stderr).toContain("--target");
    expect(setupAgents).not.toHaveBeenCalled();
  });

  it("offers the tools as a multi-select in a terminal", async () => {
    vi.mocked(setupAgents).mockReturnValue({ ...done, targets: ["codex"], created: [".codex"] });
    const result = await runCommandForTest([AgentsSetupCommand], ["agents", "setup"], {
      answers: [["codex"]],
    });
    expect(result.asked).toEqual(["Which AI tools should this project be set up for?"]);
    expect(result.exitCode).toBe(0);
    expect(setupAgents).toHaveBeenCalledWith("/work", ["codex"]);
  });

  it("refuses a tool it does not know with exit 2, before anything is written", async () => {
    const result = await runCommandForTest(
      [AgentsSetupCommand],
      ["agents", "setup", "--target", "windsurf"],
    );
    expect(result.exitCode).toBe(2);
    expect(result.stderr).toContain("claude-code, opencode, cursor, codex");
    expect(setupAgents).not.toHaveBeenCalled();
  });

  it("fails with 1 on a conflict or a broken source", async () => {
    vi.mocked(setupAgents).mockReturnValue({
      ...done,
      targets: ["cursor"],
      conflict: [
        ".cursor: a symbolic link where Cursor's folder belongs; setup writes nothing for cursor",
      ],
      broken: [".mcp.yaml: mcpServers must be a map of servers"],
    });
    const result = await runCommandForTest(
      [AgentsSetupCommand],
      ["agents", "setup", "--target", "cursor"],
    );
    expect(result.exitCode).toBe(1);
    expect(result.stdout).toContain("conflict: .cursor");
    expect(result.stdout).toContain("broken: .mcp.yaml");
  });

  it("lists a broken .mcp.yaml once when setup and sync both report it", async () => {
    const broken = ".mcp.yaml: mcpServers must be a map of servers";
    vi.mocked(setupAgents).mockReturnValue({
      ...done,
      targets: ["cursor"],
      broken: [broken],
      projection: { ...projection, broken: [broken] },
    });
    const result = await runCommandForTest(
      [AgentsSetupCommand],
      ["agents", "setup", "--target", "cursor", "--json"],
    );
    expect(result.exitCode).toBe(1);
    // A non-zero exit without an error still carries the data: `{ ok: false, data: { …, findings } }`.
    expect((result.json as { ok: boolean; data: { findings: unknown[] } }).ok).toBe(false);
    expect((result.json as { data: { findings: unknown[] } }).data.findings).toEqual([
      { dir: "", text: `broken: ${broken}` },
    ]);
  });

  it("fails with 1 when sync leaves drift it cannot fix, such as an unguarded OpenCode", async () => {
    const drift =
      ".opencode/plugins: no OpenCode plugin runs .agents/hooks/guard.mjs, so OpenCode calls are not guarded; run `stackra agents setup --target opencode` to add the guard plugin (.opencode/plugins/guard/)";
    vi.mocked(setupAgents).mockReturnValue({
      ...done,
      targets: ["opencode"],
      kept: [".opencode/plugins/guard/index.mjs: already there; setup never overwrites it"],
      projection: { ...projection, drift: [drift] },
    });
    const result = await runCommandForTest(
      [AgentsSetupCommand],
      ["agents", "setup", "--target", "opencode", "--json"],
    );
    expect(result.exitCode).toBe(1);
    expect((result.json as { data: { findings: unknown[] } }).data.findings).toEqual([
      { dir: "", text: `drift: ${drift}` },
    ]);
  });

  it("is documented in the package README", () => {
    const readme = readFileSync(new URL("../../../../README.md", import.meta.url), "utf8");
    expect(readme).toMatch(/^\| `stackra agents setup --target <tool>` +\|/m);
    expect(readme).toContain("## Agent setup");
  });
});
