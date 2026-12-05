/**
 * Stackra file contract:
 * Purpose: `PAGE_CONTEXT_MARKER`, the first characters of the line the assistant server puts before a prompt to tell
 *          the model which page the person is on, so `historyOf` can take the line off again when it rebuilds turns.
 * Boundary: data only.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decision 17); ADR 0490 (decision 5).
 */

/** How the page-context line starts. */
export const PAGE_CONTEXT_MARKER = "[page ";
