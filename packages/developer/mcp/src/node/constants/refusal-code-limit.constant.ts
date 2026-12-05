/**
 * Stackra file contract:
 * Purpose: `REFUSAL_CODE_LIMIT`, the longest refusal code the local MCP accepts (64 characters): the `refusal_explain`
 *          tool's input schema caps `code` at it and `refusalCodeOf` refuses anything longer, so no client can push a
 *          large string through and nothing long is ever echoed.
 * Boundary: a constant; a real code is a few snake_case words.
 * Runtime: node
 * Governing contract: ADR 0282 (decision 5); STA-3294 question 8.
 */

/** The longest refusal code the local MCP accepts. */
export const REFUSAL_CODE_LIMIT = 64;
