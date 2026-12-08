/**
 * Stackra file contract:
 * Purpose: `WatchFaultsOptions`, what `watchFaults` and `blockWrites` need: the first-party hosts (the app's own, whose
 *          console errors and failed responses count; a third party's never do) and the known faults a member has
 *          quieted, as signature patterns, each with the reason it is quiet.
 * Boundary: type only.
 * Runtime: node
 * Governing contract: STA-3695.
 */

/** The production watch's view of an app. */
export type WatchFaultsOptions = {
  /** Host names that are the app's own (`tanel.app`, `api.tanel.app`); a subdomain of one counts too. */
  readonly firstParty: readonly string[];
  /** Known faults left quiet: a substring or pattern of the fault's signature, and why (shown in the docs and logs). */
  readonly quiet?: readonly {
    /** A substring or pattern of the signature a quieted fault has. */
    readonly match: string | RegExp;
    /** Why it is quiet (the issue that tracks it), shown beside the entry. */
    readonly reason: string;
  }[];
};
