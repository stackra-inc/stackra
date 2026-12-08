/**
 * Stackra file contract:
 * Purpose: `HostResolver`, the two public DNS lookups `resolveHostRecords` reads a Custom Domain with (node:dns
 *          `resolveCname` and `lookup`), so a test can answer them without the network (STA-3722).
 * Boundary: type only; node:dns/promises answers one.
 * Runtime: node
 * Governing contract: ADR 0352 (decision 1); STA-3722.
 */

/** The lookups `resolveHostRecords` reads with. */
export type HostResolver = {
  /** The CNAME targets of a name (node:dns `resolveCname`). */
  readonly resolveCname: (host: string) => Promise<string[]>;
  /** Every address of a name (node:dns `lookup` with `all: true`). */
  readonly lookup: (host: string, options: { all: true }) => Promise<readonly unknown[]>;
};
