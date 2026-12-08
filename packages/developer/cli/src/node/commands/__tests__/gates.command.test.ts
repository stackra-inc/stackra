/**
 * Stackra file contract:
 * Purpose: unit tests of `GatesCommand` on the console: `stackra gates --json` reports the `GatesReport` as its data
 *          and exits 1 on a red gate; `--verify` reaches the body as a flag; `--list` prints the gate's steps.
 * Boundary: test only; `CHECK_PHASES` is replaced, so no tool runs; the folder is a fresh temporary one (no git, so
 *           the report carries no fingerprint and `--verify` refuses it as stale).
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0506 (`--json` data); STA-3633.
 */
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { runCommandForTest } from "@stackra/console/testing";
import { afterEach, beforeEach, describe, expect, it } from "@stackra/testing";
import { vi } from "vitest";

import { GatesCommand } from "#node/commands/gates.command";
import { CI_VARIABLES } from "#node/constants/ci-variables.constant";
import { toolFinding } from "#node/functions/tool-finding.function";
import type { CheckPhase } from "#node/types/check-phase.type";

const state = vi.hoisted(() => ({ phases: [] as CheckPhase[] }));

vi.mock("#node/constants/check-phases.constant", () => ({
  get CHECK_PHASES() {
    return state.phases;
  },
}));

/** A bypass finding. */
const FINDING = toolFinding(
  { name: "bypass", tool: "stackra", adr: "0142" },
  { rule: "bypass-import", path: "services/a/src/app.ts", line: 1, message: "imports hono" },
);

let cwd: string;

beforeEach(() => {
  for (const name of CI_VARIABLES) vi.stubEnv(name, "");
  cwd = mkdtempSync(join(tmpdir(), "stackra-gates-"));
  writeFileSync(join(cwd, "pnpm-workspace.yaml"), "packages: []\n");
  state.phases = [
    { name: "bypass", tool: "stackra", adr: "0142", run: async () => ({ findings: [FINDING] }) },
    { name: "gen", tool: "gen", adr: "0294", run: async () => ({ findings: [] }) },
  ];
});

afterEach(() => {
  vi.unstubAllEnvs();
  rmSync(cwd, { recursive: true, force: true });
});

describe(GatesCommand, () => {
  it("reports the gate report as its --json data and exits 1 when red", async () => {
    const result = await runCommandForTest([GatesCommand], ["gates", "--json"], { cwd });
    expect(result.exitCode).toBe(1);
    const { data } = result.json as { data: Record<string, unknown> };
    expect(data).toMatchObject({ schema: 1, status: "red", head: null, fingerprint: null });
    expect(data["findings"]).toEqual([FINDING]);
  });

  it("hands --verify to the body", async () => {
    await runCommandForTest([GatesCommand], ["gates"], { cwd });
    const result = await runCommandForTest([GatesCommand], ["gates", "--verify", "--json"], {
      cwd,
    });
    expect(result.exitCode).toBe(1);
    expect((result.json as { data: unknown }).data).toMatchObject({ status: "red", fresh: false });
  });

  it("lists the gate's steps with --list", async () => {
    const result = await runCommandForTest([GatesCommand], ["gates", "--list"], { cwd });
    expect(result.exitCode).toBe(0);
    expect(result.stdout).toContain("bypass");
    expect(result.stdout).toContain("stackra check --only gen");
  });
});
