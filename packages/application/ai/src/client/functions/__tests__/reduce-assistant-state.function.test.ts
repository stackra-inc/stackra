/**
 * Stackra file contract:
 * Purpose: table tests of `reduceAssistantState`, the client's state machine: each row is a starting snapshot, an
 *          event and the expected widget state; plus the rules that decisions come only from the server's run state
 *          and that an event changing nothing returns the same snapshot.
 * Boundary: test only; pure.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0538 (decisions 15 and 23).
 */
import { describe, expect, it } from "@stackra/testing";

import { reduceAssistantState } from "#client/functions/reduce-assistant-state.function";
import type { AssistantEvent } from "#client/types/assistant-event.type";
import type { AssistantSnapshot } from "#client/types/assistant-snapshot.type";
import type { DecisionRequest } from "#contracts/wire/decision-request.type";

/** A connected, idle snapshot. */
const IDLE: AssistantSnapshot = {
  state: "idle",
  transport: "open",
  threadId: "thr_1",
  runId: undefined,
  decisions: [],
  refusal: undefined,
};

/** A decision waiting. */
const DECISION: DecisionRequest = {
  kind: "approval",
  token: "apr_1",
  expiresAt: "2999-01-01T00:00:00Z",
  undoable: false,
};

/** Each row: name, starting snapshot, event, expected state. */
const ROWS: readonly (readonly [string, AssistantSnapshot, AssistantEvent, string])[] = [
  ["a send streams", IDLE, { type: "sent" }, "streaming"],
  [
    "a chunk streams",
    IDLE,
    { type: "chunk", runId: "run_1", chunkType: "text-delta" },
    "streaming",
  ],
  [
    "finish ends the answer",
    { ...IDLE, state: "streaming", runId: "run_1" },
    { type: "chunk", runId: "run_1", chunkType: "finish" },
    "idle",
  ],
  [
    "abort ends the answer",
    { ...IDLE, state: "streaming", runId: "run_1" },
    { type: "chunk", runId: "run_1", chunkType: "abort" },
    "idle",
  ],
  [
    "an error chunk is an error",
    { ...IDLE, state: "streaming" },
    { type: "chunk", runId: "run_1", chunkType: "error" },
    "error",
  ],
  [
    "finish with a decision waits",
    { ...IDLE, state: "streaming", decisions: [DECISION] },
    { type: "chunk", runId: "run_1", chunkType: "finish" },
    "waiting_decision",
  ],
  [
    "a parked run with a decision waits",
    IDLE,
    { type: "state", state: { runId: "run_1", status: "waiting_approval", decisions: [DECISION] } },
    "waiting_decision",
  ],
  [
    "a parked run without its decision yet streams",
    IDLE,
    { type: "state", state: { runId: "run_1", status: "waiting_approval", decisions: [] } },
    "streaming",
  ],
  [
    "a completed run is idle",
    { ...IDLE, state: "streaming" },
    { type: "state", state: { runId: "run_1", status: "completed", decisions: [] } },
    "idle",
  ],
  [
    "a failed run is an error",
    IDLE,
    { type: "state", state: { runId: "run_1", status: "failed", decisions: [] } },
    "error",
  ],
  [
    "a client tool keeps streaming",
    IDLE,
    { type: "state", state: { runId: "run_1", status: "waiting_client_tool", decisions: [] } },
    "streaming",
  ],
  [
    "a refusal of the turn is an error",
    IDLE,
    { type: "refused", code: "busy", affectsTurn: true },
    "error",
  ],
  [
    "a refusal of another message is not",
    IDLE,
    { type: "refused", code: "decision_used", affectsTurn: false },
    "idle",
  ],
  [
    "five failed attempts show an error",
    { ...IDLE, transport: "reconnecting", state: "connecting" },
    { type: "attempt", failures: 5 },
    "error",
  ],
  [
    "four do not",
    { ...IDLE, transport: "reconnecting", state: "connecting" },
    { type: "attempt", failures: 4 },
    "connecting",
  ],
  [
    "an opened attempt clears that error",
    { ...IDLE, state: "error" },
    { type: "attempt", failures: 0 },
    "idle",
  ],
  [
    "a reset drops the run",
    { ...IDLE, state: "streaming", runId: "run_1" },
    { type: "reset" },
    "idle",
  ],
  [
    "a drop connects again",
    { ...IDLE, state: "streaming", runId: "run_1" },
    { type: "transport", status: "reconnecting" },
    "connecting",
  ],
  [
    "offline wins",
    { ...IDLE, state: "streaming" },
    { type: "transport", status: "offline" },
    "offline",
  ],
  [
    "closed wins",
    IDLE,
    { type: "transport", status: "closed", refusal: "unauthenticated" },
    "closed",
  ],
  [
    "open again resumes the run",
    { ...IDLE, state: "connecting", runId: "run_1" },
    { type: "transport", status: "open" },
    "streaming",
  ],
  [
    "open again shows a waiting decision",
    { ...IDLE, state: "connecting", decisions: [DECISION] },
    { type: "transport", status: "open" },
    "waiting_decision",
  ],
  [
    "open again keeps an error",
    { ...IDLE, state: "error" },
    { type: "transport", status: "open" },
    "error",
  ],
];

describe("reduceAssistantState", () => {
  it.each(ROWS)("%s", (_name, snapshot, event, state) => {
    expect(reduceAssistantState(snapshot, event).state).toBe(state);
  });

  it("takes decisions only from the server's run state, and clears them with it", () => {
    const waiting = reduceAssistantState(IDLE, {
      type: "state",
      state: { runId: "run_1", status: "waiting_approval", decisions: [DECISION] },
    });
    expect(waiting.decisions).toEqual([DECISION]);
    const replayed = reduceAssistantState(waiting, {
      type: "chunk",
      runId: "run_1",
      chunkType: "tool-approval-request",
    });
    expect(replayed.decisions).toEqual([DECISION]);
    const done = reduceAssistantState(waiting, {
      type: "state",
      state: { runId: "run_1", status: "running", decisions: [] },
    });
    expect(done.decisions).toEqual([]);
  });

  it("keeps the refusal of a closing transport, and clears the last refusal on a send", () => {
    const closed = reduceAssistantState(IDLE, {
      type: "transport",
      status: "closed",
      refusal: "forbidden",
    });
    expect(closed.refusal).toBe("forbidden");
    const refused = reduceAssistantState(IDLE, {
      type: "refused",
      code: "busy",
      affectsTurn: true,
    });
    expect(reduceAssistantState(refused, { type: "sent" }).refusal).toBeUndefined();
  });

  it("returns the same snapshot when nothing changes", () => {
    const streaming = { ...IDLE, state: "streaming" as const, runId: "run_1" };
    expect(
      reduceAssistantState(streaming, { type: "chunk", runId: "run_1", chunkType: "text-delta" }),
    ).toBe(streaming);
  });
});
