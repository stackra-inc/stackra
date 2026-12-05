/**
 * Stackra file contract:
 * Purpose: `MockTransport`, the mock assistant transport: an `AssistantTransport` plus the levers a scenario pulls,
 *          `drop()` (cut the connection; it reconnects and replays) and `refuse(code)` (a refusal, closing for good
 *          when the code carries a close code), and `stored`, how many envelope messages the mock server holds.
 * Boundary: a type only; `createMockTransport` builds one.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 12 and 39).
 */
import type { AssistantTransport } from "#client/types/assistant-transport.type";
import type { AssistantRefusal } from "#contracts/wire/assistant-refusal.enum";

/** The mock transport and its levers. */
export interface MockTransport extends AssistantTransport {
  /** How many envelope messages the mock server has stored for the thread. */
  readonly stored: number;

  /** Cuts the connection as a dropped socket would; it reconnects and resumes after the last applied `seq`. */
  readonly drop: () => void;

  /** Closes with 4410 (`replay_gone`): the client starts the thread over and the mock sends its history. */
  readonly replayGone: () => void;

  /** Sends a refusal; a refusal with a close code closes the connection for good. */
  readonly refuse: (code: AssistantRefusal) => void;
}
