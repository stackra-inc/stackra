/**
 * Stackra file contract:
 * Purpose: `DecisionService`, what `createDecisionService` returns: `issue` a decision for a parked run (bound to the
 *          tool, the arguments and the preview), `press` it once, and list a thread's `open` decisions.
 * Boundary: a type only.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 23 and 24, amendment of 2026-12-05).
 */
import type { RunRecord } from "#contracts/types/run-record.type";
import type { DecisionRequest } from "#contracts/wire/decision-request.type";
import type { PendingApproval } from "#core/types/pending-approval.type";
import type { DecisionOutcome } from "#server/types/decision-outcome.type";
import type { DecisionPress } from "#server/types/decision-press.type";

/** Issues and resolves the decisions of parked runs. */
export interface DecisionService {
  /** The decision for `run` parked on `pending`, bound and remembered; the same request when already issued. */
  readonly issue: (run: RunRecord, pending: PendingApproval) => Promise<DecisionRequest>;

  /** Checks one press and, when it is accepted, uses the token up. */
  readonly press: (press: DecisionPress) => Promise<DecisionOutcome>;

  /** The thread of an issued token, `undefined` when none is stored. */
  readonly threadOf: (token: string) => Promise<string | undefined>;

  /** The thread's decisions still waiting, unexpired, oldest first. */
  readonly open: (threadId: string) => Promise<readonly DecisionRequest[]>;
}
