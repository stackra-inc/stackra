/**
 * Stackra file contract:
 * Purpose: `AssistantThreadProps`, the props of `AssistantThread` in `assistant-thread.tsx`.
 * Boundary: types only; the component and the `./assistant` entry import it from here.
 * Runtime: browser
 * Governing contract: ADR 0305 (rules 10 and 12: one declaration per file); ADR 0538 (decision 32).
 */

/** Props of `AssistantThread`. */
export interface AssistantThreadProps {
  /** Classes added to the root. */
  readonly className?: string | undefined;
}
