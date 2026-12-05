/**
 * Stackra file contract:
 * Purpose: `turboTaskPhase(name, task, tool, adr)`, a `stackra check` phase that runs one turbo task over the workspace
 *          (`turbo run <task> --continue`, only the affected members and their dependents with `--affected`) and
 *          reports one finding per failed task from turbo's `Failed:` summary line. The `test`, `test-int` and
 *          `build` phases are this one shape, so the turbo call and its reading live here once.
 * Boundary: builds the phase only; its `run` starts turbo through `runCaptured` (skipped when turbo is not installed,
 *           which fails closed in CI). A failed run whose output names no task becomes one `exit` finding.
 * Runtime: node
 * Governing contract: ADR 0282 (decision 3: the CLI runs every check); ADR 0182 (test tiers); the CI/CD ownership
 *                     design of 2026-12-04 (STA-3278: the int tier and the build join `stackra check`).
 */
import { NOT_INSTALLED_OUTCOME } from "#node/constants/not-installed-outcome.constant";
import { exitFinding } from "#node/functions/exit-finding.function";
import { runCaptured } from "#node/functions/run-captured.function";
import { toolFinding } from "#node/functions/tool-finding.function";
import type { CheckPhase } from "#node/types/check-phase.type";

/** turbo's summary line naming the failed tasks: `Failed:    @stackra/a#test, @stackra/b#test`. */
const FAILED = /^\s*Failed:\s+(.+)$/m;

/**
 * The phase that runs `task` through turbo.
 *
 * @param name - the phase name `--only`, `--skip` and `--allow-skip` take (`test`, `test-int`, `build`).
 * @param task - the turbo task it runs (`test`, `test:int`, `build`).
 * @param tool - the tool the summary table names (`vitest`, `turbo`).
 * @param adr - the ADR a finding falls under.
 * @example
 * const BUILD_PHASE = turboTaskPhase("build", "build", "turbo", "0282");
 */
export function turboTaskPhase(name: string, task: string, tool: string, adr: string): CheckPhase {
  const phase: CheckPhase = {
    name,
    tool,
    adr,
    async run({ root, files, base }) {
      // `--affected` narrows the run to the members changed since the base and the members that depend on them.
      const filter = files === undefined ? [] : [`--filter=...[${base ?? "origin/main"}]`];
      const output = await runCaptured("turbo", ["run", task, "--continue", ...filter], root);
      if (output === undefined) return NOT_INSTALLED_OUTCOME;
      if (output.code === 0) return { findings: [] };
      const tasks = (FAILED.exec(`${output.stdout}\n${output.stderr}`)?.[1] ?? "")
        .split(",")
        .map((entry) => entry.trim())
        .filter(Boolean);
      // A failure turbo did not summarise (a bad flag, a broken task graph) still fails the phase, with its last line.
      if (tasks.length === 0) return { findings: [exitFinding(phase, output)] };
      return {
        findings: tasks.map((failed) =>
          toolFinding(phase, {
            rule: "failed",
            message: `${failed} failed; run \`turbo run ${failed}\` for the output`,
          }),
        ),
      };
    },
  };
  return phase;
}
