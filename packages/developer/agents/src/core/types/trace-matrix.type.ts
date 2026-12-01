/**
 * Stackra file contract:
 * Purpose: `TraceMatrix`, a spec's traceability: each live FR, P and AC with its tasks and whether a test covers it,
 *          each SC with its verification method, and each task's tick.
 * Boundary: type only; `traceSpec` builds it.
 * Runtime: isomorphic
 * Governing contract: ADR 0120; ADR 0502; STA-348; STA-2941 (ported from Figentra Flow 0.11.0).
 */

/** The trace matrix of one spec folder. */
export type TraceMatrix = {
  /** The spec's key (`sta-12`), or undefined for a folder without one. */
  readonly key: string | undefined;

  /** Each live FR: its tasks, a direct test, and the tested properties that validate it. */
  readonly frs: ReadonlyArray<{
    readonly id: string;
    readonly tasks: readonly string[];
    readonly tested: boolean;
    readonly via: readonly string[];
  }>;

  /** Each P of plan.md: its tasks and whether a test covers it. */
  readonly ps: ReadonlyArray<{
    readonly id: string;
    readonly tasks: readonly string[];
    readonly tested: boolean;
  }>;

  /** Each live SC and its `verified by:` method. */
  readonly scs: ReadonlyArray<{ readonly id: string; readonly method: string | undefined }>;

  /** Each live AC: its tasks and whether a test covers it. */
  readonly acs: ReadonlyArray<{
    readonly id: string;
    readonly tasks: readonly string[];
    readonly tested: boolean;
  }>;

  /** Each live task and its tick. */
  readonly tasks: ReadonlyArray<{ readonly id: string; readonly done: boolean }>;
};
