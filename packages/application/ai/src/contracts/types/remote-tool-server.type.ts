/**
 * Stackra file contract:
 * Purpose: `RemoteToolServer`, one outside MCP server as an agent run may use it: a stable key, its streamable-HTTP
 *          endpoint URL, and the tools the scope's grant allows on it.
 * Boundary: a type only, and data, never code: the service builds it from the scope's MCP server Connection
 *           (`McpServerConnector` of `@stackra/integrations/contracts`, `ConnectorKind.McpServer`), so which servers a
 *           scope may reach and which of their tools it may use are rows a tenant admin edits in the console. It holds
 *           no credential: a driver asks its credentials resolver for the headers at call time, outside any sandbox and
 *           outside the model's context.
 * Runtime: isomorphic
 * Governing contract: ADR 0492; ADR 0100 (decision 4: an agent never has access its human lacks); wave-3 plan Q14;
 *                     STA-3540.
 */

/** An outside MCP server, with the grant of one scope. */
export interface RemoteToolServer {
  /** The stable key of the server row (the Connection's public id), copied into every `RemoteTool` it lists. */
  readonly key: string;

  /** The streamable-HTTP endpoint (`https://mcp.example.com/mcp`); it passes the egress bound before any call. */
  readonly url: string;

  /**
   * The tools the grant allows: exact tool names, or a `prefix*` pattern (`issues_*`), or `*` for every tool. Empty
   * allows nothing: a tool no entry names is never listed and never called, and a call to it is refused unsent.
   */
  readonly allowTools: readonly string[];
}
