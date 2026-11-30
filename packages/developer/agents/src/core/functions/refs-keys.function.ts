/**
 * Stackra file contract:
 * Purpose: `refsKeys(commits, keys)`, the issue keys named on the `Refs:` trailers of commit messages, lower-cased.
 * Boundary: pure.
 * Runtime: isomorphic
 * Governing contract: ADR 0065; STA-2941 (ported from Figentra Flow 0.11.0).
 */
import type { KeyScheme } from "#core/types/key-scheme.type";

/**
 * The keys named on `Refs:` trailers.
 *
 * @param commits - the commit messages.
 * @param keys - the key scheme.
 * @returns every key a `Refs:` line names.
 * @example
 * refsKeys(["fix: x\n\nRefs: STA-12, STA-13"], keys); // Set { "sta-12", "sta-13" }
 */
export function refsKeys(commits: readonly string[], keys: KeyScheme): Set<string> {
  return new Set(
    commits.flatMap((c) =>
      [...c.matchAll(/^Refs:[ \t]*(.*)$/gim)].flatMap((r) => keys.keys(r[1] ?? "")),
    ),
  );
}
