/**
 * Stackra file contract:
 * Purpose: `matchesHost(host, pattern)`, whether a host matches one allow-list or floor entry: an exact name, or a
 *          `*.` wildcard that matches every subdomain and never the bare domain (`*.npmjs.org` matches
 *          `registry.npmjs.org`, not `npmjs.org` and not `evilnpmjs.org`).
 * Boundary: pure, case-insensitive, and a trailing dot (`example.com.`) is the same name. Nothing else is a
 *           wildcard: `*` alone and `*` inside a name match nothing, so a typo never opens everything.
 * Runtime: isomorphic
 * Governing contract: ADR 0543 (decision 4: the allow-list is data); ADR 0546 (moved here from @stackra/sandbox).
 */

/** `name` lower-cased without a trailing dot. */
const canonical = (name: string): string => name.trim().toLowerCase().replace(/\.$/, "");

/**
 * Whether `host` matches `pattern`.
 *
 * @example
 * matchesHost("registry.npmjs.org", "*.npmjs.org"); // true
 * matchesHost("npmjs.org", "*.npmjs.org"); // false
 */
export function matchesHost(host: string, pattern: string): boolean {
  const name = canonical(host);
  const entry = canonical(pattern);
  if (entry.startsWith("*.")) {
    const suffix = entry.slice(1);
    return suffix.length > 1 && !suffix.slice(1).includes("*") && name.endsWith(suffix);
  }
  return entry !== "" && !entry.includes("*") && name === entry;
}
