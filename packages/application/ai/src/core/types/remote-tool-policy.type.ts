/**
 * Stackra file contract:
 * Purpose: `RemoteToolPolicy`, the bound and limits of `StreamableHttpRemoteToolSourceDriver`: the hosts it may and may
 *          not reach, the largest answer it reads, the time limit per request, how many `tools/list` pages it reads,
 *          the protocol version it offers, and the client name and version it introduces itself with.
 * Boundary: a type only, and settings data: the service reads it from its settings (a dashboard-editable default per
 *           deployment), never from a default in this package. The egress lists use `checkEgress`'s forms.
 * Runtime: isomorphic
 * Governing contract: ADR 0450 (decision 3, the egress bound); ADR 0492; wave-3 plan Q14; STA-3540.
 */

/** The bound and limits of the streamable-HTTP remote tool driver. */
export interface RemoteToolPolicy {
  /** Hosts the driver may reach: `mcp.example.com` exactly, or `*.example.com`; absent means any public host. */
  readonly allowHosts?: readonly string[];

  /** Hosts the driver never reaches, in the same forms; checked before `allowHosts`. */
  readonly denyHosts?: readonly string[];

  /** The largest answer body read, in bytes. */
  readonly maxBytes: number;

  /** The time limit of each request, body included, in milliseconds. */
  readonly timeoutMs: number;

  /** How many `tools/list` pages one listing reads; the listing stops there and keeps what it read. */
  readonly maxPages: number;

  /** The MCP protocol version offered in `initialize` (`2025-06-18`); the server's answer is the one then sent. */
  readonly protocolVersion: string;

  /** The client name sent in `initialize` (`clientInfo.name`), naming the product. */
  readonly clientName: string;

  /** The client version sent in `initialize` (`clientInfo.version`). */
  readonly clientVersion: string;
}
