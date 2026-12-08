/**
 * Stackra file contract:
 * Purpose: `MemoryRemoteTool`, one tool a `MemoryRemoteToolSourceDriver` server holds: how it is listed (name, title,
 *          description, input schema, read-only hint) and the function that answers a call.
 * Boundary: a type only, for tests, evals and local runs. `run` answers as the tool would; a throw from it propagates,
 *           so a test sees its own failure.
 * Runtime: isomorphic
 * Governing contract: wave-3 plan Q14; STA-3540.
 */
import type { Json } from "@stackra/contracts";

import type { RemoteToolCallResult } from "#contracts/types/remote-tool-call-result.type";

/** A tool held in memory. */
export interface MemoryRemoteTool {
  /** The tool name. */
  readonly name: string;

  /** The display title. */
  readonly title?: string;

  /** The description the listing shows. */
  readonly description?: string;

  /** The input's JSON Schema; `{ type: "object" }` when left out. */
  readonly inputSchema?: { readonly [key: string]: Json };

  /** The read-only hint; false when left out. */
  readonly readOnly?: boolean;

  /** Answers one call with `input`. */
  readonly run: (input: {
    readonly [key: string]: Json;
  }) =>
    | Omit<Extract<RemoteToolCallResult, { ok: true }>, "ok">
    | Promise<Omit<Extract<RemoteToolCallResult, { ok: true }>, "ok">>;
}
