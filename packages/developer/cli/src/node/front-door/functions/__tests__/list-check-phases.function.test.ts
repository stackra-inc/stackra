/**
 * Stackra file contract:
 * Purpose: unit tests of `--list` on the check commands (`listCheckPhases`): `stackra check --list` and `stackra
 *          verify --list` print the steps of the one `CHECK_PHASES` definition (verify adds the opt-in `test` and
 *          `coverage`, exactly as `check --with-tests`), `--format json` gives each step's name, tool, ADR and the
 *          command that runs it alone, `--only`/`--skip` select as a run does, and listing runs no phase. A row carries the flags that change
 *          what its step checks (`--fix` from `code:fix`, `--affected`, `--base <ref>`, quoted when a shell would split
 *          it); `--json` is `--format json`; `--format github` prints the text rows (review L5).
 * Boundary: test only; `runCheck` is replaced by a spy that must stay uncalled, so no tool starts.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); amendment 2026-12-04 item A45 (check and the CI gate are one
 *                     definition).
 */
import { describe, expect, it } from "@stackra/testing";
import { vi } from "vitest";

import { CHECK_PHASES } from "#node/constants/check-phases.constant";
import { GATE_ONLY_PHASES } from "#node/constants/gate-only-phases.constant";
import { OPT_IN_PHASES } from "#node/constants/opt-in-phases.constant";
import { captureIo } from "#node/functions/capture-io.function";
import { checkCommand } from "#node/functions/check-command.function";
import { runCheck } from "#node/functions/run-check.function";
import type { CliContext } from "#node/types/cli-context.type";

vi.mock("#node/functions/run-check.function", () => ({ runCheck: vi.fn(async () => 0) }));

/** Runs a check command with `values` and returns its exit code and output. */
async function list(
  command: ReturnType<typeof checkCommand>,
  values: CliContext["values"],
): Promise<{ code: number; output: string }> {
  const { io, output } = captureIo();
  const code = await command.run({
    cwd: "/app",
    io,
    values,
    positionals: [],
    rest: [],
    cli: async () => 0,
  });
  return { code, output: output() };
}

const check = checkCommand("check", "Check");
const codeFix = checkCommand("code:fix", "Fix", { only: ["format", "lint"], fix: true });
const verify = checkCommand("verify", "Verify", { withTests: true });

describe("check --list", () => {
  it("lists CHECK_PHASES as JSON steps; verify is check --with-tests, from the same constant", async () => {
    const all = await list(verify, { list: true, format: "json" });
    expect(all.code).toBe(0);
    const steps = JSON.parse(all.output) as { name: string; tool: string; run: string }[];
    // Every phase but the gate-only ones (`design`, GATE_ONLY_PHASES): only `--only` or `stackra gates` runs them.
    expect(steps.map((step) => step.name)).toEqual(
      CHECK_PHASES.map((phase) => phase.name).filter((name) => !GATE_ONLY_PHASES.includes(name)),
    );
    expect(steps[0]).toEqual({
      name: CHECK_PHASES[0]?.name,
      tool: CHECK_PHASES[0]?.tool,
      adr: CHECK_PHASES[0]?.adr,
      run: `stackra check --only ${CHECK_PHASES[0]?.name}`,
    });
    const withTests = await list(check, { list: true, format: "json", "with-tests": true });
    expect(withTests.output).toBe(all.output);
    const plain = JSON.parse((await list(check, { list: true, format: "json" })).output) as {
      name: string;
    }[];
    // A plain check leaves out every opt-in phase (`test` and `coverage`, OPT_IN_PHASES), which run with --with-tests,
    // and every gate-only phase (`design`, GATE_ONLY_PHASES), which runs only when `--only` or `stackra gates` names it.
    expect(plain.map((step) => step.name)).toEqual(
      CHECK_PHASES.map((phase) => phase.name).filter(
        (name) => !OPT_IN_PHASES.includes(name) && !GATE_ONLY_PHASES.includes(name),
      ),
    );
    expect(runCheck).not.toHaveBeenCalled();
  });

  it("selects with --only and --skip, and prints one text row per step", async () => {
    const { code, output } = await list(check, { list: true, only: "format,lint", skip: "lint" });
    expect(code).toBe(0);
    expect(output.trim().split("\n")).toHaveLength(1);
    expect(output).toContain("format");
    expect(output).toContain("stackra check --only format");
    expect(runCheck).not.toHaveBeenCalled();
  });

  it("keeps --fix, --affected and --base on each row, so a row run as written checks what the command would", async () => {
    const fix = JSON.parse((await list(codeFix, { list: true, json: true })).output) as {
      run: string;
    }[];
    expect(fix.map((step) => step.run)).toEqual([
      "stackra check --only format --fix",
      "stackra check --only lint --fix",
    ]);
    const scoped = await list(check, {
      list: true,
      only: "lint",
      affected: true,
      base: "origin/main",
    });
    expect(scoped.output).toContain("stackra check --only lint --affected --base origin/main");
    const allowed = await list(check, { list: true, only: "format,lint", "allow-skip": "lint" });
    expect(allowed.output).toContain("stackra check --only format\n");
    expect(allowed.output).toContain("stackra check --only lint --allow-skip lint\n");
    const spaced = await list(check, { list: true, only: "lint", base: "my ref" });
    expect(spaced.output).toContain('stackra check --only lint --base "my ref"');
    expect(runCheck).not.toHaveBeenCalled();
  });

  it("takes --json as --format json, prints text rows for --format github, and refuses a clash", async () => {
    const json = await list(check, { list: true, json: true, only: "format" });
    const formatJson = await list(check, { list: true, format: "json", only: "format" });
    expect(json.output).toBe(formatJson.output);
    const github = await list(check, { list: true, format: "github", only: "format" });
    expect(github.output).toBe((await list(check, { list: true, only: "format" })).output);
    await expect(list(check, { list: true, json: true, format: "text" })).rejects.toThrow(
      "--json and --format text disagree",
    );
    expect(runCheck).not.toHaveBeenCalled();
  });
});
