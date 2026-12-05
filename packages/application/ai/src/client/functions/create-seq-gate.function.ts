/**
 * Stackra file contract:
 * Purpose: `createSeqGate(after)`, the ordering rule of ADR 0538 decision 12 for one thread: a sequenced message
 *          (`chunk`, `state`) is applied only when its `seq` is exactly one above the last applied; one at or below it
 *          is a replay duplicate and is dropped; one further above shows a gap, which the transport heals by resuming
 *          after the last applied `seq`. `refused` and `pong` carry no `seq` and always pass.
 * Boundary: pure state in a closure; no timer, no I/O. The gate never applies a message twice and never applies one
 *           out of order, so a replay after a reconnect can overlap what the client holds without showing a duplicate.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decision 12).
 */
import type { SeqGate } from "#client/types/seq-gate.type";
import type { SeqVerdict } from "#client/types/seq-verdict.type";
import type { AssistantServerMessage } from "#contracts/wire/assistant-server-message.type";

/**
 * A gate that has applied every `seq` up to `after`.
 *
 * @example
 * const gate = createSeqGate(41);
 * gate.check({ type: "state", seq: 41, state }); // "duplicate"
 * gate.check({ type: "state", seq: 42, state }); // "apply"
 */
export function createSeqGate(after = 0): SeqGate {
  let last = after;
  return {
    get last(): number {
      return last;
    },
    check(message: AssistantServerMessage): SeqVerdict {
      if (message.type !== "chunk" && message.type !== "state") return "apply";
      if (message.seq <= last) return "duplicate";
      if (message.seq > last + 1) return "gap";
      last = message.seq;
      return "apply";
    },
  };
}
