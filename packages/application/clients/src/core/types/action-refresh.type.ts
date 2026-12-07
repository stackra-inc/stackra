/**
 * Stackra file contract:
 * Purpose: `ActionRefresh<A>`, what a sent call of action `A` makes stale in the server-state cache: the declared
 *          queries, the queries read from the answer, when they go stale, and whether the refresh is shared with the
 *          other writes of the same turn. `useAction`'s options and `runAction`'s runtime both carry it, so the hook
 *          hands its options to the run unchanged.
 * Boundary: a type only. `A` defaults to any action, so `ActionRefresh` alone still names the refresh of any action.
 *           A queued call refreshes nothing; `refreshFrom` needs an answer, so it runs only after a call that answered.
 * Runtime: isomorphic
 * Governing contract: ADR 0079 (TanStack Query core); ADR 0260 (decision 4).
 */
import type { RefreshMoment } from "#contracts/enums/refresh-moment.enum";
import type { ActionRef } from "#core/types/action-ref.type";
import type { QueryTarget } from "#core/types/query-target.type";
import type { RefInput } from "#core/types/ref-input.type";
import type { RefOutput } from "#core/types/ref-output.type";

/** The refresh of one action's sent calls; `A` is the action. */
export interface ActionRefresh<A extends ActionRef = ActionRef> {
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
}
