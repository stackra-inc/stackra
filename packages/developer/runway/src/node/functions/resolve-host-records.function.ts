/**
 * Stackra file contract:
 * Purpose: `resolveHostRecords(host)`, the public DNS answer for one Custom Domain of a Worker member (`HostRecords`):
 *          its CNAME target when it has one, and whether it resolves at all. The `cloudflare-workers` provider reads it
 *          before anything ships (STA-3722), so a deploy stops at once, naming the record the owner must add or remove,
 *          instead of smoking a host that cannot answer for ten minutes or letting wrangler replace a DNS record.
 * Boundary: reads public DNS only (node:dns), with no Cloudflare credential; never changes a record (DNS is the
 *           owner's). A resolver failure other than "no such record" answers `found: undefined`.
 * Runtime: node
 * Governing contract: ADR 0352 (decision 1); ADR 0519; STA-3722.
 */
import { lookup, resolveCname } from "node:dns/promises";

import type { HostRecords } from "#node/types/host-records.type";
import type { HostResolver } from "#node/types/host-resolver.type";

/** The error codes that mean the name has no record: NXDOMAIN (ENOTFOUND) or no data of the type (ENODATA). */
const MISSING = new Set(["ENOTFOUND", "ENODATA"]);

/** The `code` of a node:dns error, or "" for anything else. */
const codeOf = (error: unknown): string =>
  typeof error === "object" && error !== null && "code" in error ? String(error.code) : "";

/**
 * The public DNS answer for `host`.
 *
 * @param host - the host name, e.g. `static.figentra.com`.
 * @param resolver - the lookups (node:dns by default).
 * @returns its CNAME target when it has one (`found: true`), else whether it resolves to an address.
 * @example
 * await resolveHostRecords("docs.stackra.figentra.com"); // { cname: "cname.mintlify.builders", found: true }
 * await resolveHostRecords("static.figentra.com"); // { found: false } while no record exists
 */
export async function resolveHostRecords(
  host: string,
  resolver: HostResolver = { resolveCname, lookup },
): Promise<HostRecords> {
  // A proxied record (a Worker's Custom Domain) answers no CNAME; only a DNS-only record to another host does.
  const cname = await resolver.resolveCname(host).then(
    (targets) => targets[0],
    () => undefined,
  );
  if (cname !== undefined) return { cname, found: true };
  const found = await resolver.lookup(host, { all: true }).then(
    (addresses) => addresses.length > 0,
    (error: unknown) => (MISSING.has(codeOf(error)) ? false : undefined),
  );
  return { found };
}
