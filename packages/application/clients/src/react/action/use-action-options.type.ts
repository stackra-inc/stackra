/**
 * Stackra file contract:
 * Purpose: `UseActionOptions<A>`, the second argument of `useAction`: the queries a sent call makes stale (declared, or
 *          read from the answer), when they go stale, whether the refresh is shared with the other writes of the same
 *          turn, and a callback after every run.
 * Boundary: a type only. `A` defaults to any action, so `UseActionOptions` alone still names the options of any
 *           `useAction`.
 * Runtime: isomorphic
 * Governing contract: ADR 0079 (TanStack Query core); ADR 0260 (decision 4).
 */
import type { ActionRef } from "#core/types/action-ref.type";
import type { ActionRefresh } from "#core/types/action-refresh.type";
import type { ActionSettlement } from "#react/action/action-settlement.type";

/** Options of one `useAction`; `A` is the action. The refresh fields are `ActionRefresh`'s. */
export interface UseActionOptions<A extends ActionRef = ActionRef> extends ActionRefresh<A> {
  /**
   * Called once after every run, after its refresh: answered, queued or failed. A failed run still rejects with its
   * own error; a callback that throws rejects the run with that error instead.
   */
  readonly onSettled?: (settlement: ActionSettlement<A>) => void | Promise<void>;
}
