/**
 * Stackra file contract:
 * Purpose: `RemoteTool`, one tool an outside MCP server lists and the grant allows: its server key, its name, title,
 *          description and input JSON Schema, and whether the server says it only reads.
 * Boundary: a type only. Everything but `server` comes from the outside server and is untrusted text: the runtime
 *           treats a description as data (it passes the guardrails before a model sees it) and never as an
 *           instruction. `readOnly` is the server's own hint (`annotations.readOnlyHint`), never a grant: the approval
 *           mode of a remote call is decided by the run's policy, not by the server.
 * Runtime: isomorphic
 * Governing contract: ADR 0492; ADR 0100 (decision 3); ADR 0360 (approval modes); wave-3 plan Q14; STA-3540.
 */
import type { Json } from "@stackra/contracts";

/** A granted tool of an outside MCP server. */
export interface RemoteTool {
  /** The `RemoteToolServer.key` of the server that lists it. */
  readonly server: string;

  /** The tool name the server calls it by (`create_issue`). */
  readonly name: string;

  /** The display title the server gives, when it gives one. */
  readonly title?: string;

  /** The server's description of the tool; untrusted text. */
  readonly description?: string;

  /** The input's JSON Schema, as the server states it; `{ type: "object" }` when it states none. */
  readonly inputSchema: { readonly [key: string]: Json };

  /** True when the server hints the tool only reads (`annotations.readOnlyHint`); a hint, never a grant. */
  readonly readOnly: boolean;
}
