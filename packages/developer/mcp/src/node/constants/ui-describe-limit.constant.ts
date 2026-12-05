/**
 * Stackra file contract:
 * Purpose: `UI_DESCRIBE_LIMIT`, the most characters one `ui_describe` result carries (STA-3297, review M7): about
 *          8k tokens, well under the per-call output limit of the common MCP clients. A larger record is answered with
 *          an outline and a note on how to narrow the request.
 * Boundary: a constant only.
 * Runtime: node
 * Governing contract: STA-3297 (ask 4).
 */

/** The cap on one `ui_describe` result, in characters. */
export const UI_DESCRIBE_LIMIT = 30_000;
