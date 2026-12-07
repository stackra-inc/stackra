/**
 * Stackra file contract:
 * Purpose: `cursorMcpConfig(servers)`, the `.cursor/mcp.json` `stackra agents setup --target cursor` writes: Cursor
 *          reads project MCP servers from that file in the same `{ "mcpServers": { … } }` shape as `.mcp.json`, so it
 *          is the `.mcp.yaml` servers as they are, sorted by name.
 * Boundary: pure; deterministic. Values are copied as they are: an `$VAR` placeholder is never resolved, so no secret
 *           value reaches the file (ADR 0173).
 * Runtime: isomorphic
 * Governing contract: ADR 0282 (decisions 9 and 10); ADR 0173; STA-3624.
 */

/**
 * The file's text.
 *
 * @param servers - `.mcp.yaml`'s `mcpServers` map, checked by the caller.
 * @returns the JSON, two-space indented, with a final newline.
 * @example
 * cursorMcpConfig({ linear: { type: "http", url: "https://mcp.linear.app/mcp" } });
 * // '{\n  "mcpServers": {\n    "linear": { … }\n  }\n}\n'
 */
export function cursorMcpConfig(
  servers: Readonly<Record<string, Readonly<Record<string, unknown>>>>,
): string {
  const sorted = Object.fromEntries(
    Object.keys(servers)
      .toSorted()
      .map((name) => [name, servers[name]]),
  );
  return `${JSON.stringify({ mcpServers: sorted }, null, 2)}\n`;
}
