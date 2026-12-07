/**
 * Stackra file contract:
 * Purpose: `readMcpServers(root)`, the project's `.mcp.yaml` read and checked once for every renderer that needs it:
 *          `stackra agents sync` (`.mcp.json`, `.codex/config.toml`) and `stackra agents setup` (`.cursor/mcp.json`,
 *          `opencode.json`). Every server needs a string `command` or `url`; anything else makes the file broken.
 * Boundary: reads `<root>/.mcp.yaml` only. Returns undefined when the file is absent and a one-line reason when it is
 *           invalid, so a caller reports it as broken instead of skipping it.
 * Runtime: node
 * Governing contract: ADR 0282 (decisions 9 and 10); STA-2941 (moved out of sync-agents.function.ts for STA-3624).
 */
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { parse } from "yaml";

import type { McpServers } from "#core/types/mcp-servers.type";

/**
 * The project's MCP servers.
 *
 * @param root - the repository's root.
 * @returns the servers, undefined without a `.mcp.yaml`, or the reason it is invalid.
 * @example
 * readMcpServers("/app"); // { config: { mcpServers: { linear: … } }, servers: { linear: … } }
 */
export function readMcpServers(root: string): McpServers | string | undefined {
  const source = join(root, ".mcp.yaml");
  if (!existsSync(source)) return undefined;
  let config: { mcpServers?: unknown } | undefined;
  try {
    config = parse(readFileSync(source, "utf8")) as { mcpServers?: unknown } | undefined;
  } catch (error) {
    return `.mcp.yaml: ${(error as Error).message}`;
  }
  const servers = config?.mcpServers;
  if (!servers || typeof servers !== "object" || Array.isArray(servers))
    return ".mcp.yaml: mcpServers must be a map of servers";
  for (const [name, server] of Object.entries(servers as Record<string, unknown>)) {
    const s = server as Record<string, unknown> | null;
    if (!s || typeof s !== "object" || (typeof s.command !== "string" && typeof s.url !== "string"))
      return `.mcp.yaml: server '${name}' needs a string command or url`;
  }
  return { config, servers: servers as Record<string, Record<string, unknown>> };
}
