/**
 * Stackra file contract:
 * Purpose: unit tests of `runCheck` over stand-in phases: a clean run exits 0 with the summary, a failing phase stops
 *          the later ones, a missing tool is "skipped (not installed)" on a developer machine, a throwing phase becomes
 *          a crash finding, a warning never fails, and `--format json` prints only the findings array; in CI a missing
 *          tool fails the run naming the tool, unless `--allow-skip <phase>` (then the summary lists the skip and the
 *          JSON array carries an `allowed-skip` warning), and a phase with nothing to check stays skipped. CI is read
 *          from every common CI variable, not only `CI`; "not installed" is the typed `notInstalled` mark, not the
 *          wording; `--keep-going` fails each missing tool; an unknown `--allow-skip` name is a usage error (review L1,
 *          L2, L3). The run reports its phases and findings (`context.report`, the `--json` data of the classes).
 * Boundary: test only; `CHECK_PHASES` is replaced, so no tool runs.
 * Runtime: node (vitest)
 * Governing contract: ADR 0282 (decision 3); ADR 0022 (test placement); the CI/CD inventory of 2026-12-04
 *                     (section 5, item 1: in CI a check that cannot run fails); front-door review of 2026-12-04;
 *                     STA-2883 spec FR-005.
 */
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, describe, expect, it, vi } from "vitest";

import { CI_VARIABLES } from "#node/constants/ci-variables.constant";
import { NOT_INSTALLED_OUTCOME } from "#node/constants/not-installed-outcome.constant";
import { CliUsageError } from "#node/errors/cli-usage.error";
import { captureIo } from "#node/functions/capture-io.function";
import { runCheck } from "#node/functions/run-check.function";
import { toolFinding } from "#node/functions/tool-finding.function";
import type { CheckPhase } from "#node/types/check-phase.type";
import type { CliContext } from "#node/types/cli-context.type";

const state = vi.hoisted(() => ({ phases: [] as CheckPhase[] }));

vi.mock("#node/constants/check-phases.constant", () => ({
  get CHECK_PHASES() {
    return state.phases;
  },
}));

/** A stand-in phase that resolves with `run`'s outcome. */
const phase = (name: string, run: CheckPhase["run"]): CheckPhase => ({
  name,
  tool: name,
  adr: null,
  run,
});

/** Runs `stackra check` with `values` in an empty folder and returns the exit code and the output. */
async function check(values: CliContext["values"]): Promise<{ code: number; text: string }> {
  const { io, output } = captureIo();
  const code = await runCheck(
    {
      cwd: mkdtempSync(join(tmpdir(), "check-")),
      io,
      values,
      positionals: [],
      rest: [],
      cli: async () => 0,
    },
    {},
  );
  return { code, text: output() };
}

/** A developer machine: every CI variable cleared, so the test does not depend on where it runs. */
const developerMachine = () => {
  for (const name of CI_VARIABLES) vi.stubEnv(name, "");
};

/** A CI job that sets only `name` (`TF_BUILD` for Azure Pipelines), every other CI variable cleared. */
const ciJob = (name = "CI") => {
  developerMachine();
  vi.stubEnv(name, "true");
};

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("runCheck", () => {
  it("exits 0 and prints the summary when every phase passes or is skipped", async () => {
    // A developer machine: no CI variable, so a missing tool is a skip, as before.
    developerMachine();
    state.phases = [
      phase("config", async () => ({ findings: [] })),
      phase("spelling", async () => NOT_INSTALLED_OUTCOME),
    ];
    const { code, text } = await check({ only: "config,spelling" });
    expect(code).toBe(0);
    expect(text).toMatch(/config\s+passed/);
    expect(text).toMatch(/spelling\s+skipped \(not installed\)/);
  });

  it("prints findings by phase, fails, and does not run the phases after a failure", async () => {
    const later = vi.fn(async () => ({ findings: [] }));
    state.phases = [
      phase("format", async () => ({
        findings: [
          toolFinding(
            { name: "format", tool: "oxfmt", adr: null },
            { rule: "format", path: "a.ts", message: "x", fixable: true },
          ),
        ],
      })),
      phase("lint", later),
    ];
    const { code, text } = await check({ only: "format,lint" });
    expect(code).toBe(1);
    expect(text).toContain("\nformat\na.ts  oxfmt/format  x  [fixable]\n");
    expect(text).toMatch(/lint\s+not run/);
    expect(later).not.toHaveBeenCalled();
  });

  it("runs every phase after a failure with --keep-going and still exits 1", async () => {
    const later = vi.fn(async () => ({ findings: [] }));
    state.phases = [
      phase("format", async () => ({
        findings: [
          toolFinding(
            { name: "format", tool: "oxfmt", adr: null },
            { rule: "format", message: "x" },
          ),
        ],
      })),
      phase("lint", later),
    ];
    const { code, text } = await check({ only: "format,lint", "keep-going": true });
    expect(code).toBe(1);
    expect(later).toHaveBeenCalledOnce();
    expect(text).toMatch(/lint\s+passed/);
  });

  it("reports a gen finding lint already reported on the same file once", async () => {
    state.phases = [
      phase("lint", async () => ({
        findings: [
          toolFinding(
            { name: "lint", tool: "oxlint", adr: null },
            { rule: "stackra(one-declaration-per-file)", path: "a.ts", message: "split" },
          ),
        ],
      })),
      phase("gen", async () => ({
        findings: [
          toolFinding(
            { name: "gen", tool: "gen", adr: null },
            { rule: "two_declarations_in_file", path: "a.ts", message: "two" },
          ),
        ],
      })),
    ];
    const { text } = await check({ only: "lint,gen", "keep-going": true, format: "json" });
    expect(JSON.parse(text)).toEqual([
      expect.objectContaining({
        rule: "stackra(one-declaration-per-file)",
        message: "split (gen two_declarations_in_file agrees)",
      }),
    ]);
  });

  it("turns a throwing phase into a crash finding and keeps warnings from failing", async () => {
    state.phases = [
      phase("lint", async () => ({
        findings: [
          toolFinding(
            { name: "lint", tool: "oxlint", adr: null },
            { rule: "r", message: "w", severity: "warning" },
          ),
        ],
      })),
      phase("docs", async () => {
        throw new Error("boom");
      }),
    ];
    const { code, text } = await check({ only: "lint,docs" });
    expect(code).toBe(1);
    expect(text).toMatch(/lint\s+passed/);
    expect(text).toContain("docs/crash  boom");
  });

  it("prints only a JSON array of findings with --format json", async () => {
    state.phases = [
      phase("config", async () => ({
        findings: [
          toolFinding(
            { name: "config", tool: "repo-checks", adr: null },
            { rule: "json-configs", path: "x.json", message: "convert (ADR 0007)" },
          ),
        ],
      })),
    ];
    const { code, text } = await check({ only: "config", format: "json" });
    expect(code).toBe(1);
    expect(JSON.parse(text)).toEqual([
      expect.objectContaining({
        phase: "config",
        rule: "json-configs",
        path: "x.json",
        adr: "0007",
      }),
    ]);
  });

  // @covers sta-2883:FR-005
  it("reports each phase and every finding, whatever the format", async () => {
    state.phases = [
      phase("config", async () => ({
        findings: [
          toolFinding(
            { name: "config", tool: "repo-checks", adr: null },
            { rule: "json-configs", path: "x.json", message: "convert", fixable: true },
          ),
        ],
      })),
      phase("lint", async () => ({ findings: [] })),
    ];
    for (const format of ["text", "json", "github"]) {
      const report = vi.fn();
      const { io } = captureIo();
      const code = await runCheck(
        {
          cwd: mkdtempSync(join(tmpdir(), "check-")),
          io,
          values: { only: "config,lint", format },
          positionals: [],
          rest: [],
          cli: async () => 0,
          report,
        },
        {},
      );
      expect(code).toBe(1);
      expect(report).toHaveBeenCalledExactlyOnceWith({
        phases: [
          {
            phase: "config",
            status: "failed",
            findings: 1,
            fixable: 1,
            durationMs: expect.any(Number),
          },
          { phase: "lint", status: "not run", findings: 0, fixable: 0, durationMs: 0 },
        ],
        findings: [
          expect.objectContaining({ phase: "config", rule: "json-configs", path: "x.json" }),
        ],
      });
    }
  });
});

describe("runCheck in CI (fail closed)", () => {
  it("fails a phase whose tool is missing, naming the tool and the way out", async () => {
    ciJob();
    state.phases = [
      phase("config", async () => ({ findings: [] })),
      phase("spelling", async () => NOT_INSTALLED_OUTCOME),
    ];
    const { code, text } = await check({ only: "config,spelling" });
    expect(code).toBe(1);
    expect(text).toMatch(/spelling\s+failed/);
    expect(text).toContain("spelling is not installed, so the spelling phase cannot run");
    expect(text).toContain("--allow-skip spelling");
  });

  it("skips it only with --allow-skip, and the summary says so", async () => {
    ciJob();
    state.phases = [
      phase("config", async () => ({ findings: [] })),
      phase("spelling", async () => NOT_INSTALLED_OUTCOME),
    ];
    const { code, text } = await check({ only: "config,spelling", "allow-skip": "spelling" });
    expect(code).toBe(0);
    expect(text).toMatch(/spelling\s+skipped by --allow-skip \(not installed\)/);
    expect(text).toContain("skipped by --allow-skip: spelling");
  });

  it("keeps a phase with nothing to check skipped, without the flag", async () => {
    ciJob();
    // `spec` is a retired name that selects nothing since 0.34.0, so a live phase stands in for "nothing to check".
    state.phases = [phase("config", async () => ({ findings: [], skipped: "no config files" }))];
    const { code, text } = await check({ only: "config" });
    expect(code).toBe(0);
    expect(text).toMatch(/config\s+skipped \(no config files\)/);
  });

  it("knows CI from any common CI variable, not only CI (L1)", async () => {
    for (const name of ["TF_BUILD", "JENKINS_URL", "GITHUB_ACTIONS", "STACKRA_CI"]) {
      ciJob(name);
      vi.stubEnv("CI", "");
      state.phases = [phase("spelling", async () => NOT_INSTALLED_OUTCOME)];
      expect((await check({ only: "spelling" })).code, name).toBe(1);
    }
  });

  it("reads the typed mark, not the wording of the skip (L2)", async () => {
    ciJob();
    state.phases = [
      phase("test", async () => ({ ...NOT_INSTALLED_OUTCOME, skipped: "not installed (turbo)" })),
    ];
    expect((await check({ only: "test" })).code).toBe(1);
  });

  it("reports an allowed skip in the JSON array as a warning, and still exits 0 (L3)", async () => {
    ciJob();
    state.phases = [phase("spelling", async () => NOT_INSTALLED_OUTCOME)];
    const { code, text } = await check({
      only: "spelling",
      "allow-skip": "spelling",
      format: "json",
    });
    expect(code).toBe(0);
    expect(JSON.parse(text)).toEqual([
      expect.objectContaining({ phase: "spelling", rule: "allowed-skip", severity: "warning" }),
    ]);
  });

  it("fails every missing tool with --keep-going, allows only the named one, and refuses an unknown name", async () => {
    ciJob();
    state.phases = [
      phase("format", async () => NOT_INSTALLED_OUTCOME),
      phase("spelling", async () => NOT_INSTALLED_OUTCOME),
      phase("secrets", async () => NOT_INSTALLED_OUTCOME),
    ];
    const { code, text } = await check({
      only: "format,spelling,secrets",
      "keep-going": true,
      "allow-skip": "spelling",
    });
    expect(code).toBe(1);
    expect(text).toMatch(/format\s+failed/);
    expect(text).toMatch(/spelling\s+skipped by --allow-skip/);
    expect(text).toMatch(/secrets\s+failed/);
    expect(text).toContain("skipped by --allow-skip: spelling");
    await expect(check({ only: "format", "allow-skip": "nope" })).rejects.toThrow(CliUsageError);
  });
});
