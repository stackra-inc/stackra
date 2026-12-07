/**
 * Stackra file contract:
 * Purpose: `AgentSetupSeedKind`, how `stackra agents setup` makes one seed file (a file a tool needs that `stackra
 *          agents sync` does not render):
 *          - `cursor-mcp`: Cursor's `.cursor/mcp.json`, the `.mcp.yaml` servers in the `mcpServers` shape `.mcp.json`
 *            uses (`cursorMcpConfig`);
 *          - `opencode-config`: OpenCode's `opencode.json`: its schema, `AGENTS.md` as the instructions and the
 *            `.mcp.yaml` servers in OpenCode's `mcp` shape (`opencodeConfig`);
 *          - `opencode-guard-plugin`: the kit's OpenCode plugin that runs `.agents/hooks/guard.mjs` on every shell and
 *            edit call (`assets/opencode/guard-plugin.mjs`).
 * Boundary: type only.
 * Runtime: isomorphic
 * Governing contract: ADR 0282 (decisions 9 and 10); ADR 0293 (the guard every assistant runs); STA-3624.
 */

/** How a seed file is made. */
export type AgentSetupSeedKind = "cursor-mcp" | "opencode-config" | "opencode-guard-plugin";
