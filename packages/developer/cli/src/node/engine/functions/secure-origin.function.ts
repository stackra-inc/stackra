/**
 * Stackra file contract:
 * Purpose: `secureOrigin(url)`, whether an address may serve the engine: https anywhere, plain http only on this
 *          machine (`localhost`, `127.0.0.1`, `::1`), which is how a local mirror and the tests serve it.
 * Boundary: pure; an address that does not parse is not secure.
 * Runtime: node
 * Governing contract: STA-3270 (review finding L1: no plain-http mirror).
 */

/** The host names that never leave this machine. */
const LOOPBACK = new Set(["localhost", "127.0.0.1", "[::1]"]);

/**
 * Whether `url` may serve the engine.
 *
 * @param url - a host or a full address.
 * @example
 * secureOrigin("https://mirror.example"); // true
 * secureOrigin("http://mirror.example"); // false
 */
export function secureOrigin(url: string): boolean {
  try {
    const { protocol, hostname } = new URL(url);
    return protocol === "https:" || (protocol === "http:" && LOOPBACK.has(hostname));
  } catch {
    return false;
  }
}
