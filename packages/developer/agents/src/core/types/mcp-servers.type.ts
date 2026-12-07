/**
 * Stackra file contract:
 * Purpose: `McpServers`, a project's `.mcp.yaml` as `readMcpServers` returns it once checked: the whole document (which
 *          `.mcp.json` copies) and its `mcpServers` map (which `.codex/config.toml`, `.cursor/mcp.json` and
 *          `opencode.json` are rendered from).
 * Boundary: type only.
 * Runtime: isomorphic
 * Governing contract: ADR 0282 (decisions 9 and 10); STA-3624.
 */

/** `.mcp.yaml` parsed and checked. */
export type McpServers = {
  /** The whole parsed document, as `.mcp.json` copies it. */
  readonly config: unknown;

  /** The servers by name; each has a string `command` or `url`. */
  readonly servers: Record<string, Record<string, unknown>>;
};
