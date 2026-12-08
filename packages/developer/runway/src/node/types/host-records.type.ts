/**
 * Stackra file contract:
 * Purpose: `HostRecords`, what the public DNS answers for one Custom Domain of a Worker member, read by the
 *          `cloudflare-workers` provider before anything ships (STA-3722): whether the name is a plain CNAME to another
 *          host (a record wrangler would replace without asking), and whether it resolves at all (a host with no record
 *          is attached to no Worker, so no smoke can reach it).
 * Boundary: type only; `resolveHostRecords` answers one, and a test's fake answers one.
 * Runtime: node
 * Governing contract: ADR 0352 (decision 1); ADR 0519; STA-3722 (DNS is the owner's).
 */

/** The public DNS answer for one host name. */
export type HostRecords = {
  /**
   * The target when the name is a CNAME seen from outside, so a DNS-only record to another host (a Worker's Custom
   * Domain is a proxied record, which answers no CNAME). Unset when the name has no CNAME.
   */
  readonly cname?: string;
  /**
   * `true` when the name resolves to an address, `false` when it has no record at all (NXDOMAIN or no data), and
   * `undefined` when the lookup failed for another reason (a resolver timeout), which tells nothing.
   */
  readonly found: boolean | undefined;
};
