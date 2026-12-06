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
import type { RefreshMoment } from "#contracts/enums/refresh-moment.enum";
import type { ActionRef } from "#core/types/action-ref.type";
import type { ActionSettlement } from "#react/action/action-settlement.type";
import type { QueryTarget } from "#core/types/query-target.type";
import type { RefInput } from "#core/types/ref-input.type";
import type { RefOutput } from "#core/types/ref-output.type";

/** Options of one `useAction`; `A` is the action. */
export interface UseActionOptions<A extends ActionRef = ActionRef> {
  /** Invalidated after each sent call (not after a queued one); a ref invalidates every input of it. */
  readonly invalidates?: readonly QueryTarget[];

  /**
   * The queries the answer makes stale, decided per call (the record the server created, the list it moved it to).
   * Runs after a call that answered, with the decoded answer and the input.
   */
  readonly refreshFrom?: (data: RefOutput<A>, input: RefInput<A>) => readonly QueryTarget[];

  /** When `invalidates` runs: `success` (the default) or `settled`, for a write that may land even when it fails. */
  readonly refreshOn?: RefreshMoment;

  /** Shares one refresh with every other batched write that settles in the same turn (a bulk action). */
  readonly batchRefresh?: boolean;

  /**
   * Called once after every run, after its refresh: answered, queued or failed. A failed run still rejects with its
   * own error; a callback that throws rejects the run with that error instead.
   */
  readonly onSettled?: (settlement: ActionSettlement<A>) => void | Promise<void>;
}
