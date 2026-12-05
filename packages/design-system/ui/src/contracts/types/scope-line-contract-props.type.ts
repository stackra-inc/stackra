/**
 * Stackra file contract:
 * Purpose: the props every runtime's `ScopeLine` takes: what an answer checked, what it did not check, and what it
 *          changed, each a short list of words.
 * Boundary: types only, plain data (the `data-scope` part's lists, ADR 0538 decision 10): short words the server wrote
 *           from tool calls, never record bodies. An empty list is not shown; all three empty draws nothing.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 10 and 44); the approved kit plan, section 7.2 (C3).
 */

/** Props shared by the web and native `ScopeLine`. */
export interface ScopeLineContractProps {
  /** What the answer read. */
  readonly checked: readonly string[];
  /** What the answer did not read. */
  readonly notChecked: readonly string[];
  /** What the answer wrote. */
  readonly changed: readonly string[];
  /** The line's accessible name. Defaults to the catalogue's "What was checked". */
  readonly label?: string | undefined;
}
