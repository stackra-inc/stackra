/**
 * Stackra file contract:
 * Purpose: `MockOutput`, one output of the mock assistant server: a stream chunk, a run state (the mock adds the run's
 *          id), or a refusal (naming the message it answers; the mock fills in the message's own reference).
 * Boundary: a type only; a scenario's `respond` yields these and `createMockTransport` stores and delivers them.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 11, 12 and 39).
 */
import type { UIMessageChunk } from "ai";

import type { AssistantRefusal } from "#contracts/wire/assistant-refusal.enum";
import type { AssistantRunState } from "#contracts/wire/assistant-run-state.type";

/** One output of the mock server. */
export type MockOutput =
  | { readonly chunk: UIMessageChunk }
  | { readonly state: Omit<AssistantRunState, "runId"> }
  | { readonly refused: AssistantRefusal; readonly ref?: string | undefined };
