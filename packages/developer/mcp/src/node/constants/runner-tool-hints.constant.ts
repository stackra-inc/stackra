/**
 * Stackra file contract:
 * Purpose: `RUNNER_TOOL_HINTS`, the MCP hints of a local tool that runs a check or a generator (`gen`, `check`,
 *          `verify`, `test`, `typecheck`, `lint`): it writes (generated files, caches, a docs build), destroys nothing
 *          someone wrote, and running it again with the same input changes nothing more.
 * Boundary: data only.
 * Runtime: node
 * Governing contract: ADR 0282 (decision 5); the MCP tool annotations; STA-2873.
 */

/** The hints of a runner tool. */
export const RUNNER_TOOL_HINTS = {
  /** It writes (generated files, caches, a docs build). */
  readOnly: false,
  /** It destroys nothing someone wrote. */
  destructive: false,
  /** A second run with the same input changes nothing more. */
  idempotent: true,
} as const;
