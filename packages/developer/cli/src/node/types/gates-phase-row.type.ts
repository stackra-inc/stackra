/**
 * Stackra file contract:
 * Purpose: `GatesPhaseRow`, one phase of a `stackra gates` run as `stackra check` reports it: its name, status,
 *          finding counts and duration; a row of `GatesReport.phases`.
 * Boundary: type only; JSON on disk.
 * Runtime: node
 * Governing contract: ADR 0282 (decision 3); ADR 0506 (`--json` data); STA-3633.
 */

/** One phase of the gate. */
export type GatesPhaseRow = {
  /** The phase name (`gen`, `bypass`, …). */
  readonly phase: string;
  /** `passed`, `failed`, `not run`, or `skipped (<why>)`. */
  readonly status: string;
  /** How many findings it reported. */
  readonly findings: number;
  /** How many of them a fix run can repair. */
  readonly fixable: number;
  /** How long it took, in whole milliseconds. */
  readonly durationMs: number;
};
