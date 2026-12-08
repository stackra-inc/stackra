/**
 * Stackra file contract:
 * Purpose: unit tests of the `stackra check` phases: their order, and how the tool phases read their tool's output
 *          (oxfmt, cspell, gitleaks, oxlint, turbo typecheck, test and test:coverage) with the tool replaced, plus
 *          "skipped (not installed)" with the typed `notInstalled` mark when it cannot start (review L2). oxfmt's exit
 *          2 (a file it could not parse) fails the format phase instead of passing it (review L4).
 * Boundary: test only; `runCaptured` is replaced, so no tool runs.
 * Runtime: node (vitest)
 * Governing contract: ADR 0282 (decision 3); ADR 0022 (test placement).
 */
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { beforeEach, describe, expect, it, vi } from "vitest";

import { CHECK_PHASES } from "#node/constants/check-phases.constant";
import { COVERAGE_PHASE } from "#node/constants/coverage-phase.constant";
import { FORMAT_PHASE } from "#node/constants/format-phase.constant";
import { LINT_PHASE } from "#node/constants/lint-phase.constant";
import { SECRETS_PHASE } from "#node/constants/secrets-phase.constant";
import { SPELLING_PHASE } from "#node/constants/spelling-phase.constant";
import { TEST_PHASE } from "#node/constants/test-phase.constant";
import { TYPECHECK_PHASE } from "#node/constants/typecheck-phase.constant";
import { captureIo } from "#node/functions/capture-io.function";
import type { CheckRun } from "#node/types/check-run.type";
import type { ToolOutput } from "#node/types/tool-output.type";

const tool = vi.hoisted(() => ({
  calls: [] as { command: string; args: readonly string[] }[],
  outputs: [] as (ToolOutput | undefined)[],
}));

vi.mock("#node/functions/run-captured.function", () => ({
  runCaptured: async (command: string, args: readonly string[]) => {
    tool.calls.push({ command, args });
    return tool.outputs.shift();
  },
}));

/** A run over a fresh folder. */
function runIn(
  root = mkdtempSync(join(tmpdir(), "phase-")),
  extra: Partial<CheckRun> = {},
): CheckRun {
  return {
    root,
    fix: false,
    files: undefined,
    base: undefined,
    ci: false,
    io: captureIo().io,
    ...extra,
  };
}

beforeEach(() => {
  tool.calls = [];
  tool.outputs = [];
});

describe("check phases", () => {
  it("run in the order of the quality-gate proposal", () => {
    expect(CHECK_PHASES.map((phase) => phase.name)).toEqual([
      "config",
      "format",
      "spelling",
      "secrets",
      "structure",
      "docs",
      "lint",
      "bypass",
      "hooks",
      "gen",
      "typecheck",
      "design",
      "catalogues",
      "test",
      "coverage",
    ]);
  });

  it("report skipped (not installed) when the tool cannot start", async () => {
    for (const phase of [
      FORMAT_PHASE,
      SPELLING_PHASE,
      LINT_PHASE,
      TYPECHECK_PHASE,
      TEST_PHASE,
      COVERAGE_PHASE,
    ]) {
      tool.outputs = [undefined];
      expect(await phase.run(runIn())).toEqual({
        findings: [],
        skipped: "not installed",
        notInstalled: true,
      });
    }
  });

  it("format lists unformatted files as fixable, writes first with --fix, and skips an empty affected set", async () => {
    tool.outputs = [{ code: 1, stdout: "a.ts\nb.md\n", stderr: "" }];
    const { findings } = await FORMAT_PHASE.run(runIn());
    expect(findings.map((f) => [f.path, f.fixable])).toEqual([
      ["a.ts", true],
      ["b.md", true],
    ]);
    tool.outputs = [
      { code: 0, stdout: "", stderr: "" },
      { code: 0, stdout: "", stderr: "" },
    ];
    await FORMAT_PHASE.run(runIn(undefined, { fix: true, files: ["a.ts"] }));
    expect(tool.calls.slice(-2).map((call) => call.args[0])).toEqual([
      "--write",
      "--list-different",
    ]);
    expect(await FORMAT_PHASE.run(runIn(undefined, { files: [] }))).toEqual({ findings: [] });
  });

  it("format fails on oxfmt's exit 2, a file it could not parse, keeping the files it listed (L4)", async () => {
    tool.outputs = [
      {
        code: 2,
        stdout: "b.ts",
        stderr:
          "  x Unexpected token\nError occurred when checking code style in the above files.\n",
      },
    ];
    const { findings } = await FORMAT_PHASE.run(runIn());
    expect(findings.map((f) => [f.path, f.rule, f.severity])).toEqual([
      ["b.ts", "format", "error"],
      [".", "exit", "error"],
    ]);
    expect(findings[1]?.message).toBe(
      "oxfmt exited 2: Error occurred when checking code style in the above files.",
    );
    tool.outputs = [{ code: 1, stdout: "", stderr: "Failed to load configuration file.\n" }];
    expect((await FORMAT_PHASE.run(runIn())).findings.map((f) => f.rule)).toEqual(["exit"]);
  });

  it("spelling reads cspell's issue lines", async () => {
    tool.outputs = [{ code: 1, stdout: "./docs/a.md:3:7 - Unknown word (colour)\n", stderr: "" }];
    const { findings } = await SPELLING_PHASE.run(runIn());
    expect(findings).toEqual([
      expect.objectContaining({
        path: "docs/a.md",
        line: 3,
        column: 7,
        rule: "unknown-word",
        adr: "0300",
      }),
    ]);
  });

  it("secrets reports a failed gitleaks run without a report as an exit finding", async () => {
    tool.outputs = [{ code: 126, stdout: "", stderr: "bad flag\n" }];
    const { findings } = await SECRETS_PHASE.run(runIn());
    expect(findings).toEqual([
      expect.objectContaining({ rule: "exit", message: "gitleaks exited 126: bad flag" }),
    ]);
  });

  it("lint reads oxlint's JSON, keeps warnings non-failing, and only lints JS and TS files", async () => {
    const diagnostics = [
      {
        message: "no debugger",
        code: "eslint(no-debugger)",
        severity: "error",
        filename: "a.ts",
        labels: [{ span: { line: 2, column: 13 } }],
      },
      {
        message: "unused",
        code: "eslint(no-unused-vars)",
        severity: "warning",
        filename: "a.ts",
        labels: [],
      },
    ];
    tool.outputs = [{ code: 1, stdout: JSON.stringify({ diagnostics }), stderr: "" }];
    const { findings } = await LINT_PHASE.run(runIn(undefined, { files: ["a.ts", "README.md"] }));
    expect(findings.map((f) => [f.rule, f.line, f.severity])).toEqual([
      ["eslint(no-debugger)", 2, "error"],
      ["eslint(no-unused-vars)", null, "warning"],
    ]);
    expect(tool.calls[0]?.args).toEqual(["-f", "json", "a.ts"]);
  });

  it("typecheck locates compiler errors in their member through the turbo prefix", async () => {
    const root = mkdtempSync(join(tmpdir(), "phase-"));
    writeFileSync(join(root, "pnpm-workspace.yaml"), "packages:\n  - packages/*/*\n");
    mkdirSync(join(root, "packages/data/demo"), { recursive: true });
    writeFileSync(join(root, "packages/data/demo/package.json"), '{ "name": "@stackra/demo" }');
    tool.outputs = [
      {
        code: 1,
        stdout:
          "@stackra/demo:typecheck: src/a.ts(4,9): error TS2322: Type 'x' is not assignable.\n",
        stderr: "",
      },
    ];
    const { findings } = await TYPECHECK_PHASE.run(
      runIn(root, { files: ["x"], base: "origin/dev" }),
    );
    expect(findings).toEqual([
      expect.objectContaining({
        path: "packages/data/demo/src/a.ts",
        line: 4,
        column: 9,
        rule: "TS2322",
      }),
    ]);
    expect(tool.calls[0]?.args).toContain("--filter=...[origin/dev]");
  });

  it("typecheck falls back to tsc per member when turbo reports a dependency cycle", async () => {
    const root = mkdtempSync(join(tmpdir(), "phase-"));
    writeFileSync(join(root, "pnpm-workspace.yaml"), "packages:\n  - packages/*/*\n");
    for (const name of ["demo", "other"]) {
      mkdirSync(join(root, "packages/data", name), { recursive: true });
      writeFileSync(
        join(root, "packages/data", name, "package.json"),
        `{ "name": "@stackra/${name}" }`,
      );
    }
    writeFileSync(join(root, "packages/data/demo/tsconfig.json"), "{}");
    tool.outputs = [
      {
        code: 1,
        stdout: "",
        stderr:
          "  x Invalid task configuration\n  | dependency cycle, or by explicit task references that form a loop.\n",
      },
      { code: 2, stdout: "src/a.ts(4,9): error TS2322: Type 'x' is not assignable.\n", stderr: "" },
    ];
    const { findings } = await TYPECHECK_PHASE.run(runIn(root));
    expect(findings).toEqual([
      expect.objectContaining({
        path: "packages/data/demo/src/a.ts",
        line: 4,
        column: 9,
        rule: "TS2322",
      }),
    ]);
    expect(tool.calls.map((call) => call.command)).toEqual(["turbo", "tsc"]);
    expect(tool.calls[1]?.args).toEqual(["--noEmit", "-p", join(root, "packages/data/demo")]);

    tool.calls = [];
    tool.outputs = [undefined];
    expect(
      await TYPECHECK_PHASE.run(runIn(root, { files: ["packages/data/other/src/b.ts"] })),
    ).toEqual({
      findings: [],
      skipped: "not installed",
      notInstalled: true,
    });
    expect(tool.calls.map((call) => call.command)).toEqual(["turbo"]);
  });

  it("test names each failed turbo task", async () => {
    tool.outputs = [
      { code: 1, stdout: " Failed:    @stackra/a#test, @stackra/b#test\n", stderr: "" },
    ];
    const { findings } = await TEST_PHASE.run(runIn());
    expect(findings.map((f) => f.message)).toEqual([
      "@stackra/a#test failed; run `turbo run @stackra/a#test` for the output",
      "@stackra/b#test failed; run `turbo run @stackra/b#test` for the output",
    ]);
  });

  it("coverage runs turbo's test:coverage, affected members only with --affected, and names each member below its floor", async () => {
    tool.outputs = [{ code: 0, stdout: "", stderr: "" }];
    expect(await COVERAGE_PHASE.run(runIn())).toEqual({ findings: [] });
    expect(tool.calls.at(-1)).toEqual({
      command: "turbo",
      args: ["run", "test:coverage", "--continue"],
    });
    tool.outputs = [
      {
        code: 1,
        stdout:
          "ERROR: Coverage for branches (71.2%) does not meet global threshold (80%)\n Failed:    @stackra/iam#test:coverage\n",
        stderr: "",
      },
    ];
    const { findings } = await COVERAGE_PHASE.run(
      runIn(undefined, { files: ["packages/security/iam/src/a.ts"], base: "origin/dev" }),
    );
    expect(tool.calls.at(-1)?.args).toEqual([
      "run",
      "test:coverage",
      "--continue",
      "--filter=...[origin/dev]",
    ]);
    expect(findings).toEqual([
      expect.objectContaining({
        phase: "coverage",
        rule: "failed",
        adr: "0182",
        message:
          "@stackra/iam#test:coverage failed; run `turbo run @stackra/iam#test:coverage` for the output",
      }),
    ]);
  });
});
