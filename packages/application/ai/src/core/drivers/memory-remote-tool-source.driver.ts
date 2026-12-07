/**
 * Stackra file contract:
 * Purpose: `MemoryRemoteToolSourceDriver`, the in-process `RemoteToolSource`: servers are lists of `MemoryRemoteTool`
 *          by server key, listed and called under the same allow-list as the HTTP driver.
 * Boundary: no network and no credentials. Built with no arguments (it holds no server) so the container can make it;
 *           `of(servers)` holds the given servers. A server key it does not hold is `unreachable`; a granted name the
 *           server does not hold answers `server_error` with code `-32602`, as an MCP server does. The allow-list is
 *           checked first (`remoteToolAllowed`), so a test proves the grant the way production enforces it. It applies
 *           no egress check: the servers are the test's own.
 * Runtime: isomorphic
 * Governing contract: wave-3 plan Q14; STA-3540; ADR 0100 (decision 4).
 */
import { Driver } from "@stackra/container";
import type { Json } from "@stackra/contracts";

import { RemoteToolRefusal } from "#contracts/enums/remote-tool-refusal.enum";
import { RemoteToolSource } from "#contracts/ports/remote-tool-source.port";
import type { RemoteToolCallResult } from "#contracts/types/remote-tool-call-result.type";
import type { RemoteToolListResult } from "#contracts/types/remote-tool-list-result.type";
import type { RemoteToolServer } from "#contracts/types/remote-tool-server.type";
import { remoteToolAllowed } from "#core/functions/remote-tool-allowed.function";
import type { MemoryRemoteTool } from "#core/types/memory-remote-tool.type";

/** The JSON-RPC "invalid params" code an MCP server answers for an unknown tool. */
const INVALID_PARAMS = -32_602;

/**
 * Serves remote tools from memory.
 *
 * @example
 * const remote = MemoryRemoteToolSourceDriver.of({
 *   conn_1: [{ name: "search", readOnly: true, run: ({ q }) => ({ content: [{ type: "text", text: `hits for ${q}` }], isError: false }) }],
 * });
 * await remote.call({ key: "conn_1", url: "https://mcp.example.com/mcp", allowTools: ["search"] }, "search", { q: "x" });
 */
export class MemoryRemoteToolSourceDriver extends Driver(RemoteToolSource) {
  /** The tools of each server, by server key. */
  private servers: ReadonlyMap<string, readonly MemoryRemoteTool[]> = new Map();

  /**
   * A source that serves `servers`.
   *
   * @param servers - the tools of each server, by `RemoteToolServer.key`.
   * @returns the driver.
   */
  static of(
    servers: Readonly<Record<string, readonly MemoryRemoteTool[]>>,
  ): MemoryRemoteToolSourceDriver {
    const driver = new MemoryRemoteToolSourceDriver();
    driver.servers = new Map(Object.entries(servers));
    return driver;
  }

  /** The granted tools of the server held under `server.key`, or `unreachable` when none is held. */
  async tools(server: RemoteToolServer): Promise<RemoteToolListResult> {
    const held = this.servers.get(server.key);
    if (held === undefined) return { ok: false, refusal: RemoteToolRefusal.Unreachable };
    const tools = held
      .filter((tool) => remoteToolAllowed(server, tool.name))
      .map((tool) =>
        Object.freeze({
          server: server.key,
          name: tool.name,
          ...(tool.title === undefined ? {} : { title: tool.title }),
          ...(tool.description === undefined ? {} : { description: tool.description }),
          inputSchema: tool.inputSchema ?? { type: "object" },
          readOnly: tool.readOnly ?? false,
        }),
      );
    return { ok: true, tools: Object.freeze(tools) };
  }

  /** Calls the held tool `name` when the grant allows it; the refusal otherwise. */
  async call(
    server: RemoteToolServer,
    name: string,
    input: { readonly [key: string]: Json },
  ): Promise<RemoteToolCallResult> {
    if (!remoteToolAllowed(server, name))
      return { ok: false, refusal: RemoteToolRefusal.NotAllowed };
    const held = this.servers.get(server.key);
    if (held === undefined) return { ok: false, refusal: RemoteToolRefusal.Unreachable };
    const tool = held.find((candidate) => candidate.name === name);
    if (tool === undefined)
      return { ok: false, refusal: RemoteToolRefusal.ServerError, code: INVALID_PARAMS };
    return { ok: true, ...(await tool.run(input)) };
  }
}
