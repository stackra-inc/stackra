/**
 * Stackra file contract:
 * Purpose: `canMoveTo(from, to)`, the status moves a requirement allows.
 * Boundary: pure; the table below is the whole rule. A move to the same status is not a move (false). `done` can go
 *           back to `in_progress` only (a later check failed, or the member reopens it to change an answer).
 * Runtime: isomorphic
 * Governing contract: STA-3735 (not started, in progress, waiting on store, done).
 */
import type { RequirementStatus } from "#contracts/enums/requirement-status.enum";

/** From each status, the statuses it may move to. */
const MOVES: Readonly<Record<RequirementStatus, readonly RequirementStatus[]>> = {
  not_started: ["in_progress", "done"],
  in_progress: ["waiting_on_store", "done"],
  waiting_on_store: ["in_progress", "done"],
  done: ["in_progress"],
};

/**
 * Whether `from` may become `to`.
 *
 * @example
 * canMoveTo("in_progress", "waiting_on_store"); // true
 * canMoveTo("not_started", "waiting_on_store"); // false
 */
export function canMoveTo(from: RequirementStatus, to: RequirementStatus): boolean {
  return MOVES[from].includes(to);
}
