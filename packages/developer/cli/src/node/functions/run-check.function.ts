/**
 * Stackra file contract:
 * Purpose: `runCheck(context, defaults)`, the run behind `stackra check` and its aliases: the selected phases in order
 *          at the workspace root, each over the affected files when `--affected`, stopping after the first phase that
 *          fails unless `--keep-going`; a finding that repeats an earlier phase's on the same file
 *          (`SAME_MEANING_RULES`) is reported once; then the findings (text lines grouped by phase, a JSON array, or
 *          GitHub annotations) and, except for JSON, the summary table. Resolves 1 when any phase failed, 0 otherwise.
 *          In CI (`isCi`: `CI` or the variable of any common CI service, or `STACKRA_CI`) the gate fails closed: a
 *          phase whose tool is not installed (`notInstalled` on its outcome, never its wording) has checked nothing,
 *          so it is a failed phase with one `not-run` finding that names the tool, unless `--allow-skip` names the
 *          phase; then its row says "skipped by --allow-skip", it carries one `allowed-skip` warning finding (so
 *          `--format json` and GitHub annotations report it too), and a line after the table lists those phases. On
 *          a developer machine a missing tool stays a skip, shown in the table. A phase with nothing to check (no
 *          specs, no component files) is a skip everywhere.
 *          Reports `{ phases, findings }` (`context.report`, the `--json` data of the command classes): each phase's
 *          status, findings and fixable counts and `durationMs`, and every finding.
 * Boundary: writes findings and the table to `io.out` and phase notices to `io.err`; a phase that throws becomes one
 *           `crash` finding, never an uncaught error. Reads the CI variables from the environment.
 * Runtime: node
 * Governing contract: ADR 0282 (decision 3: the CLI runs every check); the quality-gate coverage audit of 2026-10-27
 *                     (proposed `stackra check`: order, flags, output); the CI/CD inventory of 2026-12-04 (section 5,
 *                     item 1: fail closed in CI); front-door review of 2026-12-04 (L1, L2, L3); ADR 0506
 *                     (`--json` data); STA-2883 FR-005.
 */
import type { Finding } from "@stackra/repo-checks/node";

import { CHECK_PHASES } from "#node/constants/check-phases.constant";
import { changedFiles } from "#node/functions/changed-files.function";
import { dropSameMeaning } from "#node/functions/drop-same-meaning.function";
import { formatFinding } from "#node/functions/format-finding.function";
import { isAffected } from "#node/functions/is-affected.function";
import { isCi } from "#node/functions/is-ci.function";
import { parseCheckOptions } from "#node/functions/parse-check-options.function";
import { summaryTable } from "#node/functions/summary-table.function";
import { toolFinding } from "#node/functions/tool-finding.function";
import { workspaceRoot } from "#node/functions/workspace-root.function";
import type { CheckRun } from "#node/types/check-run.type";
import type { CliContext } from "#node/types/cli-context.type";
import type { PhaseOutcome } from "#node/types/phase-outcome.type";

/**
 * Runs the checks `context` asks for and resolves with the exit code.
 *
 * @param context - the command's context (cwd, io, parsed flags).
 * @param defaults - what an alias presets (`only`, `fix`, `withTests`).
 * @throws CliUsageError when a flag value is unknown.
 * @example
 * await runCheck(context, { only: ["format", "lint"], fix: true }); // `stackra code:fix`
 */
export async function runCheck(
  context: CliContext,
  defaults: Parameters<typeof parseCheckOptions>[1],
): Promise<number> {
  const options = parseCheckOptions(context.values, defaults);
  const root = workspaceRoot(context.cwd);
  const files = options.affected ? changedFiles(root, options.base ?? "origin/main") : undefined;
  const run: CheckRun = {
    root,
    fix: options.fix,
    files,
    base: options.base,
    ci: isCi(),
    io: context.io,
  };
  const rows: { phase: string; status: string; findings: number; fixable: number; ms: number }[] =
    [];
  let all: readonly Finding[] = [];
  let failed = false;
  // The phases CI skipped only because `--allow-skip` named them, for the line after the table.
  const allowed: string[] = [];
  for (const phase of CHECK_PHASES.filter(({ name }) => options.phases.includes(name))) {
    if (failed && !options.keepGoing) {
      rows.push({ phase: phase.name, status: "not run", findings: 0, fixable: 0, ms: 0 });
      continue;
    }
    const started = performance.now();
    let outcome: PhaseOutcome;
    try {
      outcome = await phase.run(run);
    } catch (error) {
      outcome = {
        findings: [
          toolFinding(phase, {
            rule: "crash",
            message: error instanceof Error ? error.message : String(error),
          }),
        ],
      };
    }
    // Fail closed in CI: a missing tool means the phase checked nothing, which a gate must not report as a pass.
    let allowedSkip = false;
    if (run.ci && outcome.notInstalled === true) {
      if (options.allowSkip.includes(phase.name)) {
        allowedSkip = true;
        allowed.push(phase.name);
        // A warning never fails the run; it puts the skip in the JSON array and the annotations, not only the table.
        outcome = {
          ...outcome,
          findings: [
            toolFinding(phase, {
              rule: "allowed-skip",
              severity: "warning",
              message: `${phase.tool} is not installed, so the ${phase.name} phase did not run; --allow-skip ${phase.name} let CI pass without it`,
            }),
          ],
        };
      } else
        outcome = {
          findings: [
            toolFinding(phase, {
              rule: "not-run",
              message: `${phase.tool} is not installed, so the ${phase.name} phase cannot run; CI runs every phase: install the app's tools (pnpm install; mise install for the ones mise.toml pins) or pass --allow-skip ${phase.name}`,
            }),
          ],
        };
    }
    const deduped = dropSameMeaning(
      all,
      files === undefined
        ? outcome.findings
        : outcome.findings.filter((f) => isAffected(f.path, files)),
    );
    const findings = deduped.incoming;
    const status =
      outcome.skipped !== undefined
        ? allowedSkip
          ? `skipped by --allow-skip (${outcome.skipped})`
          : `skipped (${outcome.skipped})`
        : findings.some((f) => f.severity === "error")
          ? "failed"
          : "passed";
    failed ||= status === "failed";
    all = [...deduped.earlier, ...findings];
    rows.push({
      phase: phase.name,
      status,
      findings: findings.length,
      fixable: findings.filter((f) => f.fixable).length,
      ms: performance.now() - started,
    });
  }

  context.report?.({
    phases: rows.map(({ phase, status, findings, fixable, ms }) => ({
      phase,
      status,
      findings,
      fixable,
      durationMs: Math.round(ms),
    })),
    findings: all,
  });
  const { io } = context;
  if (options.format === "json") {
    io.out(`${JSON.stringify(all, null, 2)}\n`);
    return failed ? 1 : 0;
  }
  if (options.format === "github") {
    for (const finding of all) io.out(`${formatFinding(finding, "github")}\n`);
  } else {
    for (const { phase } of rows) {
      const own = all.filter((finding) => finding.phase === phase);
      if (own.length === 0) continue;
      io.out(`\n${phase}\n`);
      for (const finding of own) io.out(`${formatFinding(finding, "text")}\n`);
    }
  }
  io.out(`\n${summaryTable(rows)}`);
  if (allowed.length > 0) io.out(`\nskipped by --allow-skip: ${allowed.join(", ")}\n`);
  return failed ? 1 : 0;
}
