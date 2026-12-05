/**
 * Stackra file contract:
 * Purpose: `reduceAssistantState(snapshot, event)`, the assistant client's state machine: the next `AssistantSnapshot`
 *          after a transport status, a send, a stream chunk, a run state or a refusal.
 * Boundary: pure: a new snapshot, or the same one when nothing changes. The rules, in short: a dropped or closed
 *           transport wins over any run state; a send starts streaming; `finish` and `abort` end the answer; an
 *           `error` chunk or a failed run is an error; a run waiting for an approval with a decision is
 *           `waiting_decision`; a non-fatal refusal is an error until the next send. Decisions come only from the
 *           server's run state, never from a chunk, so a replay cannot add one twice.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 12, 15 and 23).
 */
import { AssistantClientState } from "#client/enums/assistant-client-state.enum";
import { TransportStatus } from "#client/enums/transport-status.enum";
import type { AssistantEvent } from "#client/types/assistant-event.type";
import type { AssistantSnapshot } from "#client/types/assistant-snapshot.type";
import { RunStatus } from "#contracts/enums/run-status.enum";

/** The widget state a run status shows. */
const BY_RUN_STATUS: Readonly<Record<RunStatus, AssistantClientState>> = {
  [RunStatus.Queued]: AssistantClientState.Streaming,
  [RunStatus.Running]: AssistantClientState.Streaming,
  [RunStatus.WaitingApproval]: AssistantClientState.WaitingDecision,
  [RunStatus.WaitingClientTool]: AssistantClientState.Streaming,
  [RunStatus.Completed]: AssistantClientState.Idle,
  [RunStatus.Failed]: AssistantClientState.Error,
};

/** The widget state of the run alone, once the transport is open again. */
const runState = (snapshot: AssistantSnapshot): AssistantClientState =>
  snapshot.decisions.length > 0
    ? AssistantClientState.WaitingDecision
    : snapshot.runId === undefined
      ? AssistantClientState.Idle
      : AssistantClientState.Streaming;

/**
 * The snapshot after `event`.
 *
 * @example
 * snapshot = reduceAssistantState(snapshot, { type: "chunk", runId: "run_1", chunkType: "finish" });
 */
export function reduceAssistantState(
  snapshot: AssistantSnapshot,
  event: AssistantEvent,
): AssistantSnapshot {
  switch (event.type) {
    case "transport": {
      const state =
        event.status === TransportStatus.Open
          ? snapshot.state === AssistantClientState.Error
            ? AssistantClientState.Error
            : runState(snapshot)
          : event.status === TransportStatus.Offline
            ? AssistantClientState.Offline
            : event.status === TransportStatus.Closed
              ? AssistantClientState.Closed
              : AssistantClientState.Connecting;
      return {
        ...snapshot,
        transport: event.status,
        state,
        refusal: event.refusal ?? snapshot.refusal,
      };
    }
    case "sent": {
      return { ...snapshot, state: AssistantClientState.Streaming, refusal: undefined };
    }
    case "chunk": {
      if (event.chunkType === "finish" || event.chunkType === "abort")
        return {
          ...snapshot,
          runId: undefined,
          state:
            snapshot.decisions.length > 0
              ? AssistantClientState.WaitingDecision
              : AssistantClientState.Idle,
        };
      if (event.chunkType === "error") return { ...snapshot, state: AssistantClientState.Error };
      if (snapshot.runId === event.runId && snapshot.state === AssistantClientState.Streaming)
        return snapshot;
      return { ...snapshot, runId: event.runId, state: AssistantClientState.Streaming };
    }
    case "state": {
      const { runId, status, decisions } = event.state;
      const isOver = status === RunStatus.Completed || status === RunStatus.Failed;
      return {
        ...snapshot,
        runId: isOver ? undefined : runId,
        decisions,
        state:
          status === RunStatus.WaitingApproval && decisions.length === 0
            ? AssistantClientState.Streaming
            : BY_RUN_STATUS[status],
      };
    }
    case "refused": {
      return { ...snapshot, refusal: event.code, state: AssistantClientState.Error };
    }
  }
}
