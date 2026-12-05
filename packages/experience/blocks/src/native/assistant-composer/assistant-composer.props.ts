/**
 * Stackra file contract:
 * Purpose: `AssistantComposerProps`, the props of the native `AssistantComposer` in `assistant-composer.tsx`.
 * Boundary: types only; the component and the `./native/assistant` entry import it from here.
 * Runtime: react-native
 * Governing contract: ADR 0305 (rules 10 and 12: one declaration per file); ADR 0538 (decision 15).
 */

/** Props of the native `AssistantComposer`. */
export interface AssistantComposerProps {
  /** The longest message; the send rule's default when absent. */
  readonly maxLength?: number | undefined;
}
