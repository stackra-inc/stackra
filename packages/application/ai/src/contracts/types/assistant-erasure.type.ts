/**
 * Stackra file contract:
 * Purpose: `AssistantErasure`, what erasing a person's assistant data removed: how many threads (conversations with
 *          their messages and envelope logs) and how many runs.
 * Boundary: a type only; counts, never what was removed.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decision 28: `DataRightsHook`); ADR 0189 (decision 2: erasure reaches every copy).
 */

/** What an erasure removed. */
export interface AssistantErasure {
  /** Conversations removed, each with its messages and envelope log. */
  readonly threads: number;

  /** Runs removed, with their steps, tool calls and approvals. */
  readonly runs: number;
}
