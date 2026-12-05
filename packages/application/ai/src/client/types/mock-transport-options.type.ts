/**
 * Stackra file contract:
 * Purpose: `MockTransportOptions`, what `createMockTransport` takes: the function that answers each client message
 *          with server output (stream chunks, run states, refusals), the delay between outputs, and whether a
 *          reconnect over-replays (to prove the client drops duplicates).
 * Boundary: a type only. The answer function is the scenario: a script, or the AI SDK mock model's UI stream in a
 *           test (ADR 0538 decision 39); no network either way.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 12 and 39).
 */
import type { MockOutput } from "#client/types/mock-output.type";
import type { AssistantClientMessage } from "#contracts/wire/assistant-client-message.type";

/** How the mock server answers. */
export interface MockTransportOptions {
  /** The outputs for one client message, in order; `runId` names the run a `send` started. */
  readonly respond: (
    message: Exclude<AssistantClientMessage, { type: "hello" | "ping" }>,
    context: { readonly runId: string; readonly threadId: string },
  ) => Iterable<MockOutput> | AsyncIterable<MockOutput>;

  /** Milliseconds between outputs; 0 (the next task) when absent. */
  readonly delay?: number | undefined;

  /** How many stored messages a reconnect replays before `after`, to prove de-duplication; 0 when absent. */
  readonly overReplay?: number | undefined;
}
