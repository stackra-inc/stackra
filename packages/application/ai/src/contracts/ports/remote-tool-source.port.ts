/**
 * Stackra file contract:
 * Purpose: the `RemoteToolSource` port: lists the granted tools of one outside MCP server and calls one of them, so an
 *          agent run (a coding agent, the assistant) can use tools that live outside the platform, through the one AI runtime.
 * Boundary: an abstract class that is its own token, keyed `ai.RemoteToolSource`. Drivers in `.`:
 *           `MemoryRemoteToolSourceDriver` for tests, evals and local runs, and
 *           `StreamableHttpRemoteToolSourceDriver` for MCP's streamable-HTTP transport, within an egress bound from
 *           settings. Both enforce the server row's allow-list (`remoteToolAllowed`) before anything else: a tool the
 *           grant does not name is never listed and a call to it is refused unsent. Credentials never pass through
 *           the port: the HTTP driver asks its resolver for headers at call time. The port decides no access beyond
 *           the grant: which servers a run may use, and its approval mode, are the service's (ADR 0100 decision 4,
 *           ADR 0360). A refusal is an answer; it never throws for a server's failure.
 * Runtime: isomorphic
 * Governing contract: ADR 0492 (one AI runtime); ADR 0100 (decisions 3 and 4); ADR 0450 (decision 3, the egress bound);
 *                     wave-3 plan Q14 (the MCP client lives in @stackra/ai; every agent product binds it); STA-3540; STA-3557.
 */
import type { Json } from "@stackra/contracts";
import { Port } from "@stackra/contracts";

import type { RemoteToolCallResult } from "#contracts/types/remote-tool-call-result.type";
import type { RemoteToolListResult } from "#contracts/types/remote-tool-list-result.type";
import type { RemoteToolServer } from "#contracts/types/remote-tool-server.type";

/**
 * Lists and calls the tools of outside MCP servers.
 *
 * @example
 * const listed = await remote.tools(server);
 * if (listed.ok) offer(listed.tools);
 * const answer = await remote.call(server, "create_issue", { title: "Broken link" });
 */
export abstract class RemoteToolSource extends Port {
  /** Type-only port key, so `DriverName<RemoteToolSource>` narrows to this port's drivers. */
  declare readonly "~key": "ai.RemoteToolSource";

  /** The tools `server` lists that its allow-list grants, or the refusal. */
  abstract tools(server: RemoteToolServer): Promise<RemoteToolListResult>;

  /** Calls tool `name` of `server` with `input`; refused unsent when the allow-list does not grant it. */
  abstract call(
    server: RemoteToolServer,
    name: string,
    input: { readonly [key: string]: Json },
  ): Promise<RemoteToolCallResult>;
}
