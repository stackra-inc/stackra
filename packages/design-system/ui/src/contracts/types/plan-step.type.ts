/**
 * Stackra file contract:
 * Purpose: `PlanStep`, one step of the plan `PlanView` draws: its key, what it does, where it stands and an optional
 *          detail line.
 * Boundary: a type only, plain data (JSON-first, STA-3297), so an assistant or a generator fills a plan from data.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decision 44); ADR 0305 (rules 10 and 12: one declaration per file).
 */
import type { PlanStepState } from "#contracts/enums/plan-step-state.enum";

/** One step of a plan. */
export interface PlanStep {
  /** Unique within the plan. */
  readonly id: string;
  /** What the step does, for example "Find the late orders". */
  readonly title: string;
  /** Where the step stands. */
  readonly state: PlanStepState;
  /** A muted line under the step, for example what it found. */
  readonly detail?: string | undefined;
}
