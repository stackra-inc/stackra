/**
 * Stackra file contract:
 * Purpose: `DESIGN_PHASE`, the `design` phase of `stackra check` (STA-3633): the board checker of the Stackra design
 *          kit (the `design_check` tool) over every `boards/` and `screens/` folder of the app, with zero findings as
 *          the bar: every finding it reports, warnings included, is an error here. One finding per checker finding, at
 *          its file and line, with the checker's rule.
 * Boundary: the checker is not part of the CLI. The phase starts the command `STACKRA_DESIGN_CHECK` names, else the
 *           workspace's `node_modules/.bin/stackra-design-check`, as `<command> --json <folder>…` at the root, and
 *           reads its JSON report (`DesignCheckReport`) from standard output. When neither can start, the phase is
 *           "not installed": skipped on a developer machine, a failed `not-run` phase in CI (a gate that cannot run
 *           is a gap, never a pass). It is skipped in the Stackra core repository (the showcase apps are checked by
 *           the design kit's own pipeline) and in an app with no design folder. Output that is not a report is one
 *           `exit` finding. It has no fix.
 * Runtime: node
 * Governing contract: ADR 0282 (decision 3); the CI/CD inventory of 2026-12-04 (section 5, item 1: fail closed in
 *                     CI); STA-3633 (design_check with zero findings on every board and screen).
 */
import { existsSync } from "node:fs";
import { join } from "node:path";

import { NOT_INSTALLED_OUTCOME } from "#node/constants/not-installed-outcome.constant";
import { checkoutKind } from "#node/functions/checkout-kind.function";
import { designFolders } from "#node/functions/design-folders.function";
import { exitFinding } from "#node/functions/exit-finding.function";
import { runCaptured } from "#node/functions/run-captured.function";
import { toolFinding } from "#node/functions/tool-finding.function";
import type { CheckPhase } from "#node/types/check-phase.type";
import type { DesignCheckReport } from "#node/types/design-check-report.type";

/** The checker's bin name in the workspace's `node_modules/.bin`. */
const DESIGN_CHECK_BIN = "stackra-design-check";

/** The checker command at `root`, or `undefined` when none is configured or installed. */
function checkerAt(root: string): string | undefined {
  // A design kit installed outside the workspace (a plugin cache, a CI image) is named by this variable.
  const named = process.env["STACKRA_DESIGN_CHECK"]?.trim();
  if (named !== undefined && named !== "") return named;
  const local = join(root, "node_modules", ".bin", DESIGN_CHECK_BIN);
  return existsSync(local) ? local : undefined;
}

/** Whether `value` has the shape of the checker's report. */
function isReport(value: unknown): value is DesignCheckReport {
  return (
    typeof value === "object" &&
    value !== null &&
    Array.isArray((value as { findings?: unknown }).findings)
  );
}

/** The `design` phase. */
export const DESIGN_PHASE: CheckPhase = {
  name: "design",
  tool: "design_check",
  adr: "0282",
  async run({ root, files }) {
    if (checkoutKind(root) === "core") return { findings: [], skipped: "the core repository" };
    const folders = designFolders(root);
    if (folders.length === 0) return { findings: [], skipped: "no boards or screens" };
    // `--affected`: only the folders that hold a changed file.
    const targets =
      files === undefined
        ? folders
        : folders.filter((folder) => files.some((file) => file.startsWith(`${folder}/`)));
    if (targets.length === 0) return { findings: [] };
    const checker = checkerAt(root);
    if (checker === undefined) return NOT_INSTALLED_OUTCOME;
    const output = await runCaptured(checker, ["--json", ...targets], root);
    if (output === undefined) return NOT_INSTALLED_OUTCOME;
    let report: unknown;
    try {
      report = JSON.parse(output.stdout);
    } catch {
      report = undefined;
    }
    if (!isReport(report)) return { findings: [exitFinding(DESIGN_PHASE, output)] };
    return {
      findings: report.findings.map((finding) =>
        toolFinding(DESIGN_PHASE, {
          rule: finding.rule,
          path: finding.file,
          line: finding.line > 0 ? finding.line : null,
          // Zero findings is the bar: a checker warning fails the gate too.
          message:
            finding.severity === "warning" ? `${finding.message} (a warning)` : finding.message,
        }),
      ),
    };
  },
};
