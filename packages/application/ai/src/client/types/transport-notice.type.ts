/**
 * Stackra file contract:
 * Purpose: `TransportNotice`, what a transport tells its client besides server messages: a connection attempt opened
 *          or failed (with the run of failures so far), the server named the thread, the thread was reset (a switch,
 *          or `replay_gone`: reload from the start), or a sequenced frame was skipped because its chunk was refused.
 * Boundary: a type only; local to the client, never on the wire.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 12 and 13, amendment of 2026-12-05).
 */

/** One notice from a transport. */
export type TransportNotice =
  | { readonly type: "attempt"; readonly outcome: "opened" | "failed"; readonly failures: number }
  | { readonly type: "thread"; readonly threadId: string }
  | { readonly type: "reset" }
  | {
      readonly type: "skipped";
      readonly seq: number;
      readonly kind: "chunk" | "state" | "unknown";
    };
