/**
 * Stackra file contract:
 * Purpose: unit tests of `runGates` over stand-in phases in a real git repository: it runs only the gate phases, every
 *          one even after a failure; writes `.stackra/gates.json` with the verdict, the commit, the fingerprint, the
 *          rows and the findings; exits 0 only when green (a red phase or a gap is 1); reports the `GatesReport` as
 *          its `--json` data; refuses `--only`, `--skip` and `--affected`, which would narrow the gates. `--verify` exits
 *          0 only on a green report made on the tree as it is now, and refuses a missing, unreadable, red or stale
 *          report, or one that leaves a gate out, naming the reason.
 * Boundary: test only; `CHECK_PHASES` is replaced, so no tool runs; the CI variables are cleared.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0282 (decision 3); STA-3633.
 */
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { CI_VARIABLES } from "#node/constants/ci-variables.constant";
import { CliUsageError } from "#node/errors/cli-usage.error";
import { NOT_INSTALLED_OUTCOME } from "#node/constants/not-installed-outcome.constant";
import { captureIo } from "#node/functions/capture-io.function";
import { runGates } from "#node/functions/run-gates.function";
import { toolFinding } from "#node/functions/tool-finding.function";
import type { CheckPhase } from "#node/types/check-phase.type";
import type { CliContext } from "#node/types/cli-context.type";
import type { GatesReport } from "#node/types/gates-report.type";

const state = vi.hoisted(() => ({ phases: [] as CheckPhase[], ran: [] as string[] }));

vi.mock("#node/constants/check-phases.constant", () => ({
  get CHECK_PHASES() {
    return state.phases;
  },
}));

/** A stand-in phase that records its run and resolves with `outcome`. */
const phase = (name: string, outcome: Awaited<ReturnType<CheckPhase["run"]>>): CheckPhase => ({
  name,
  tool: name,
  adr: null,
  run: async () => {
    state.ran.push(name);
    return outcome;
  },
});

/** A gen finding. */
const STALE = toolFinding(
  { name: "gen", tool: "gen", adr: "0294" },
  { rule: "stale", path: "services/a/stackra.manifest.json", message: "out of date" },
);

/** A git repository with one commit and `.stackra/` ignored, as an app made by `stackra create` has. */
function repository(): string {
  const root = mkdtempSync(join(tmpdir(), "gates-"));
  const git = (...args: string[]) =>
    execFileSync("git", args, {
      cwd: root,
      env: {
        ...process.env,
        GIT_AUTHOR_NAME: "t",
        GIT_AUTHOR_EMAIL: "t@example.com",
        GIT_COMMITTER_NAME: "t",
        GIT_COMMITTER_EMAIL: "t@example.com",
      },
    });
  git("init", "-q");
  writeFileSync(join(root, "pnpm-workspace.yaml"), "packages: []\n");
  writeFileSync(join(root, ".gitignore"), ".stackra/\n");
  git("add", ".");
  git("commit", "-q", "--no-verify", "-m", "init");
  return root;
}

/** Runs `stackra gates` with `values` at `root`. */
async function gates(
  root: string,
  values: CliContext["values"] = {},
): Promise<{ code: number; text: string; data: unknown }> {
  const { io, output } = captureIo();
  let data: unknown;
  const code = await runGates({
    cwd: root,
    io,
    values,
    positionals: [],
    rest: [],
    cli: async () => 0,
    report: (reported) => {
      data = reported;
    },
  });
  return { code, text: output(), data };
}

/** The report on disk at `root`. */
const reportAt = (root: string): GatesReport =>
  JSON.parse(readFileSync(join(root, ".stackra/gates.json"), "utf8")) as GatesReport;

beforeEach(() => {
  for (const name of CI_VARIABLES) vi.stubEnv(name, "");
  state.ran = [];
  state.phases = [
    phase("config", { findings: [] }),
    phase("lint", { findings: [] }),
    phase("bypass", { findings: [] }),
    phase("gen", { findings: [] }),
    phase("design", { findings: [], skipped: "no boards or screens" }),
  ];
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe(runGates, () => {
  it("runs only the gate phases and writes a green report", async () => {
    const root = repository();
    const { code, text, data } = await gates(root);
    expect(code).toBe(0);
    expect(state.ran).toEqual(["config", "bypass", "gen", "design"]);
    const report = reportAt(root);
    expect(report).toMatchObject({ schema: 1, status: "green", findings: [] });
    expect(report.head).toMatch(/^[0-9a-f]{40}$/);
    expect(report.fingerprint).toMatch(/^[0-9a-f]{64}$/);
    expect(report.phases.map((row) => [row.phase, row.status])).toEqual([
      ["config", "passed"],
      ["bypass", "passed"],
      ["gen", "passed"],
      ["design", "skipped (no boards or screens)"],
    ]);
    expect(data).toEqual(report);
    expect(text).toContain("gates: green, report in .stackra/gates.json");
  });

  it("keeps going after a failed gate and writes a red report", async () => {
    state.phases[0] = phase("config", { findings: [STALE] });
    const root = repository();
    expect((await gates(root)).code).toBe(1);
    expect(state.ran).toEqual(["config", "bypass", "gen", "design"]);
    expect(reportAt(root)).toMatchObject({ status: "red", findings: [STALE] });
  });

  it("writes a gap when a gate's tool is not installed", async () => {
    state.phases[4] = phase("design", NOT_INSTALLED_OUTCOME);
    const root = repository();
    expect((await gates(root)).code).toBe(1);
    expect(reportAt(root).status).toBe("gap");
  });

  it("prints no text line after the findings under --json", async () => {
    const root = repository();
    const { text } = await gates(root, { json: true });
    expect(text).not.toContain("gates: green");
  });

  it("verifies a green report on the same tree, and refuses it once the tree changes", async () => {
    const root = repository();
    await gates(root);
    state.ran = [];
    const fresh = await gates(root, { verify: true });
    expect(fresh.code).toBe(0);
    expect(state.ran).toEqual([]);
    expect(fresh.data).toMatchObject({ status: "green", fresh: true });
    writeFileSync(join(root, "new.ts"), "export {};\n");
    const stale = await gates(root, { verify: true });
    expect(stale.code).toBe(1);
    expect(stale.data).toMatchObject({ status: "stale", fresh: false });
    expect(stale.text).toContain("older than the last change");
  });

  it("refuses a missing, unreadable or red report", async () => {
    const root = repository();
    expect((await gates(root, { verify: true })).text).toContain("no gate report");
    mkdirSync(join(root, ".stackra"), { recursive: true });
    writeFileSync(join(root, ".stackra/gates.json"), "not json");
    expect((await gates(root, { verify: true })).text).toContain("is not a gate report");
    state.phases[3] = phase("gen", { findings: [STALE] });
    await gates(root);
    const red = await gates(root, { verify: true });
    expect(red.code).toBe(1);
    expect(red.text).toContain("the gates are red");
  });

  it("refuses the flags that would narrow the gates, and runs nothing", async () => {
    const root = repository();
    // `--skip design` or `--affected` would otherwise write a green report that `--verify` accepts.
    await expect(gates(root, { skip: "design" })).rejects.toBeInstanceOf(CliUsageError);
    await expect(gates(root, { only: "config" })).rejects.toBeInstanceOf(CliUsageError);
    await expect(gates(root, { affected: true })).rejects.toBeInstanceOf(CliUsageError);
    expect(state.ran).toEqual([]);
    // `--affected` left off (false) is no narrowing.
    expect((await gates(root, { affected: false })).code).toBe(0);
  });

  it("refuses a green report that leaves a gate out", async () => {
    const root = repository();
    await gates(root);
    const path = join(root, ".stackra/gates.json");
    const report = reportAt(root);
    const partial = { ...report, phases: report.phases.filter((row) => row.phase !== "design") };
    writeFileSync(path, `${JSON.stringify(partial, null, 2)}\n`);
    const verified = await gates(root, { verify: true });
    expect(verified.code).toBe(1);
    expect(verified.data).toMatchObject({ status: "gap", fresh: false });
    expect(verified.text).toContain("does not cover design");
  });
});
