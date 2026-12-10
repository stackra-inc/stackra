/**
 * Stackra file contract:
 * Purpose: `runwayUpSummary(report)`, the per-stage summary `runway up` (STA-3856) prints at the end of a run: one
 *          aligned line per stage with a mark, its name, its gap, its status and its sentence, then where the run
 *          stopped and what to do next.
 * Boundary: pure; names only, as the report holds.
 * Runtime: isomorphic
 * Governing contract: STA-3856.
 */
import type { RunwayUpReport } from "#core/types/runway-up-report.type";
import type { RunwayUpStatus } from "#core/types/runway-up-status.type";

/** A mark per status, readable without colour. */
const MARKS: Readonly<Record<RunwayUpStatus, string>> = {
  done: "✓",
  skipped: "–",
  kept: "✓",
  planned: "·",
  waiting: "…",
  unavailable: "○",
  failed: "✗",
  pending: " ",
};

/**
 * The summary lines of `report`.
 *
 * @example
 * runwayUpSummary(report)[0]; // "runway up os staging: stopped at dns (exit 3)"
 */
export function runwayUpSummary(report: RunwayUpReport): string[] {
  const width = Math.max(...report.rows.map((row) => row.stage.length));
  const head =
    report.mode === "plan"
      ? `runway up ${report.product} ${report.environment}: plan (names only, nothing changed)`
      : report.stoppedAt === undefined
        ? `runway up ${report.product} ${report.environment}: done`
        : `runway up ${report.product} ${report.environment}: stopped at ${report.stoppedAt} (exit ${report.exitCode})`;
  const lines = [head];
  for (const row of report.rows) {
    const gap = row.gap === undefined ? "    " : row.gap.padEnd(4);
    const detail = row.detail === "" ? "" : `  ${row.detail}`;
    lines.push(
      `  ${MARKS[row.status]} ${row.stage.padEnd(width)} ${gap} ${row.status.padEnd(11)}${detail}`.trimEnd(),
    );
  }
  if (report.next !== undefined) lines.push(`next: ${report.next}`);
  return lines;
}
