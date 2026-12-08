/**
 * Stackra file contract:
 * Purpose: a tab moving from one host to another, as `TabHosts` reports it: which tab, the host it leaves, the host it
 *          joins and, when it was dropped, where among that host's tabs.
 * Boundary: types only; `moveTab` (from `.`) applies one to a record of each host's tab ids.
 * Runtime: isomorphic
 * Governing contract: ADR 0302 (decision 3); STA-3811.
 */

/** A tab moving to another host. */
export interface TabMove {
  /** The tab's id. */
  readonly tabId: string;
  /** The id of the host it leaves. */
  readonly from: string;
  /** The id of the host it joins. */
  readonly to: string;
  /** Its place among the joined host's tabs, 0 first, where it was dropped; none puts it last (a "Move to"). */
  readonly index?: number | undefined;
}
