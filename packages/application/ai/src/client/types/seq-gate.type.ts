/**
 * Stackra file contract:
 * Purpose: `SeqGate`, one thread's sequence gate: the last applied `seq` and the check that orders and de-duplicates
 *          sequenced server messages.
 * Boundary: a type only; `createSeqGate` builds one.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decision 12).
 */
import type { SeqVerdict } from "#client/types/seq-verdict.type";
import type { AssistantServerMessage } from "#contracts/wire/assistant-server-message.type";

/** One thread's sequence gate. */
export interface SeqGate {
  /** The last `seq` applied (0 before any). */
  readonly last: number;

  /** The verdict for `message`; an `apply` moves `last` to its `seq`. */
  readonly check: (message: AssistantServerMessage) => SeqVerdict;
}
