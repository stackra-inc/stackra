/**
 * Stackra file contract:
 * Purpose: `AssistantDecisionsProps`, the props of `AssistantDecisions` in `assistant-decisions.tsx`.
 * Boundary: types only.
 * Runtime: browser
 * Governing contract: ADR 0305 (rules 10 and 12: one declaration per file); ADR 0538 (decision 23).
 */

/** Props of `AssistantDecisions`. */
export interface AssistantDecisionsProps {
  /** Classes added to the root. */
  readonly className?: string | undefined;
}
