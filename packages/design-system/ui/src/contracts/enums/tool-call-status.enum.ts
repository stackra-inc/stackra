/**
 * Stackra file contract:
 * Purpose: `ToolCallStatus`, where a tool call shown by `ToolCallCard` stands: running, done, failed, or denied (the
 *          person refused it, so it never ran).
 * Boundary: a frozen tuple and its union (no `enum`, house rule); snake_case codes (ADR 0231).
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decision 44); ADR 0490 (decision 13); ADR 0021 (a write waits for a person).
 */

/** The states of a tool call, in the order a call moves through them. */
export const ToolCallStatus = Object.freeze(["running", "done", "failed", "denied"] as const);

/** One state of a tool call. */
export type ToolCallStatus = (typeof ToolCallStatus)[number];
