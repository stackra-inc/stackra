/**
 * Stackra file contract:
 * Purpose: `runGates(context)`, the run behind `stackra gates`: the `GATES_PHASES` of `stackra check`, always every
 *          one of them (a report must cover each gate), then the report at `.stackra/gates.json` (`GatesReport`: the
 *          verdict, the time, the CLI version, the commit and the tree's fingerprint, the phase rows and every finding).
 *          Exits 0 only when the verdict is `green`. With `--verify` it runs nothing: it reads the report and exits 0
 *          only when it exists, is `green`, covers every gate and was made on the tree as it is now; otherwise it
 *          names the reason (no report, red, a gap, a gate left out, or older than the last change) and exits 1.
 *          `--only`, `--skip` and `--affected` are refused (exit 2): a report covers every gate over the whole app. A
 *          runner calls `stackra gates` after its writes and `stackra gates --verify` before it reports done; publish
 *          calls `--verify` and refuses on 1.
 *          Reports the `GatesReport` (or, with `--verify`, the verdict) as the `--json` data.
 * Boundary: writes only the report file. The phases are `runCheck`'s, unchanged, so the gate and `stackra check` share
 *           one definition; its findings print as `stackra check` prints them. The fingerprint leaves the report file
 *           out, so writing it does not make it stale.
 * Runtime: node
 * Governing contract: ADR 0282 (decision 3); ADR 0506 (`--json` data); STA-3633 (the gate report; a run cannot report
 *                     done while it is red or older than the last change; publish refuses without a green report).
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";

import type { Finding } from "@stackra/repo-checks/node";

import { CHECK_PHASES } from "#node/constants/check-phases.constant";
import { GATES_PHASES } from "#node/constants/gates-phases.constant";
import { GATES_REPORT_PATH } from "#node/constants/gates-report-path.constant";
import { CliUsageError } from "#node/errors/cli-usage.error";
import { cliVersion } from "#node/functions/cli-version.function";
import { gatesStatus } from "#node/functions/gates-status.function";
import { runCheck } from "#node/functions/run-check.function";
import { treeFingerprint } from "#node/functions/tree-fingerprint.function";
import { workspaceRoot } from "#node/functions/workspace-root.function";
import type { CliContext } from "#node/types/cli-context.type";
import type { GatesPhaseRow } from "#node/types/gates-phase-row.type";
import type { GatesReport } from "#node/types/gates-report.type";

/** What `runCheck` reports: its phase rows and its findings. */
type CheckData = {
  readonly phases: readonly GatesPhaseRow[];
  readonly findings: readonly Finding[];
};

/**
 * The `stackra check` flags that narrow a run to fewer phases or files. A gate report must cover every gate over the
 * whole app, so `stackra gates` refuses them: `--skip design` or `--affected` would otherwise write a green report that
 * `--verify` accepts while a gate never ran.
 */
const NARROWING_FLAGS = ["only", "skip", "affected"] as const;

/** The gate phases this CLI runs, in order: `GATES_PHASES` as `CHECK_PHASES` has them. */
const gatePhases = (): string[] =>
  CHECK_PHASES.map((phase) => phase.name).filter((name) => GATES_PHASES.includes(name));

/** Whether the run prints JSON on standard output, so no text line may follow it there. */
const printsJson = (values: CliContext["values"]): boolean =>
  values["json"] === true || values["format"] === "json";

/**
 * `stackra gates --verify`: whether the report at `root` is green and made on the tree as it is now.
 *
 * @returns 0 when it is, 1 otherwise, with the reason on standard error.
 */
function verifyGates(root: string, context: CliContext): number {
  const path = join(root, GATES_REPORT_PATH);
  const refuse = (reason: string, status: string): number => {
    context.io.err(`gates: ${reason}\n`);
    context.report?.({ status, fresh: false, reason });
    return 1;
  };
  if (!existsSync(path))
    return refuse(`no gate report at ${GATES_REPORT_PATH}; run \`stackra gates\``, "missing");
  let report: Partial<GatesReport>;
  try {
    report = JSON.parse(readFileSync(path, "utf8")) as Partial<GatesReport>;
  } catch {
    return refuse(`${GATES_REPORT_PATH} is not a gate report; run \`stackra gates\``, "missing");
  }
  if (report.schema !== 1 || report.status === undefined)
    return refuse(`${GATES_REPORT_PATH} is not a gate report; run \`stackra gates\``, "missing");
  // A report that leaves a gate out (made by an older CLI, or written by hand) is a gap, never a pass.
  const covered = new Set((report.phases ?? []).map((row) => row.phase));
  const missing = gatePhases().filter((name) => !covered.has(name));
  if (report.status === "green" && missing.length > 0)
    return refuse(
      `the gate report does not cover ${missing.join(", ")} (${GATES_REPORT_PATH}); run \`stackra gates\``,
      "gap",
    );
  if (report.status !== "green")
    return refuse(
      `the gates are ${report.status} (${GATES_REPORT_PATH}); fix the findings or the gap and run \`stackra gates\``,
      report.status,
    );
  const now = treeFingerprint(root, [GATES_REPORT_PATH]);
  if (now === undefined || report.fingerprint === null || report.fingerprint !== now.fingerprint)
    return refuse(
      `the gate report is older than the last change (${GATES_REPORT_PATH}, ${report.at ?? "no time"}); run \`stackra gates\``,
      "stale",
    );
  context.report?.({ status: "green", fresh: true, at: report.at });
  if (!printsJson(context.values))
    context.io.out(`gates: green, made on this tree at ${report.at}\n`);
  return 0;
}

/**
 * Runs the gates, or with `--verify` checks the last report, and resolves with the exit code.
 *
 * @param context - the command's context; `values.verify` selects the check of the last report.
 * @throws CliUsageError when a check flag is unknown (`runCheck`), or when `--only`, `--skip` or `--affected` would
 *         narrow the gates.
 * @example
 * await runGates(context); // writes .stackra/gates.json, 0 when green
 */
export async function runGates(context: CliContext): Promise<number> {
  for (const flag of NARROWING_FLAGS) {
    const value = context.values[flag];
    if (value !== undefined && value !== false)
      throw new CliUsageError(
        `stackra gates takes no --${flag}: a gate report covers every gate over the whole app; ` +
          `run \`stackra check --${flag} …\` for a narrower run`,
      );
  }
  const root = workspaceRoot(context.cwd);
  if (context.values["verify"] === true) return verifyGates(root, context);
  let data: CheckData = { phases: [], findings: [] };
  await runCheck(
    {
      ...context,
      // Every gate runs even after one fails: the report must say where each one stands.
      values: { ...context.values, "keep-going": true },
      report: (reported) => {
        data = reported as CheckData;
      },
    },
    { only: GATES_PHASES },
  );
  const tree = treeFingerprint(root, [GATES_REPORT_PATH]);
  const report: GatesReport = {
    schema: 1,
    status: gatesStatus(data.phases),
    at: new Date().toISOString(),
    cli: cliVersion(),
    head: tree?.head ?? null,
    fingerprint: tree?.fingerprint ?? null,
    phases: data.phases,
    findings: data.findings,
  };
  const path = join(root, GATES_REPORT_PATH);
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, `${JSON.stringify(report, null, 2)}\n`);
  context.report?.(report);
  if (!printsJson(context.values))
    context.io.out(`\ngates: ${report.status}, report in ${GATES_REPORT_PATH}\n`);
  return report.status === "green" ? 0 : 1;
}
