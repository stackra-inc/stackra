/**
 * Stackra file contract:
 * Purpose: `BlocksStepOptions`, what `blocksStep` checks a run's answer document with: the run, the bound
 *          `AnswerValidator` (none: every document is refused), the allowed block keys, the most top-level blocks, the
 *          thread's record handles and the clock of the run event it raises on a refusal.
 * Boundary: a type only; every limit is the effective configuration's (`public.blocks`, `server.blocks.limits`).
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 22 and 28, amendment of 2026-12-05).
 */
import type { AnswerValidator } from "#contracts/ports/answer-validator.port";
import type { RecordHandles } from "#server/types/record-handles.type";

/** How a run's answer document is checked. */
export interface BlocksStepOptions {
  /** The run the document belongs to. */
  readonly runId: string;

  /** The bound validator; `undefined` refuses every document (fail closed). */
  readonly validator: AnswerValidator | undefined;

  /** The block keys the configuration allows. */
  readonly allowed: readonly string[];

  /** The most top-level blocks one answer may carry (`blocks.limits.perAnswer`). */
  readonly perAnswer: number;

  /** The thread's record handles. */
  readonly handles: RecordHandles;

  /** The current time, for the run event of a refusal. */
  readonly now: () => Date;
}
