/**
 * Stackra file contract:
 * Purpose: `RefreshMoment`, when a write makes its queries stale: after it succeeded, or after it settled either way.
 * Boundary: an `Enum.of` value plus the type of the same name; `useAction`'s `refreshOn` option. A queued write
 *           refreshes nothing at either moment: its answer comes when the queue replays it.
 * Runtime: isomorphic
 * Governing contract: ADR 0079 (TanStack Query core); ADR 0260 (decision 4); ADR 0231 (snake_case codes).
 */
import { Enum } from "@stackra/contracts";

/**
 * When a write's invalidations run.
 *
 * @example
 * useAction(PayInvoiceAction, { invalidates: [ListInvoicesQuery], refreshOn: RefreshMoment.Settled });
 */
export const RefreshMoment = Enum.of({
  /** After a sent call that answered; a refused or failed call refreshes nothing. */
  Success: "success",
  /** After a sent call either way: a call that timed out or was aborted may still have landed. */
  Settled: "settled",
});

/** One of the moments above. */
export type RefreshMoment = Enum.Value<typeof RefreshMoment>;
