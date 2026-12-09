/**
 * Stackra file contract:
 * Purpose: `hostOf(url)`, a URL's host as the egress guard compares it: IPv6 brackets and a trailing dot removed, lower
 *          case, so `[::1]`, `Example.COM.` and `example.com` are each compared in one spelling.
 * Boundary: internal (not in the barrel); pure.
 * Runtime: isomorphic
 * Governing contract: ADR 0546 (decision 1).
 */

/**
 * The host of `url` as the guard compares it.
 *
 * @example
 * hostOf(new URL("https://[::1]/")); // "::1"
 */
export function hostOf(url: URL): string {
  return url.hostname
    .replace(/^\[(.*)\]$/, "$1")
    .replace(/\.$/, "")
    .toLowerCase();
}
