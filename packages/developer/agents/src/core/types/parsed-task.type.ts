/**
 * Stackra file contract:
 * Purpose: `ParsedTask`, one `- [ ] T###` line of a tasks.md (or a small spec's `## Tasks`) with the fields the gate and
 *          the trace read.
 * Boundary: type only; `parseTasks` builds it.
 * Runtime: isomorphic
 * Governing contract: ADR 0120; ADR 0502; STA-1945 (FR-23, FR-25); STA-2941 (ported from Figentra Flow 0.11.0).
 */

/** A task line. */
export type ParsedTask = {
  /** The 1-based line in its document. */
  readonly line: number;

  /** The task id (`T001`). */
  readonly id: string;

  /** `[ ]` not started, `[~]` queued, `[-]` in progress, `[x]` done (FR-23). */
  readonly marker: " " | "~" | "-" | "x";

  /** True when the box is ticked (`[x]`). */
  readonly done: boolean;

  /** True for `T012*`: it may stay open at Done (FR-25). */
  readonly optional: boolean;

  /** The command of a `T012 Checkpoint: <command>` task, or undefined (FR-25). */
  readonly checkpoint: string | undefined;

  /** True when the id is struck through (`~~T001~~`). */
  readonly struck: boolean;

  /** True for a `[P]` (parallel) task. */
  readonly parallel: boolean;

  /** The requirement, criterion, property and task ids after `covers:`. */
  readonly covers: readonly string[];

  /** The task type after `route:`, when given. */
  readonly route: string | undefined;

  /** The role after `role:`, when given. */
  readonly role: string | undefined;

  /** The task ids after `deps:`. */
  readonly deps: readonly string[];

  /** Every backtick-quoted path in the line (a checkpoint's backticks hold its command, so it has none). */
  readonly paths: readonly string[];

  /** The trailing issue key tag (`[STA-12]`), when given. */
  readonly key: string | undefined;

  /** The `##` heading the task sits under. */
  readonly phase: string;
};
