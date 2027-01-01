/**
 * Stackra file contract:
 * Purpose: `clientKey`: the rate-limit key of a request: the client address Cloudflare saw (`CF-Connecting-IP`), an
 *          IPv6 address cut to its /64, since one subscriber usually holds a whole /64 and could otherwise rotate
 *          through it (STA-3976 F5).
 * Boundary: pure. `CF-Connecting-IP` is set by Cloudflare's edge and cannot be supplied by the client on a proxied
 *           host; no other forwarded header is trusted. A request without it (tests, `wrangler dev`) shares one key.
 * Runtime: worker
 * Governing contract: ADR 0453 (decision 19, as amended 2026-12-09).
 */

/** The four leading 16-bit groups of an IPv6 address (its /64), lower case, or null when it does not parse. */
function ipv6Prefix(address: string): string | null {
  const bare = address.split("%")[0] ?? "";
  const [head = "", tail, extra] = bare.split("::");
  if (extra !== undefined) return null;
  const left = head === "" ? [] : head.split(":");
  const right = tail === undefined || tail === "" ? [] : tail.split(":");
  const missing = 8 - left.length - right.length;
  if (tail === undefined ? missing !== 0 : missing < 1) return null;
  const groups = [
    ...left,
    ...Array.from({ length: tail === undefined ? 0 : missing }, () => "0"),
    ...right,
  ];
  if (!groups.slice(0, 4).every((group) => /^[\da-f]{1,4}$/i.test(group))) return null;
  return groups
    .slice(0, 4)
    .map((group) => group.toLowerCase().replace(/^0+(?=.)/, ""))
    .join(":");
}

/**
 * The rate-limit key of `request`.
 *
 * @example
 * clientKey(new Request(url, { headers: { "cf-connecting-ip": "2001:db8:1:2:3:4:5:6" } })); // "ip6:2001:db8:1:2::/64"
 * clientKey(new Request(url, { headers: { "cf-connecting-ip": "203.0.113.7" } })); // "ip4:203.0.113.7"
 */
export function clientKey(request: Request): string {
  const address = request.headers.get("cf-connecting-ip")?.trim() ?? "";
  if (address === "") return "unknown";
  if (!address.includes(":")) return `ip4:${address}`;
  const prefix = ipv6Prefix(address);
  return prefix === null ? `ip6:${address.toLowerCase()}` : `ip6:${prefix}::/64`;
}
