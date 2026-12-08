/**
 * Stackra file contract:
 * Purpose: `RequirementActionState`, what `useRequirementAction` returns: the action pending now, the action that last
 *          failed, a runner that awaits one action and records how it went, and a reset.
 * Boundary: types only; internal to the shared React layer, which the web and native Requirements Center parts use.
 * Runtime: isomorphic
 * Governing contract: ADR 0305 (rules 10 and 12: one declaration per file); ADR 0004 §1; STA-3735.
 */
import type { RequirementActionKind } from "#contracts/enums/requirement-action-kind.enum";

/** The pending and failed action of a Requirements Center part, and how to run one. */
export interface RequirementActionState {
  /** The action running now, or null. */
  readonly pending: RequirementActionKind | null;
  /** The action whose promise last rejected, or null once another starts or `reset` runs. */
  readonly failed: RequirementActionKind | null;
  /**
   * Runs one action: marks it pending, awaits the task and marks it failed when the task rejects. It never rejects:
   * it resolves `ok` with the task's value, or not `ok` after a failure.
   */
  readonly run: <TValue>(
    kind: RequirementActionKind,
    task: () => Promise<TValue>,
  ) => Promise<{ readonly ok: boolean; readonly value: TValue | undefined }>;
  /** Clears the failure, for example when the drawer shows another requirement. */
  readonly reset: () => void;
}
