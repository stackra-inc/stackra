/**
 * Stackra file contract:
 * Purpose: `SCRIPT_COMMANDS`, the commands a script, a git hook or an agent client runs rather than a person: the
 *          local MCP (`mcp`, `mcp:exec`, `mcp:sync`) and the agent files (`agents:sync`, `agents:check`). The root help
 *          page leaves them out; `stackra help --all` lists them.
 * Boundary: data only, by console name. They are not hidden: `stackra <command> --help`, `stackra --help --json` and
 *           tab completion still show them, and each runs by name.
 * Runtime: node
 * Governing contract: amendment 2026-12-04 item A45 (the front door); STA-2872 (what scripts and agent clients run
 *                     leaves the command list).
 */

/** The commands scripts and agent clients run. */
export const SCRIPT_COMMANDS: ReadonlySet<string> = new Set([
  "mcp",
  "mcp:exec",
  "mcp:sync",
  "agents:sync",
  "agents:check",
]);
