/**
 * Stackra file contract:
 * Purpose: `RemoteToolListResult`, what `RemoteToolSource#tools` answers: the granted tools of one outside MCP server,
 *          or the refusal.
 * Boundary: a type only; the tools listed are already filtered by the server row's allow-list.
 * Runtime: isomorphic
 * Governing contract: ADR 0492; wave-3 plan Q14; STA-3540.
 */
import type { RemoteTool } from "#contracts/types/remote-tool.type";
import type { RemoteToolFailure } from "#contracts/types/remote-tool-failure.type";

/** The granted tools of a server, or why none were listed. */
export type RemoteToolListResult =
  | { readonly ok: true; readonly tools: readonly RemoteTool[] }
  | RemoteToolFailure;
