/**
 * Stackra file contract:
 * Purpose: `RUNWAY_DNS`, the fixed facts `runway dns` (STA-3856) works with: the comment prefix that marks a DNS record
 *          as Runway's (`managed-by: runway <project>/<environment>`), the longest comment Cloudflare keeps on every
 *          plan (100 characters on Free), the suffix of a tunnel's CNAME target, and the catch-all service a new
 *          tunnel configuration ends with.
 * Boundary: constants only. The mark is the ownership rule: Runway updates or deletes only a record whose comment
 *           carries its mark for the same project and environment; it is written in the comment, not in tags,
 *           because tags need a paid zone plan.
 * Runtime: isomorphic
 * Governing contract: STA-3856 (owner ruling 2026-12-09: "yes runway owns dns").
 */

/** The facts `runway dns` works with. */
export const RUNWAY_DNS = Object.freeze({
  /** The prefix of the mark; the full mark adds `<project>/<environment>` (`dnsMarkOf`). */
  markPrefix: "managed-by: runway",
  /** The longest DNS record comment Cloudflare keeps on a Free zone. */
  commentMax: 100,
  /** A tunnel's CNAME target is `<tunnel id>` followed by this. */
  tunnelSuffix: ".cfargotunnel.com",
  /** The catch-all rule a tunnel configuration Runway starts ends with (cloudflared requires one). */
  catchAll: "http_status:404",
});
