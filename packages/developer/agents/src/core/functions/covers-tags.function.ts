/**
 * Stackra file contract:
 * Purpose: `coversTags(text, key)`, the ids a test file's `@covers sta-163:FR-001 sta-163:P-002` tags name for one
 *          spec key.
 * Boundary: pure.
 * Runtime: isomorphic
 * Governing contract: ADR 0120; STA-348; STA-2941 (ported from Figentra Flow 0.11.0).
 */

/**
 * The upper-cased ids tagged for `key`, any case of the key.
 *
 * @param text - test file text (or many, joined).
 * @param key - the spec key (`sta-163`).
 * @example
 * coversTags("// @covers sta-1:FR-001 os-2:FR-009", "STA-1"); // ["FR-001"]
 */
export function coversTags(text: string, key: string | undefined): string[] {
  const out: string[] = [];
  const own = String(key).toLowerCase();
  for (const m of text.matchAll(/@covers\s+((?:[a-z][a-z0-9]*-\d+:[A-Z]+(?:-\d+)?[\s,]*)+)/gi))
    for (const t of (m[1] ?? "").matchAll(/([a-z][a-z0-9]*-\d+):([A-Z]+(?:-\d+)?)/gi))
      if ((t[1] ?? "").toLowerCase() === own) out.push((t[2] ?? "").toUpperCase());
  return out;
}
