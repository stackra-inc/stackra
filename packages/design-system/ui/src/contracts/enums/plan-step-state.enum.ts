/**
 * Stackra file contract:
 * Purpose: `PlanStepState`, where one step of a plan shown by `PlanView` stands: to do, in progress, done, failed or
 *          skipped.
 * Boundary: a frozen tuple and its union (no `enum`, house rule); snake_case codes (ADR 0231). `todo`, `doing`, `done`
 *           and `failed` match the answer catalogue's `answer.steps` states, so a renderer passes them through.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 21 and 44); ADR 0490 (decision 13).
 */

/** The states of a plan step. */
export const PlanStepState = Object.freeze(["todo", "doing", "done", "failed", "skipped"] as const);

/** One state of a plan step. */
export type PlanStepState = (typeof PlanStepState)[number];
