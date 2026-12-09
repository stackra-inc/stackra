/**
 * Stackra file contract:
 * Purpose: `AssistantSuggestionsPart`, the data of a `data-assistant-suggestions` part: follow-up prompts the person
 *          may send.
 * Boundary: a type only; the data of one AI SDK data part, drawn by the host's renderer, never markup from the
 *           model.
 * Runtime: isomorphic
 * Governing contract: ADR 0507 (Ask AI: AI slots in the design system); ADR 0504 (module UI kits).
 */
/** Follow-up suggestions in a chat turn. */
export interface AssistantSuggestionsPart {
  /** The prompts, in order. */
  readonly items: readonly string[];
}
