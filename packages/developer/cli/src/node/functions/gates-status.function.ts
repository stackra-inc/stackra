/**
 * Stackra file contract:
 * Purpose: `gatesStatus(rows)`, the verdict of a gate run from its phase rows: `red` when a phase failed, else `gap`
 *          when a phase could not run (its tool is not installed, CI let it skip with `--allow-skip`, or it was not
 *          run), else `green`. A phase skipped because it does not apply (the core repository, no app code, no
 *          boards) is not a gap: there was nothing for it to check.
 * Boundary: pure; reads the `status` text `runCheck` writes for each row.
 * Runtime: node
 * Governing contract: ADR 0282 (decision 3); STA-3633 (a run ends green, with a finding, or with a gap).
 */
import type { GatesPhaseRow } from "#node/types/gates-phase-row.type";
import type { GatesStatus } from "#node/types/gates-status.type";

/** A row whose phase checked nothing it should have. */
const GAP = /^(?:not run|skipped \(not installed\)|skipped by --allow-skip)/;

/**
 * The verdict of `rows`.
 *
 * @param rows - the phase rows of one gate run.
 * @example
 * gatesStatus([{ phase: "gen", status: "passed", findings: 0, fixable: 0, durationMs: 812 }]); // "green"
 */
export function gatesStatus(rows: readonly GatesPhaseRow[]): GatesStatus {
  if (rows.some((row) => row.status === "failed")) return "red";
  if (rows.some((row) => GAP.test(row.status))) return "gap";
  return "green";
}
