/**
 * Stackra file contract:
 * Purpose: `isLoopbackHost(hostname)`, whether a URL host name is this machine: `localhost` (and any `*.localhost`),
 *          an IPv4 address in `127.0.0.0/8`, or the IPv6 loopback `[::1]` (also as an IPv4-mapped address), which is
 *          where a developer's own app runs and no deployed browser origin ever is (STA-3919).
 * Boundary: pure; takes the `hostname` a `URL` gives (an IPv6 address keeps its brackets, a trailing dot is dropped
 *           here), never a whole origin.
 * Runtime: isomorphic
 * Governing contract: ADR 0237 (layer 2, CORS; note of 2026-12-09: a deployed CORS config refuses plain http and
 *                     loopback origins); ADR 0296 (amendment 2026-11-26); STA-3919.
 */

/** An IPv4 address, four dot-separated numbers. */
const IPV4 = /^(\d{1,3})\.\d{1,3}\.\d{1,3}\.\d{1,3}$/;

/** An IPv4-mapped IPv6 address of `127.0.0.0/8`, as `URL` writes it (`[::ffff:7f00:1]`). */
const MAPPED_LOOPBACK = /^\[::ffff:7f[0-9a-f]{2}:[0-9a-f]{1,4}\]$/;

/**
 * Whether `hostname` names the local machine.
 *
 * @param hostname - the `hostname` of a parsed URL (`new URL(origin).hostname`).
 * @returns true for `localhost`, `*.localhost`, `127.x.y.z` and `[::1]`.
 * @example
 * isLoopbackHost("127.0.0.1"); // true
 * isLoopbackHost("app.acme.example"); // false
 */
export function isLoopbackHost(hostname: string): boolean {
  const host = hostname.toLowerCase().replace(/\.$/, "");
  if (host === "localhost" || host.endsWith(".localhost")) return true;
  if (host === "[::1]" || MAPPED_LOOPBACK.test(host)) return true;
  return IPV4.exec(host)?.[1] === "127";
}
