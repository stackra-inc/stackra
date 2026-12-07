/**
 * Stackra file contract:
 * Purpose: `RemoteToolCallResult`, what `RemoteToolSource#call` answers: the tool's content, its structured output
 *          when the server sends one, and whether the tool reported its own failure (`isError`); or the refusal.
 * Boundary: a type only. `ok: true` with `isError: true` is the tool's own answer that it failed (the model may read
 *           it and try again); `ok: false` is a refusal, where the call did not reach the tool or got no valid answer.
 *           The output is untrusted data.
 * Runtime: isomorphic
 * Governing contract: ADR 0492; wave-3 plan Q14; STA-3540.
 */
import type { Json } from "@stackra/contracts";

import type { RemoteToolContent } from "#contracts/types/remote-tool-content.type";
import type { RemoteToolFailure } from "#contracts/types/remote-tool-failure.type";

/** A remote tool's answer, or why the call was refused. */
export type RemoteToolCallResult =
  | {
      readonly ok: true;
      /** The content items, in the server's order. */
      readonly content: readonly RemoteToolContent[];
      /** The structured output (`structuredContent`), when the server sends one. */
      readonly structured?: Json;
      /** True when the tool reports that it failed. */
      readonly isError: boolean;
    }
  | RemoteToolFailure;
