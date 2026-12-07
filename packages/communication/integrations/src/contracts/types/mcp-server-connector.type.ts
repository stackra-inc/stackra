/**
 * Stackra file contract:
 * Purpose: `McpServerConnector`, what the Connection of an outside MCP server implements: the server's streamable-HTTP
 *          endpoint, the tools this connection grants, and the headers that authenticate a call.
 * Boundary: an interface a Connection implements when its Integration declares `ConnectorKind.McpServer` (usually
 *           under `IntegrationCategory.Ai`). `url` and `allowTools` are the connection's form fields, so which server a
 *           scope or user reaches and which of its tools an agent may use are data a tenant admin edits, never code.
 *           `credentials()` reads the connection's `@Secret` fields in the platform process at call time: the AI
 *           runtime's `RemoteToolCredentials` resolver calls it, so a secret never reaches an agent's sandbox, the
 *           model's context or a run record. The AI side is `RemoteToolSource` of `@stackra/ai`, which takes
 *           `{ key: connection.id, url, allowTools }` and enforces the grant; this package does not depend on it.
 * Runtime: isomorphic
 * Governing contract: ADR 0308 (rules 2 and 12); ADR 0355 (decision 1: a connector kind, not a role); ADR 0492;
 *                     wave-3 plan Q14; STA-3540; STA-3557.
 */

/**
 * An outside MCP server account.
 *
 * @example
 * export class LinearMcpConnection extends Connection<LinearMcpIntegration> implements McpServerConnector {
 *   url = "https://mcp.linear.app/mcp";
 *   allowTools: string[] = ["list_issues", "create_issue"];
 *
 *   @Secret("LINEAR_MCP_TOKEN")
 *   token!: string;
 *
 *   async credentials() {
 *     return { authorization: `Bearer ${this.token}` };
 *   }
 * }
 */
export interface McpServerConnector {
  /** The server's streamable-HTTP endpoint (`https://mcp.example.com/mcp`). */
  readonly url: string;

  /**
   * The tools this connection grants: exact tool names, `prefix*` patterns, or `*`. Empty grants nothing: an agent is
   * offered no tool of the server and its calls are refused unsent.
   */
  readonly allowTools: readonly string[];

  /** The headers that authenticate one call, by lowercase name (`authorization`); none for an open server. */
  credentials: () => Promise<Readonly<Record<string, string>>>;
}
