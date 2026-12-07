/**
 * Stackra file contract:
 * Purpose: `RemoteToolContent`, one content item of an outside MCP tool's answer, as the server sent it: `text`,
 *          `image`, `audio`, `resource_link` or `resource`, with that type's own fields.
 * Boundary: a type only; kept as JSON, unchanged, so a newer content type the protocol adds passes through. It is
 *           untrusted: the runtime hands it to a model as data, under the guardrails.
 * Runtime: isomorphic
 * Governing contract: ADR 0492; wave-3 plan Q14; STA-3540.
 */
import type { Json } from "@stackra/contracts";

/** A content item of a remote tool's answer. */
export interface RemoteToolContent {
  /** The content type (`text`, `image`, `audio`, `resource_link`, `resource`). */
  readonly type: string;

  /** The type's own fields (`text` for a text item; `data` and `mimeType` for an image). */
  readonly [field: string]: Json;
}
