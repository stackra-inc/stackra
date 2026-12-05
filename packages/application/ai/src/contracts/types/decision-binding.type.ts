/**
 * Stackra file contract:
 * Purpose: `DecisionBinding`, what the assistant server keeps about one issued decision: the request sent to the
 *          person, the thread, run and parked tool call, the hash of the tool, arguments and preview, the asker, the
 *          named approvers and the expiry.
 * Boundary: a type only, stored through the `DecisionStore`. Ids, a hash and a time: no arguments, no preview text
 *           beyond the request the person was already shown.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 23 and 24, and the amendment of 2026-12-05).
 */
import type { DecisionRequest } from "#contracts/wire/decision-request.type";

/** One issued decision. */
export interface DecisionBinding {
  /** The request sent to the person. */
  readonly request: DecisionRequest;
  /** The thread (conversation) of the run. */
  readonly threadId: string;
  /** The parked run. */
  readonly runId: string;
  /** The parked tool call. */
  readonly toolCallId: string;
  /** The action key of the parked call. */
  readonly tool: string;
  /** The hash of the tool, the stored arguments and the preview. */
  readonly hash: string;
  /** The asker: the human the run acts for. */
  readonly owner: string;
  /** The named approvers, empty when the asker approves. */
  readonly approvers: readonly string[];
  /** When it expires, in epoch milliseconds. */
  readonly expiresAt: number;
}
