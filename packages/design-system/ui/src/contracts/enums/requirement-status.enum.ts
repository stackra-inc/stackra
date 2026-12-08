/**
 * Stackra file contract:
 * Purpose: the states a store requirement moves through: `not_started`, `in_progress` (the member is working on it),
 *          `waiting_on_store` (the member has done their part and the store, Apple or Google, is reviewing) and `done`.
 * Boundary: the values only; the RequirementStatusChip draws each as an icon and a word, never as colour alone. Which
 *           state a requirement is in is decided by the server, not by the component.
 * Runtime: isomorphic
 * Governing contract: ADR 0302 (decision 3); ADR 0545; STA-3735; WCAG 2.2 SC 1.4.1.
 */

/** The requirement states, in the order a requirement moves through them. */
// shortcut: a frozen tuple until @stackra/contracts ships Enum.of (ADR 0128); the states carry no labels here.
export const RequirementStatus = Object.freeze([
  "not_started",
  "in_progress",
  "waiting_on_store",
  "done",
] as const);

/** One requirement state. */
export type RequirementStatus = (typeof RequirementStatus)[number];
