/**
 * Stackra file contract:
 * Purpose: `AssistantStarter`, one starter question of the current page in the reader's locale, ready for
 *          `PromptSuggestions`.
 * Boundary: a type only; `assistantIdentityOf` builds the list from the configuration's `identity.starters`.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decision 31); ADR 0305 (rules 10 and 12: one declaration per file).
 */

/** One starter question, ready for `PromptSuggestions`. */
export interface AssistantStarter {
  /** Unique within the set. */
  readonly id: string;
  /** The question in the reader's locale; also what is sent. */
  readonly prompt: string;
  /** The configured icon name, if any. */
  readonly icon?: string | undefined;
}
