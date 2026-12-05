/**
 * Stackra file contract:
 * Purpose: `AssistantComposerProps`, the props of `AssistantComposer` in `assistant-composer.tsx`.
 * Boundary: types only; the component and the `./assistant` entry import it from here.
 * Runtime: browser
 * Governing contract: ADR 0305 (rules 10 and 12: one declaration per file); ADR 0538 (decision 32).
 */

/** Props of `AssistantComposer`. */
export interface AssistantComposerProps {
  /** The longest message the composer sends; the send rule's 2000 (ask mode) when absent. */
  readonly maxLength?: number | undefined;
  /** Classes added to the root. */
  readonly className?: string | undefined;
}
