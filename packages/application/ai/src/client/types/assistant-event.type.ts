/**
 * Stackra file contract:
 * Purpose: `AssistantEvent`, what moves the client's state machine: a transport status, a send, a stream chunk's
 *          type, a run state from the server, a refusal (and whether it is the current turn's), the thread the server
 *          named, a start-over of the thread, or the run of failed connection attempts.
 * Boundary: a type only; `reduceAssistantState` reads it. Chunks enter by type alone: their content is `useChat`'s.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 11 and 15).
 */
import type { TransportStatus } from "#client/enums/transport-status.enum";
import type { AssistantRefusal } from "#contracts/wire/assistant-refusal.enum";
import type { AssistantRunState } from "#contracts/wire/assistant-run-state.type";

/** One event of the client's state machine. */
export type AssistantEvent =
  | {
      readonly type: "transport";
      readonly status: TransportStatus;
      readonly refusal?: AssistantRefusal | undefined;
    }
  | { readonly type: "sent" }
  | { readonly type: "chunk"; readonly runId: string; readonly chunkType: string }
  | { readonly type: "state"; readonly state: AssistantRunState }
  | { readonly type: "refused"; readonly code: AssistantRefusal; readonly affectsTurn: boolean }
  | { readonly type: "thread"; readonly threadId: string }
  | { readonly type: "reset" }
  | { readonly type: "skipped" }
  | { readonly type: "attempt"; readonly failures: number };
