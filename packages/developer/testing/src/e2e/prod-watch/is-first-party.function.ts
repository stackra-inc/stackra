/**
 * Stackra file contract:
 * Purpose: `isFirstParty(url, hosts)`, whether a request or console source URL belongs to the app itself: its host is
 *          one of `hosts` or a subdomain of one. The production watch counts console errors and failed responses of
 *          first-party URLs only, so a third party's ad or analytics script never fails the watch (STA-3695).
 * Boundary: pure. A URL that does not parse (a `data:` image, an empty source) is not first party.
 * Runtime: node
 * Governing contract: STA-3695.
 */

/**
 * Whether `url` is the app's own.
 *
 * @param url - the URL to judge.
 * @param hosts - the first-party host names.
 * @example
 * isFirstParty("https://api.tanel.app/v1/me", ["tanel.app"]); // true
 * isFirstParty("https://www.googletagmanager.com/gtm.js", ["tanel.app"]); // false
 */
export function isFirstParty(url: string, hosts: readonly string[]): boolean {
  let host: string;
  try {
    host = new URL(url).hostname;
  } catch {
    return false;
  }
  return hosts.some((first) => host === first || host.endsWith(`.${first}`));
}
